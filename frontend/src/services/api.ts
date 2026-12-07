import { ScoresResponse, SportInfo } from '../types';

const API_BASE = import.meta.env.VITE_API_BASE || '/api';

export async function fetchSports(): Promise<SportInfo[]> {
  const res = await fetch(`${API_BASE}/sports`);
  if (!res.ok) {
    throw new Error(`Error ${res.status} al consultar deportes`);
  }
  return res.json();
}

export async function fetchScores(sport: string, day: number = 0): Promise<ScoresResponse> {
  const res = await fetch(`${API_BASE}/scores/${sport}?day=${day}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => null);
    throw new Error(errorData?.detail || `Error ${res.status} al consultar marcadores`);
  }
  return res.json();
}
