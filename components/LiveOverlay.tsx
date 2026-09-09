'use client'

import { SPORT_DISPLAY, formatTimer } from '@/lib/sportDisplay'
import type { LiveState } from '@/hooks/useLiveState'

interface LiveOverlayProps {
  liveState: LiveState
  timerSeconds: number
}

export default function LiveOverlay({ liveState, timerSeconds }: LiveOverlayProps) {
  if (!liveState.is_live) return null

  const display = SPORT_DISPLAY[liveState.sports_profile] ?? {
    label: liveState.sports_profile,
    periodLabel: 'Período',
    showScore: true,
    timerEnabled: true,
  }

  return (
    <div className="absolute top-3 right-3 bg-black/80 rounded-lg px-4 py-2 text-white text-sm space-y-1 z-10">
      <div className="text-center text-[10px] uppercase tracking-wide text-zinc-400">
        {display.periodLabel} {liveState.current_period}
      </div>

      {display.showScore && (
        <div className="flex items-center justify-center gap-2 font-bold">
          <span className="truncate max-w-20">{liveState.team_a_name}</span>
          <span className="text-lg">{liveState.team_a_score}</span>
          <span className="text-zinc-500">x</span>
          <span className="text-lg">{liveState.team_b_score}</span>
          <span className="truncate max-w-20">{liveState.team_b_name}</span>
        </div>
      )}

      {liveState.sports_profile === 'volleyball' && (
        <div className="text-center text-xs text-zinc-400">
          Set atual: {liveState.team_a_period_score} x {liveState.team_b_period_score}
        </div>
      )}

      {display.timerEnabled && (
        <div className="text-center font-mono text-base">
          {formatTimer(timerSeconds)}
        </div>
      )}
    </div>
  )
}