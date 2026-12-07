import type { CurrencyCode, DayOffset, OddsFormat, ParleyLeg } from '../types';

export const getDayLabel = (dayOffset: DayOffset): string => {
  if (dayOffset === -1) return 'Ayer';
  if (dayOffset === 1) return 'Mañana';
  return 'Hoy';
};

export const parseProbPercent = (str?: string | null): number | null => {
  if (!str) return null;
  const cleaned = str.replace('%', '').trim();
  if (!cleaned) return null;
  const num = parseFloat(cleaned);
  if (isNaN(num) || !isFinite(num)) return null;
  return num;
};

export const probToImpliedDecimal = (probPercent: number | null): number => {
  if (probPercent === null || !isFinite(probPercent) || probPercent <= 0) {
    return 2.0;
  }
  const raw = 100 / probPercent;
  return Math.max(1.01, Math.round(raw * 100) / 100);
};

export const decimalToAmerican = (decimalOdds: number): string => {
  if (!isFinite(decimalOdds) || decimalOdds <= 1) {
    return 'N/A';
  }
  if (decimalOdds >= 2) {
    const val = Math.round((decimalOdds - 1) * 100);
    return `+${val}`;
  }
  const val = Math.round(-100 / (decimalOdds - 1));
  return `${val}`;
};

export const americanToDecimal = (americanOdds: number): number | null => {
  if (!isFinite(americanOdds)) return null;
  if (americanOdds >= 100) {
    return Math.round((1 + americanOdds / 100) * 100) / 100;
  }
  if (americanOdds <= -100) {
    return Math.round((1 + 100 / Math.abs(americanOdds)) * 100) / 100;
  }
  return null;
};

export const formatOddsDisplay = (decimalOdds: number, format: OddsFormat): string => {
  if (!isFinite(decimalOdds) || decimalOdds <= 0) return '-';
  if (format === 'american') {
    return decimalToAmerican(decimalOdds);
  }
  return decimalOdds.toFixed(2);
};

export const formatMoney = (amount: number, currency: CurrencyCode): string => {
  const safe = isFinite(amount) ? amount : 0;
  const formatted = safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  switch (currency) {
    case 'USD':
      return `$${formatted} USD`;
    case 'USDT':
      return `${formatted} USDT`;
    case 'Bs':
      return `Bs ${formatted}`;
  }
};

export interface ParleyMetrics {
  combinedOdds: number;
  combinedProbPct: number | null;
  hasFullModelProb: boolean;
  legsWithProbCount: number;
  expectedValuePct: number | null;
  roiPct: number;
  netProfit: number;
  totalPayout: number;
}

export const calculateParleyMetrics = (legs: ParleyLeg[], stake: number): ParleyMetrics => {
  const safeStake = isFinite(stake) && stake > 0 ? stake : 0;

  if (legs.length === 0) {
    return {
      combinedOdds: 0,
      combinedProbPct: null,
      hasFullModelProb: false,
      legsWithProbCount: 0,
      expectedValuePct: null,
      roiPct: 0,
      netProfit: 0,
      totalPayout: 0,
    };
  }

  const combinedOdds = legs.reduce((acc, leg) => {
    const odds = isFinite(leg.decimalOdds) && leg.decimalOdds >= 1 ? leg.decimalOdds : 1;
    return acc * odds;
  }, 1);

  const legsWithProbCount = legs.filter(
    (leg) => leg.modelProb !== null && isFinite(leg.modelProb) && leg.modelProb > 0
  ).length;
  const hasFullModelProb = legsWithProbCount === legs.length;

  const combinedProbFraction = hasFullModelProb
    ? legs.reduce((acc, leg) => acc * ((leg.modelProb as number) / 100), 1)
    : null;

  const combinedProbPct = combinedProbFraction !== null ? combinedProbFraction * 100 : null;
  const expectedValuePct =
    combinedProbFraction !== null ? (combinedOdds * combinedProbFraction - 1) * 100 : null;

  const roiPct = (combinedOdds - 1) * 100;
  const netProfit = safeStake * (combinedOdds - 1);
  const totalPayout = safeStake * combinedOdds;

  return {
    combinedOdds,
    combinedProbPct,
    hasFullModelProb,
    legsWithProbCount,
    expectedValuePct,
    roiPct,
    netProfit,
    totalPayout,
  };
};

export const formatParleySummaryText = (
  legs: ParleyLeg[],
  stake: number,
  currency: CurrencyCode,
  oddsFormat: OddsFormat
): string => {
  const metrics = calculateParleyMetrics(legs, stake);
  const safeStake = isFinite(stake) && stake > 0 ? stake : 0;

  const lines: string[] = [
    `WEBDEPORTES — BOLETO PARLEY (${legs.length} ${legs.length === 1 ? 'selección' : 'selecciones'})`,
    '----------------------------------------',
  ];

  legs.forEach((leg, idx) => {
    const pickLabel = leg.pick === '1' ? `${leg.local} (1)` : leg.pick === '2' ? `${leg.visitante} (2)` : 'Empate (X)';
    const probText = leg.modelProb !== null ? `${leg.modelProb}%` : 'N/D';
    const oddsText = formatOddsDisplay(leg.decimalOdds, oddsFormat);
    lines.push(
      `${idx + 1}. [${leg.sportName} · ${leg.dayLabel}] ${leg.local} vs ${leg.visitante}`
    );
    lines.push(
      `   Pick: ${pickLabel} | Fuente: ${leg.source} | Prob: ${probText} | Cuota: ${oddsText}`
    );
  });

  lines.push('----------------------------------------');
  lines.push(`Cuota Total: ${metrics.combinedOdds.toFixed(2)}x`);
  if (metrics.combinedProbPct !== null && metrics.expectedValuePct !== null) {
    const evSign = metrics.expectedValuePct >= 0 ? '+EV' : '-EV';
    const evFormatted = `${metrics.expectedValuePct >= 0 ? '+' : ''}${metrics.expectedValuePct.toFixed(1)}%`;
    const probFormatted =
      metrics.combinedProbPct < 1 ? metrics.combinedProbPct.toFixed(2) : metrics.combinedProbPct.toFixed(1);
    lines.push(`Prob. Modelo: ${probFormatted}% (${evSign} ${evFormatted})`);
  }
  lines.push(`ROI: +${metrics.roiPct.toFixed(1)}%`);
  lines.push(`Inversión: ${formatMoney(safeStake, currency)}`);
  lines.push(`Ganancia Neta: ${formatMoney(metrics.netProfit, currency)}`);
  lines.push(`Cobro Total: ${formatMoney(metrics.totalPayout, currency)}`);

  return lines.join('\n');
};
