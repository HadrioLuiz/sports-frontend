export const SPORT_DISPLAY: Record<
  string,
  { label: string; periodLabel: string; showScore: boolean; timerEnabled: boolean }
> = {
  soccer: { label: 'Futebol', periodLabel: 'Tempo', showScore: true, timerEnabled: true },
  basketball: { label: 'Basquete', periodLabel: 'Quarto', showScore: true, timerEnabled: true },
  volleyball: { label: 'Vôlei', periodLabel: 'Set', showScore: true, timerEnabled: false },
  boxing: { label: 'Boxe', periodLabel: 'Round', showScore: false, timerEnabled: true },
  esports_cs: { label: 'E-sports', periodLabel: 'Game', showScore: true, timerEnabled: true },
  esports_league: { label: 'League of Legends', periodLabel: 'Game', showScore: true, timerEnabled: true }
};

export const SPORTS_LIST = Object.entries(SPORT_DISPLAY).map(([value, info]) => ({
  value,
  label: info.label,
}));

export function formatTimer(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(clamped / 60);
  const seconds = clamped % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}