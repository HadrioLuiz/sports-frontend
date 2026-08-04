'use client'

import { useState, useEffect, useCallback, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import {
  LiveKitRoom,
  useLocalParticipant,
  useConnectionState,
  VideoTrack,
  useTracks,
} from '@livekit/components-react'
import { ConnectionState, Track } from 'livekit-client'
import '@livekit/components-styles'

interface TokenResponse {
  token: string
  url: string
  room_slug: string
}

export default function CameraPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-black text-white flex items-center justify-center p-4">
          <p className="text-zinc-500 text-sm">Carregando...</p>
        </div>
      }
    >
      <CameraPageContent />
    </Suspense>
  )
}

function CameraPageContent() {
  const searchParams = useSearchParams()
  const inviteToken = searchParams.get('invite_token')

  const [cameraName] = useState(() => {
    if (typeof window === 'undefined') return 'Câmera 1'
    return new URLSearchParams(window.location.search).get('name') || 'Câmera 1'
  })

  const [tokenData, setTokenData] = useState<TokenResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!inviteToken) {
      queueMicrotask(() => setError('Link de convite inválido ou ausente.'))
      return
    }

    fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/token/camera?invite_token=${inviteToken}&name=${encodeURIComponent(cameraName)}`
    )
      .then(async res => {
        if (!res.ok) {
          const body = await res.json().catch(() => ({}))
          throw new Error(body.detail || 'Falha ao buscar token')
        }
        return res.json()
      })
      .then((data: TokenResponse) => {
        queueMicrotask(() => setTokenData(data))
      })
      .catch(err => {
        console.error('Erro ao obter token:', err)
        queueMicrotask(() => {
          setError(err.message || 'Não foi possível conectar ao servidor de sinalização.')
        })
      })
  }, [inviteToken, cameraName])

  if (error) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center p-4">
        <p className="text-red-400 text-sm">{error}</p>
      </div>
    )
  }

  if (!tokenData) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center p-4">
        <p className="text-zinc-500 text-sm">Conectando...</p>
      </div>
    )
  }

  return (
    <LiveKitRoom
      token={tokenData.token}
      serverUrl={tokenData.url}
      connect={true}
      video={false}
      audio={false}
      data-lk-theme="default"
      style={{ height: '100vh' }}
    >
      <CameraView cameraName={cameraName} roomSlug={tokenData.room_slug} />
    </LiveKitRoom>
  )
}

function CameraView({ cameraName, roomSlug }: { cameraName: string; roomSlug: string }) {
  const { localParticipant } = useLocalParticipant()
  const connectionState = useConnectionState()
  const [isCameraActive, setIsCameraActive] = useState(false)

  const localTracks = useTracks([Track.Source.Camera]).filter(
    t => t.participant.isLocal
  )
  const localVideoTrack = localTracks[0]

  const startCamera = useCallback(async () => {
    try {
      await localParticipant.setCameraEnabled(true)
      await localParticipant.setMicrophoneEnabled(true)
      setIsCameraActive(true)
    } catch (err) {
      console.error('❌ Erro ao acessar câmera:', err)
      alert('Não foi possível acessar a câmera. Verifique as permissões.')
    }
  }, [localParticipant])

  const stopCamera = useCallback(async () => {
    await localParticipant.setCameraEnabled(false)
    await localParticipant.setMicrophoneEnabled(false)
    setIsCameraActive(false)
  }, [localParticipant])

  const isConnected = connectionState === ConnectionState.Connected

  return (
    <div className="min-h-screen bg-black text-white p-4">
      <header className="flex justify-between items-center mb-4">
        <div>
          <h1 className="text-2xl font-bold">📱 {cameraName}</h1>
          <p className="text-xs text-zinc-400">SportsCast - LiveKit</p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
          <span className="text-xs">{isConnected ? 'Online' : 'Offline'}</span>
        </div>
      </header>

      <div className="bg-zinc-900 rounded-xl overflow-hidden aspect-video relative">
        {localVideoTrack ? (
          <VideoTrack trackRef={localVideoTrack} className="w-full h-full object-cover" />
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-zinc-500">
            <p className="text-6xl mb-4">📷</p>
            <p className="text-sm">Câmera inativa</p>
          </div>
        )}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
        <div className="p-2 bg-zinc-900 rounded-lg text-center">
          <p className="text-zinc-500">Câmera</p>
          <p className={isCameraActive ? 'text-green-400' : 'text-zinc-500'}>
            {isCameraActive ? '✅ Ativa' : '❌ Inativa'}
          </p>
        </div>
        <div className="p-2 bg-zinc-900 rounded-lg text-center">
          <p className="text-zinc-500">Conexão LiveKit</p>
          <p className={isConnected ? 'text-green-400' : 'text-red-400'}>
            {isConnected ? '✅ Conectado' : '❌ Desconectado'}
          </p>
        </div>
      </div>

      <div className="flex gap-3 mt-4">
        {!isCameraActive ? (
          <button
            onClick={startCamera}
            disabled={!isConnected}
            className="flex-1 bg-green-600 hover:bg-green-700 disabled:bg-zinc-700 py-3 rounded-xl font-semibold"
          >
            📷 Iniciar Câmera
          </button>
        ) : (
          <button
            onClick={stopCamera}
            className="flex-1 bg-red-600 hover:bg-red-700 py-3 rounded-xl font-semibold"
          >
            ⏹ Parar Câmera
          </button>
        )}
      </div>

      <div className="mt-4 p-3 bg-zinc-900/50 rounded-xl border border-zinc-800">
        <p className="text-xs text-zinc-400">
          💡 Esta página simula uma câmera remota. Quando ativa, o vídeo é publicado
          na sala LiveKit e qualquer broadcaster inscrito pode recebê-lo.
        </p>
        <p className="text-xs text-zinc-500 mt-1">
          Sala: <span className="font-mono text-zinc-400">{roomSlug}</span>
        </p>
        <p className="text-xs text-zinc-500 mt-1">
          Nome: <span className="font-mono text-zinc-400">{cameraName}</span>
        </p>
      </div>
    </div>
  )
}