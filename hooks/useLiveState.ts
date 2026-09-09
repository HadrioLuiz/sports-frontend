'use client'

import { useState, useEffect, useCallback } from 'react'
import { useDataChannel } from '@livekit/components-react'

export interface LiveState {
  id: number
  room_id: number
  is_live: boolean
  active_camera_identity: string | null
  sports_profile: string
  current_period: number
  team_a_name: string
  team_b_name: string
  team_a_score: number
  team_b_score: number
  team_a_period_score: number
  team_b_period_score: number
  timer_mode: 'up' | 'down'
  timer_duration_seconds: number | null
  timer_started_at: string | null
  timer_elapsed_before_pause: number
  timer_running: boolean
}

export function useLiveState(roomSlug: string | null) {
  const [liveState, setLiveState] = useState<LiveState | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [now, setNow] = useState(() => Date.now())

  // Busca o estado atual assim que sabemos o slug — resolve o caso
  // de quem entra na sala depois de tudo já ter começado.
  useEffect(() => {
    if (!roomSlug) {
      queueMicrotask(() => setLoading(false))
      return
    }

    fetch(`${process.env.NEXT_PUBLIC_API_URL}/rooms/${encodeURIComponent(roomSlug)}/live-state`)
      .then(async res => {
        if (!res.ok) {
          const body = await res.json().catch(() => ({}))
          throw new Error(body.detail || 'Falha ao buscar estado da transmissão')
        }
        return res.json()
      })
      .then((data: LiveState) => {
        queueMicrotask(() => {
          setLiveState(data)
          setLoading(false)
        })
      })
      .catch(err => {
        queueMicrotask(() => {
          setError(err instanceof Error ? err.message : 'Erro ao carregar estado da transmissão')
          setLoading(false)
        })
      })
  }, [roomSlug])

  // Escuta atualizações em tempo real vindas do broadcaster, e também
  // expõe "send" para quem for o broadcaster propagar suas próprias ações.
  const { send } = useDataChannel('live-state', (msg) => {
    try {
      const text = new TextDecoder().decode(msg.payload)
      const data = JSON.parse(text) as LiveState
      setLiveState(data)
    } catch (err) {
      console.error('Erro ao processar estado da transmissão:', err)
    }
  })

  // Só fica "ticando" a cada segundo quando o cronômetro está rodando —
  // evita re-render desnecessário o resto do tempo.
  useEffect(() => {
    if (!liveState?.timer_running) return
    const interval = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(interval)
  }, [liveState?.timer_running])

  // Nunca "conta" localmente — sempre recalcula a partir do timestamp
  // absoluto, evitando qualquer deriva entre broadcaster e viewers.
  const timerSeconds = (() => {
    if (!liveState) return 0

    let elapsed = liveState.timer_elapsed_before_pause
    if (liveState.timer_running && liveState.timer_started_at) {
      const startedAt = new Date(liveState.timer_started_at).getTime()
      elapsed += Math.floor((now - startedAt) / 1000)
    }

    if (liveState.timer_mode === 'down') {
      const duration = liveState.timer_duration_seconds ?? 0
      return Math.max(duration - elapsed, 0)
    }

    return elapsed
  })()

  // Usado só pelo broadcaster: aplica localmente e propaga pra quem
  // já está conectado. A fonte da verdade continua sendo o banco.
  const applyAndBroadcast = useCallback((data: LiveState) => {
    setLiveState(data)
    const payload = new TextEncoder().encode(JSON.stringify(data))
    send(payload, { reliable: true })
  }, [send])

  return { liveState, loading, error, timerSeconds, applyAndBroadcast }
}