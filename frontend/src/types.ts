export interface SportInfo {
  id: string;
  name: string;
  icon: string;
  flashscore_id: string;
}

export interface Prediction {
  index: string;
  prob_1: string;
  prob_x: string;
  prob_2: string;
  marcador_probable: string;
  tip: string;
}

export interface ForebetPrediction {
  prob_1: string;
  prob_x: string;
  prob_2: string;
  marcador_probable: string;
  tip: string;
  avg_goles: string;
}

export interface Match {
  id: string;
  liga: string;
  pais: string;
  local: string;
  visitante: string;
  marcador_local: string;
  marcador_visitante: string;
  estado: string;
  estado_codigo: string;
  en_vivo: boolean;
  etapa: string;
  hora: string;
  fecha_hora: string;
  timestamp: number | null;
  parciales: string[];
  logo_local: string | null;
  logo_visitante: string | null;
  prediction?: Prediction | null;
  forebet?: ForebetPrediction | null;
  consensus?: boolean;
}

export interface League {
  nombre: string;
  pais: string;
  total: number;
  en_vivo: number;
  partidos: Match[];
}

export interface ScoresResponse {
  deporte: string;
  nombre_deporte: string;
  icono_deporte: string;
  day_offset: number;
  total_partidos: number;
  total_en_vivo: number;
  total_finalizados: number;
  total_proximos: number;
  updated_at: string;
  updated_at_legible: string;
  cached: boolean;
  cache_expires_in: number;
  cached_at: string;
  ligas: League[];
  partidos: Match[];
}

export type StatusFilter = 'todos' | 'en_vivo' | 'finalizados' | 'proximos';
export type DayOffset = -1 | 0 | 1;
export type ViewMode = 'por_liga' | 'por_probabilidad';

export type ParleyPick = '1' | 'X' | '2';
export type ParleySource = 'VITI' | 'FORE' | 'MANUAL';
export type OddsFormat = 'decimal' | 'american';
export type CurrencyCode = 'USD' | 'USDT' | 'Bs';

export interface ParleyLeg {
  matchId: string;
  sportId: string;
  sportName: string;
  dayOffset: DayOffset;
  dayLabel: string;
  liga: string;
  local: string;
  visitante: string;
  hora: string;
  pick: ParleyPick;
  source: ParleySource;
  modelProb: number | null;
  decimalOdds: number;
}

export interface ParleySlipStorage {
  legs: ParleyLeg[];
  stake: number;
  currency: CurrencyCode;
  oddsFormat: OddsFormat;
}
