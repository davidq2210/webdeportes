import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  CurrencyCode,
  DayOffset,
  Match,
  OddsFormat,
  ParleyLeg,
  ParleyPick,
  ParleySlipStorage,
  ParleySource,
} from '../types';
import { getDayLabel, probToImpliedDecimal } from '../utils/parleyMath';

export const PARLEY_STORAGE_KEY = 'webdeportes_parley_slip';

const DEFAULT_STAKE = 10;
const DEFAULT_CURRENCY: CurrencyCode = 'USD';
const DEFAULT_ODDS_FORMAT: OddsFormat = 'decimal';

const VALID_CURRENCIES: CurrencyCode[] = ['USD', 'USDT', 'Bs'];
const VALID_ODDS_FORMATS: OddsFormat[] = ['decimal', 'american'];
const VALID_PICKS: ParleyPick[] = ['1', 'X', '2'];
const VALID_SOURCES: ParleySource[] = ['VITI', 'FORE', 'MANUAL'];

const sanitizeLeg = (raw: unknown): ParleyLeg | null => {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  if (
    typeof item.matchId !== 'string' ||
    !item.matchId ||
    typeof item.local !== 'string' ||
    typeof item.visitante !== 'string' ||
    !VALID_PICKS.includes(item.pick as ParleyPick) ||
    !VALID_SOURCES.includes(item.source as ParleySource)
  ) {
    return null;
  }

  const decimalOdds =
    typeof item.decimalOdds === 'number' && isFinite(item.decimalOdds) && item.decimalOdds >= 1
      ? Math.round(item.decimalOdds * 100) / 100
      : 2.0;

  const modelProb =
    typeof item.modelProb === 'number' && isFinite(item.modelProb) && item.modelProb > 0
      ? item.modelProb
      : null;

  const dayOffset: DayOffset =
    item.dayOffset === -1 || item.dayOffset === 0 || item.dayOffset === 1 ? item.dayOffset : 0;

  return {
    matchId: item.matchId,
    sportId: typeof item.sportId === 'string' ? item.sportId : 'futbol',
    sportName: typeof item.sportName === 'string' ? item.sportName : 'Deporte',
    dayOffset,
    dayLabel: typeof item.dayLabel === 'string' ? item.dayLabel : getDayLabel(dayOffset),
    liga: typeof item.liga === 'string' ? item.liga : '',
    local: item.local,
    visitante: item.visitante,
    hora: typeof item.hora === 'string' ? item.hora : '--:--',
    pick: item.pick as ParleyPick,
    source: item.source as ParleySource,
    modelProb,
    decimalOdds,
  };
};

const loadSlipFromStorage = (): ParleySlipStorage => {
  try {
    const raw = localStorage.getItem(PARLEY_STORAGE_KEY);
    if (!raw) {
      return {
        legs: [],
        stake: DEFAULT_STAKE,
        currency: DEFAULT_CURRENCY,
        oddsFormat: DEFAULT_ODDS_FORMAT,
      };
    }
    const parsed = JSON.parse(raw) as Partial<ParleySlipStorage>;
    const rawLegs = Array.isArray(parsed.legs) ? parsed.legs : [];
    const seenIds = new Set<string>();
    const legs: ParleyLeg[] = [];
    for (const item of rawLegs) {
      const clean = sanitizeLeg(item);
      if (clean && !seenIds.has(clean.matchId)) {
        seenIds.add(clean.matchId);
        legs.push(clean);
      }
    }

    const stake =
      typeof parsed.stake === 'number' && isFinite(parsed.stake) && parsed.stake >= 0
        ? parsed.stake
        : DEFAULT_STAKE;
    const currency = VALID_CURRENCIES.includes(parsed.currency as CurrencyCode)
      ? (parsed.currency as CurrencyCode)
      : DEFAULT_CURRENCY;
    const oddsFormat = VALID_ODDS_FORMATS.includes(parsed.oddsFormat as OddsFormat)
      ? (parsed.oddsFormat as OddsFormat)
      : DEFAULT_ODDS_FORMAT;

    return { legs, stake, currency, oddsFormat };
  } catch (e) {
    console.warn('Error al leer webdeportes_parley_slip de localStorage:', e);
    return {
      legs: [],
      stake: DEFAULT_STAKE,
      currency: DEFAULT_CURRENCY,
      oddsFormat: DEFAULT_ODDS_FORMAT,
    };
  }
};

export interface TogglePickInput {
  match: Match;
  sportId: string;
  sportName: string;
  dayOffset: DayOffset;
  pick: ParleyPick;
  source: ParleySource;
  modelProb: number | null;
}

