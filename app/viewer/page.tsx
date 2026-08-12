'use client'

import { useState, useEffect, useCallback, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import {
  LiveKitRoom,
  useTracks,
  useChat,
  useDataChannel,
  useConnectionState,
  VideoTrack,
} from '@livekit/components-react'
import { ConnectionState, Track } from 'livekit-client'
import '@livekit/components-styles'

interface TokenResponse {
  token: string
  url: string
}

export default function ViewerPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-black text-white flex items-center justify-center p-4">
          <p className="text-zinc-500 text-sm">Carregando...</p>
        </div>
      }
    >
      <ViewerPageContent />
    </Suspense>
  )
}

function ViewerPageContent() {
  const searchParams = useSearchParams()
  const roomSlug = searchParams.get('room')

  const [viewerName] = useState(() => {
    if (typeof window === 'undefined') return 'Espectador'
    return new URLSearchParams(window.location.search).get('name') || 'Espectador'
  })

  const [tokenData, setTokenData] = useState<TokenResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!roomSlug) {
      queueMicrotask(() => setError('Transmissão não especificada.'))
      return
    }

    fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/token/viewer?room_slug=${encodeURIComponent(roomSlug)}&name=${encodeURIComponent(viewerName)}`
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
          setError(err.message || 'Não foi possível conectar à transmissão.')
        })
      })
  }, [roomSlug, viewerName])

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
      <ViewerView />
    </LiveKitRoom>
  )
}

function ViewerView() {
  const router = useRouter()
  const connectionState = useConnectionState()
  const isConnected = connectionState === ConnectionState.Connected

  const [inputMessage, setInputMessage] = useState('')
  const [activeCameraId, setActiveCameraId] = useState<string | null>(null)
  const [hasConnected, setHasConnected] = useState(false)

  const cameraTracks = useTracks([Track.Source.Camera])
  const { chatMessages, send: sendChatMessage } = useChat()

  useDataChannel('active-camera', (msg) => {
    try {
      const text = new TextDecoder().decode(msg.payload)
      const data = JSON.parse(text) as { identity: string | null }
      setActiveCameraId(data.identity)
    } catch (err) {
      console.error('Erro ao processar seleção de câmera:', err)
    }
  })

  const activeTrack = cameraTracks.find(
    t => t.participant.identity === activeCameraId
  )

  const sendMessageHandler = useCallback(() => {
    if (inputMessage.trim()) {
      sendChatMessage(inputMessage.trim())
      setInputMessage('')
    }
  }, [inputMessage, sendChatMessage])

  // Marca que já conectamos de fato pelo menos uma vez — isso evita
  // que o estado inicial de conexão (que também passa por "Disconnected"
  // antes de conectar) dispare o redirecionamento por engano.
  useEffect(() => {
    if (isConnected) {
      queueMicrotask(() => setHasConnected(true))
    }
  }, [isConnected])

  // Sala encerrada (delete_room no LiveKit) → o SDK desconecta o
  // participante de verdade. Detectamos isso e mandamos o viewer pra home.
  useEffect(() => {
    if (hasConnected && connectionState === ConnectionState.Disconnected) {
      router.push('/')
    }
  }, [hasConnected, connectionState, router])

  return (
    <div className="min-h-screen bg-black text-white p-6">
      <header className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold">🎬 SportsCast</h1>
          <p className="text-sm text-zinc-400">Transmissão ao vivo</p>
        </div>
        <div className="flex items-center gap-3">
          <span className={`w-3 h-3 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
          <span className="text-sm">{isConnected ? 'Conectado' : 'Desconectado'}</span>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <div className="bg-zinc-900 rounded-xl overflow-hidden aspect-video relative">
            {activeTrack ? (
              <>
                <VideoTrack trackRef={activeTrack} className="w-full h-full object-cover" />
                <div className="absolute top-3 left-3 flex items-center gap-2 bg-red-600 rounded-full px-3 py-1 text-xs font-bold">
                  <span className="w-2 h-2 bg-white rounded-full animate-pulse" />
                  AO VIVO
                </div>
              </>
            ) : (
              <div className="flex items-center justify-center h-full text-zinc-500">
                <div className="text-center">
                  <p className="text-4xl mb-2">📺</p>
                  <p>Aguardando o início da transmissão...</p>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="bg-zinc-900 rounded-xl p-4">
            <h2 className="text-lg font-bold mb-3">💬 Chat</h2>

            <div className="h-96 overflow-y-auto space-y-2 mb-3 text-sm">
              {chatMessages.length === 0 ? (
                <div className="text-zinc-500 text-center py-4">Nenhuma mensagem ainda</div>
              ) : (
                chatMessages.map((msg) => (
                  <div key={msg.id} className="border-b border-zinc-800 pb-1">
                    <span className="font-semibold text-blue-400">{msg.from?.name ?? 'Desconhecido'}:</span>
                    <span className="ml-2 text-zinc-300">{msg.message}</span>
                  </div>
                ))
              )}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && sendMessageHandler()}
                placeholder="Digite uma mensagem..."
                className="flex-1 bg-zinc-800 rounded-lg px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-blue-500"
                disabled={!isConnected}
              />
              <button
                onClick={sendMessageHandler}
                disabled={!isConnected || !inputMessage.trim()}
                className="bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-700 px-4 py-2 rounded-lg text-sm font-semibold"
              >
                Enviar
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}