interface ParleyContextValue {
  legs: ParleyLeg[];
  legsByMatchId: Record<string, ParleyLeg>;
  stake: number;
  currency: CurrencyCode;
  oddsFormat: OddsFormat;
  isDrawerOpen: boolean;
  setIsDrawerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  toggleDrawer: () => void;
  togglePick: (input: TogglePickInput) => void;
  updateLegOdds: (matchId: string, decimalOdds: number) => void;
  removeLeg: (matchId: string) => void;
  clearSlip: () => void;
  setStake: (stake: number) => void;
  setCurrency: (currency: CurrencyCode) => void;
  setOddsFormat: (format: OddsFormat) => void;
}

const ParleyContext = createContext<ParleyContextValue | null>(null);

export const ParleyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initial = useMemo(() => loadSlipFromStorage(), []);

  const [legs, setLegs] = useState<ParleyLeg[]>(initial.legs);
  const [stake, setStakeState] = useState<number>(initial.stake);
  const [currency, setCurrency] = useState<CurrencyCode>(initial.currency);
  const [oddsFormat, setOddsFormat] = useState<OddsFormat>(initial.oddsFormat);
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);

  useEffect(() => {
    try {
      const payload: ParleySlipStorage = {
        legs,
        stake,
        currency,
        oddsFormat,
      };
      localStorage.setItem(PARLEY_STORAGE_KEY, JSON.stringify(payload));
    } catch (e) {
      console.warn('Error al guardar webdeportes_parley_slip en localStorage:', e);
    }
  }, [legs, stake, currency, oddsFormat]);

  const toggleDrawer = useCallback(() => {
    setIsDrawerOpen((prev) => !prev);
  }, []);

  const togglePick = useCallback((input: TogglePickInput) => {
    const { match, sportId, sportName, dayOffset, pick, source, modelProb } = input;
    setLegs((prev) => {
      const existingIndex = prev.findIndex((leg) => leg.matchId === match.id);
      if (existingIndex !== -1) {
        const existing = prev[existingIndex];
        // Si es exactamente el mismo pick y fuente, lo quitamos del boleto
        if (existing.pick === pick && existing.source === source) {
          return prev.filter((leg) => leg.matchId !== match.id);
        }
        // Si cambia de pick (ej. 1 -> 2) o fuente (VITI -> FORE), reemplaza la selección de este partido
        const replaced: ParleyLeg = {
          matchId: match.id,
          sportId,
          sportName,
          dayOffset,
          dayLabel: getDayLabel(dayOffset),
          liga: match.liga,
          local: match.local,
          visitante: match.visitante,
          hora: match.hora || '--:--',
          pick,
          source,
          modelProb,
          decimalOdds: probToImpliedDecimal(modelProb),
        };
        const next = [...prev];
        next[existingIndex] = replaced;
        return next;
      }

      const newLeg: ParleyLeg = {
        matchId: match.id,
        sportId,
        sportName,
        dayOffset,
        dayLabel: getDayLabel(dayOffset),
        liga: match.liga,
        local: match.local,
        visitante: match.visitante,
        hora: match.hora || '--:--',
        pick,
        source,
        modelProb,
        decimalOdds: probToImpliedDecimal(modelProb),
      };
      return [...prev, newLeg];
    });
  }, []);

  const updateLegOdds = useCallback((matchId: string, decimalOdds: number) => {
    if (!isFinite(decimalOdds) || decimalOdds < 1) return;
    const rounded = Math.round(decimalOdds * 100) / 100;
    setLegs((prev) =>
      prev.map((leg) => (leg.matchId === matchId ? { ...leg, decimalOdds: rounded } : leg))
    );
  }, []);

  const removeLeg = useCallback((matchId: string) => {
    setLegs((prev) => prev.filter((leg) => leg.matchId !== matchId));
  }, []);

  const clearSlip = useCallback(() => {
    setLegs([]);
  }, []);

  const setStake = useCallback((nextStake: number) => {
    if (!isFinite(nextStake) || nextStake < 0) {
      setStakeState(0);
      return;
    }
    setStakeState(nextStake);
  }, []);

  const legsByMatchId = useMemo(() => {
    const map: Record<string, ParleyLeg> = {};
    for (const leg of legs) {
      map[leg.matchId] = leg;
    }
    return map;
  }, [legs]);

  const value = useMemo<ParleyContextValue>(
    () => ({
      legs,
      legsByMatchId,
      stake,
      currency,
      oddsFormat,
      isDrawerOpen,
      setIsDrawerOpen,
      toggleDrawer,
      togglePick,
      updateLegOdds,
      removeLeg,
      clearSlip,
      setStake,
      setCurrency,
      setOddsFormat,
    }),
    [
      legs,
      legsByMatchId,
      stake,
      currency,
      oddsFormat,
      isDrawerOpen,
      toggleDrawer,
      togglePick,
      updateLegOdds,
      removeLeg,
      clearSlip,
      setStake,
    ]
  );

  return <ParleyContext.Provider value={value}>{children}</ParleyContext.Provider>;
};

export const useParley = (): ParleyContextValue => {
  const ctx = useContext(ParleyContext);
  if (!ctx) {
    throw new Error('useParley debe usarse dentro de un ParleyProvider');
  }
  return ctx;
};
