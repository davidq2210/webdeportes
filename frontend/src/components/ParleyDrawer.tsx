import React, { useEffect, useMemo, useState } from 'react';
import {
  Calculator,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Trash2,
  X,
} from 'lucide-react';
import { useParley } from '../context/ParleyContext';
import { CurrencyCode, OddsFormat, ParleyLeg } from '../types';
import {
  americanToDecimal,
  calculateParleyMetrics,
  decimalToAmerican,
  formatMoney,
  formatOddsDisplay,
  formatParleySummaryText,
  probToImpliedDecimal,
} from '../utils/parleyMath';

const QUICK_STAKES = [5, 10, 20, 50, 100];
const CURRENCIES: CurrencyCode[] = ['USD', 'USDT', 'Bs'];

interface OddsInputProps {
  leg: ParleyLeg;
  oddsFormat: OddsFormat;
  onChangeDecimal: (matchId: string, val: number) => void;
}

const OddsInput: React.FC<OddsInputProps> = ({ leg, oddsFormat, onChangeDecimal }) => {
  const formatValue = (dec: number, fmt: OddsFormat) =>
    fmt === 'american' ? decimalToAmerican(dec) : dec.toFixed(2);

  const [draft, setDraft] = useState<string>(() => formatValue(leg.decimalOdds, oddsFormat));
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!isFocused) {
      setDraft(formatValue(leg.decimalOdds, oddsFormat));
    }
  }, [leg.decimalOdds, oddsFormat, isFocused]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setDraft(raw);

    if (oddsFormat === 'decimal') {
      const parsed = parseFloat(raw.replace(',', '.'));
      if (!isNaN(parsed) && isFinite(parsed) && parsed >= 1.01) {
        onChangeDecimal(leg.matchId, parsed);
      }
    } else {
      const parsed = parseInt(raw.trim(), 10);
      if (!isNaN(parsed)) {
        const dec = americanToDecimal(parsed);
        if (dec !== null) {
          onChangeDecimal(leg.matchId, dec);
        }
      }
    }
  };

  const handleBlur = () => {
    setIsFocused(false);
    setDraft(formatValue(leg.decimalOdds, oddsFormat));
  };

  return (
    <input
      type="text"
      inputMode={oddsFormat === 'decimal' ? 'decimal' : 'text'}
      aria-label={`Cuota ${oddsFormat === 'decimal' ? 'decimal' : 'americana'} para ${leg.local} vs ${leg.visitante}`}
      value={draft}
      onFocus={() => setIsFocused(true)}
      onChange={handleChange}
      onBlur={handleBlur}
      className="sport-input w-20 px-2 py-1 text-right font-mono text-xs font-medium text-ink tabular-nums"
    />
  );
};

export const ParleyDrawer: React.FC = () => {
  const {
    legs,
    stake,
    currency,
    oddsFormat,
    isDrawerOpen,
    setIsDrawerOpen,
    updateLegOdds,
    removeLeg,
    clearSlip,
    setStake,
    setCurrency,
    setOddsFormat,
  } = useParley();

  const [isMobileCollapsed, setIsMobileCollapsed] = useState(false);
  const [stakeDraft, setStakeDraft] = useState<string>(() => String(stake));
  const [stakeFocused, setStakeFocused] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!stakeFocused) {
      setStakeDraft(String(stake));
    }
  }, [stake, stakeFocused]);

  useEffect(() => {
    if (isDrawerOpen) {
      setIsMobileCollapsed(false);
    }
  }, [isDrawerOpen]);

  const metrics = useMemo(() => calculateParleyMetrics(legs, stake), [legs, stake]);

  if (!isDrawerOpen) {
    return null;
  }

  const handleStakeInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setStakeDraft(raw);
    if (raw.trim() === '') {
      setStake(0);
      return;
    }
    const parsed = parseFloat(raw.replace(',', '.'));
    if (!isNaN(parsed) && isFinite(parsed) && parsed >= 0) {
      setStake(parsed);
    }
  };

  const handleStakeBlur = () => {
    setStakeFocused(false);
    setStakeDraft(String(stake));
  };

  const handleCopySummary = async () => {
    if (legs.length === 0) return;
    const summary = formatParleySummaryText(legs, stake, currency, oddsFormat);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(summary);
      } else {
        const ta = document.createElement('textarea');
        ta.value = summary;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.warn('No se pudo copiar al portapapeles:', err);
    }
  };

  const probFormatted =
    metrics.combinedProbPct !== null
      ? metrics.combinedProbPct < 1
        ? `${metrics.combinedProbPct.toFixed(2)}%`
        : `${metrics.combinedProbPct.toFixed(1)}%`
      : null;

  const evFormatted =
    metrics.expectedValuePct !== null
      ? `${metrics.expectedValuePct >= 0 ? '+' : ''}${metrics.expectedValuePct.toFixed(1)}%`
      : null;

  return (
    <aside
      aria-label="Calculadora de Parley Multi-Deporte"
      className="fixed bottom-0 inset-x-0 z-[var(--z-modal)] lg:static lg:z-auto w-full lg:w-[376px] xl:w-[400px] shrink-0 lg:sticky lg:top-[176px] lg:self-start border-t-2 border-t-ink border-b-2 border-b-rule-2 lg:border-x border-rule bg-paper flex flex-col lg:max-h-[calc(100vh-192px)]"
    >
      {/* Barra superior del cajón */}
      <div className="px-3 py-2.5 bg-paper-2 border-b-2 border-rule-2 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Calculator className="w-4 h-4 text-ink shrink-0" aria-hidden="true" />
          <h2 className="font-display font-extrabold uppercase text-lg text-ink leading-none tracking-[var(--tracking-display)]">
            Boleto Parley
          </h2>
          <span
            className={`sport-display px-1.5 py-0.5 rounded-card text-xs tabular-nums ${
              legs.length > 0
                ? 'bg-accent text-accent-ink border border-ink'
                : 'bg-paper-3 text-ink-2 border border-rule'
            }`}
          >
            {legs.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Selector Decimal / Americana */}
          <div
            className="flex items-center bg-paper rounded-card p-0.5 border border-rule gap-0.5"
            role="group"
            aria-label="Formato de cuota"
          >
            <button
              type="button"
              onClick={() => setOddsFormat('decimal')}
              className={`sport-btn px-2 py-0.5 text-xs ${
                oddsFormat === 'decimal'
                  ? 'bg-ink text-paper'
                  : 'text-ink-2 hover:bg-paper-2 hover:text-ink'
              }`}
              title="Vista Cuota Decimal"
            >
              DEC
            </button>
            <button
              type="button"
              onClick={() => setOddsFormat('american')}
              className={`sport-btn px-2 py-0.5 text-xs ${
                oddsFormat === 'american'
                  ? 'bg-ink text-paper'
                  : 'text-ink-2 hover:bg-paper-2 hover:text-ink'
              }`}
              title="Vista Cuota Americana"
            >
              USA
            </button>
          </div>

          {legs.length > 0 && (
            <button
              type="button"
              onClick={clearSlip}
              className="sport-btn flex items-center gap-1 px-2 py-1 text-xs bg-paper border border-rule text-ink-2 hover:border-ink hover:text-error"
              title="Limpiar todo el boleto"
            >
              <Trash2 className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Limpiar todo</span>
            </button>
          )}

          {/* Plegar / desplegar en móvil */}
          <button
            type="button"
            onClick={() => setIsMobileCollapsed((prev) => !prev)}
            className="lg:hidden p-1 rounded-card border border-rule bg-paper text-ink-2 hover:text-ink hover:border-ink"
            aria-label={isMobileCollapsed ? 'Expandir boleto parley' : 'Plegar boleto parley'}
            aria-expanded={!isMobileCollapsed}
          >
            {isMobileCollapsed ? (
              <ChevronUp className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          {/* Cerrar panel */}
          <button
            type="button"
            onClick={() => setIsDrawerOpen(false)}
            className="p-1 rounded-card border border-rule bg-paper text-ink-2 hover:text-ink hover:border-ink"
            aria-label="Cerrar calculadora parley"
            title="Cerrar panel"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Cuerpo del cajón (ocultable en móvil cuando está plegado) */}
      <div
        className={`${
          isMobileCollapsed ? 'hidden lg:flex' : 'flex'
        } flex-col flex-1 min-h-0 max-h-[72vh] lg:max-h-none overflow-y-auto`}
      >
        {legs.length === 0 ? (
          <div className="p-6 text-center bg-paper">
            <p className="sport-display text-base text-ink mb-1">
              Boleto sin selecciones
            </p>
            <p className="text-xs font-body text-muted leading-relaxed">
              Haz clic en los picks <strong className="text-ink">1</strong>,{' '}
              <strong className="text-ink">X</strong> o <strong className="text-ink">2</strong> en
              cualquier partido de Fútbol, Béisbol, Básquetbol, Voleibol o Tenis para combinar
              pronósticos de Hoy y Mañana.
            </p>
          </div>
        ) : (
          <>
            {/* 1. Lista de selecciones activas */}
            <div className="divide-y divide-rule border-b-2 border-rule-2">
              {legs.map((leg) => {
                const implied = probToImpliedDecimal(leg.modelProb);
                const pickTitle =
                  leg.pick === '1'
                    ? `1 (${leg.local})`
                    : leg.pick === '2'
                    ? `2 (${leg.visitante})`
                    : 'X (Empate)';

                return (
                  <div key={leg.matchId} className="p-3 bg-paper hover:bg-paper-2 transition-colors duration-micro ease-out">
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <span className="sport-display text-[11px] px-1.5 py-0.5 rounded-card bg-ink text-paper">
                          {leg.sportName}
                        </span>
                        <span className="text-[11px] font-body font-medium px-1.5 py-0.5 rounded-card bg-paper-2 text-ink-2 border border-rule">
                          {leg.dayLabel}
                        </span>
                        <span
                          className={`sport-display text-[11px] px-1.5 py-0.5 rounded-card border ${
                            leg.source === 'VITI'
                              ? 'bg-ink text-paper border-ink'
                              : leg.source === 'FORE'
                              ? 'bg-paper-3 text-ink border-rule-2'
                              : 'bg-paper-2 text-ink-2 border-rule'
                          }`}
                        >
                          {leg.source}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeLeg(leg.matchId)}
                        aria-label={`Quitar ${leg.local} vs ${leg.visitante}`}
                        className="p-0.5 rounded-card text-muted hover:text-error hover:bg-paper-3 shrink-0"
                        title="Quitar selección"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <p className="text-xs font-body font-medium text-ink leading-snug mb-2">
                      {leg.local} <span className="text-muted font-normal">vs</span> {leg.visitante}
                    </p>

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="sport-display px-2 py-0.5 rounded-card bg-accent text-accent-ink border border-ink text-xs shrink-0"
                          title={pickTitle}
                        >
                          PICK {leg.pick}
                        </span>
                        <span className="text-[11px] font-mono text-muted tabular-nums truncate">
                          Prob:{' '}
                          <strong className="text-ink font-medium">
                            {leg.modelProb !== null ? `${leg.modelProb}%` : 'N/D'}
                          </strong>
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[11px] font-body text-muted">
                          {oddsFormat === 'decimal' ? 'Cuota' : 'USA'}
                        </span>
                        <OddsInput
                          leg={leg}
                          oddsFormat={oddsFormat}
                          onChangeDecimal={updateLegOdds}
                        />
                      </div>
                    </div>

                    {leg.modelProb !== null && (
                      <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono text-muted tabular-nums">
                        <span>
                          Implícita modelo: {formatOddsDisplay(implied, oddsFormat)}
                        </span>
                        <span>
                          {oddsFormat === 'decimal'
                            ? `USA: ${decimalToAmerican(leg.decimalOdds)}`
                            : `DEC: ${leg.decimalOdds.toFixed(2)}`}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* 2. Entrada de Inversión (Stake) */}
            <div className="p-3 bg-paper-2 border-b-2 border-rule-2 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="parley-stake-input"
                  className="sport-display text-sm text-ink"
                >
                  Inversión (Stake)
                </label>

                {/* Selector de Moneda */}
                <div
                  className="flex items-center bg-paper rounded-card p-0.5 border border-rule gap-0.5"
                  role="group"
                  aria-label="Moneda de apuesta"
                >
                  {CURRENCIES.map((curr) => (
                    <button
                      key={curr}
                      type="button"
                      onClick={() => setCurrency(curr)}
                      className={`sport-btn px-2 py-0.5 text-xs ${
                        currency === curr
                          ? 'bg-ink text-paper'
                          : 'text-ink-2 hover:bg-paper-2 hover:text-ink'
                      }`}
                    >
                      {curr}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <input
                    id="parley-stake-input"
                    type="number"
                    min="0"
                    step="any"
                    value={stakeDraft}
                    onFocus={() => setStakeFocused(true)}
                    onChange={handleStakeInputChange}
                    onBlur={handleStakeBlur}
                    className="sport-input w-full px-2.5 py-1.5 pr-12 font-mono text-sm font-medium text-ink tabular-nums"
                    placeholder="0.00"
                  />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-mono text-muted pointer-events-none">
                    {currency}
                  </span>
                </div>
              </div>

              {/* Botones rápidos de monto */}
              <div className="grid grid-cols-5 gap-1">
                {QUICK_STAKES.map((amount) => {
                  const isActive = stake === amount;
                  return (
                    <button
                      key={amount}
                      type="button"
                      onClick={() => {
                        setStake(amount);
                        setStakeDraft(String(amount));
                      }}
                      className={`sport-btn py-1 text-xs font-mono tabular-nums border ${
                        isActive
                          ? 'bg-ink text-paper border-ink'
                          : 'bg-paper text-ink-2 border-rule hover:border-ink hover:text-ink'
                      }`}
                    >
                      {amount}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Desglose Financiero Exacto */}
            <div className="p-3 bg-paper space-y-2">
              <div className="flex items-center justify-between text-xs border-b border-rule pb-1.5">
                <span className="font-body text-ink-2">Cuota Combinada Total</span>
                <span className="font-mono font-medium text-ink tabular-nums">
                  {metrics.combinedOdds.toFixed(2)}x
                </span>
              </div>

              <div className="flex items-center justify-between text-xs border-b border-rule pb-1.5 gap-2">
                <span className="font-body text-ink-2">Prob. Combinada Modelo</span>
                {probFormatted && metrics.expectedValuePct !== null ? (
                  <div className="flex items-center gap-1.5 font-mono tabular-nums">
                    <span className="font-medium text-ink">{probFormatted}</span>
                    <span
                      className={`sport-display px-1.5 py-0.5 rounded-card text-[11px] border ${
                        metrics.expectedValuePct >= 0
                          ? 'bg-paper-2 text-success border-success'
                          : 'bg-paper-2 text-error border-error'
                      }`}
                      title="Valor esperado comparando la cuota ingresada contra la probabilidad combinada del modelo"
                    >
                      {metrics.expectedValuePct >= 0 ? '+EV' : '-EV'} {evFormatted}
                    </span>
                  </div>
                ) : (
                  <span
                    className="font-mono text-xs text-muted tabular-nums"
                    title="Todos los partidos deben tener probabilidad de VITI o FORE para calcular el +EV/-EV del modelo"
                  >
                    N/D ({metrics.legsWithProbCount}/{legs.length} con modelo)
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between text-xs border-b border-rule pb-1.5">
                <span className="font-body text-ink-2">Porcentaje de Ganancia (ROI)</span>
                <span className="font-mono font-medium text-success tabular-nums">
                  +{metrics.roiPct.toFixed(1)}%
                </span>
              </div>

              <div className="flex items-center justify-between text-xs pb-1">
                <span className="font-body text-ink-2">Ganancia Neta Exacta</span>
                <span className="font-mono font-medium text-ink tabular-nums">
                  {formatMoney(metrics.netProfit, currency)}
                </span>
              </div>

              {/* Bloque destacado Cobro Total en chromatic-volt */}
              <div className="p-2.5 rounded-card border-2 border-ink bg-accent text-accent-ink flex items-center justify-between gap-2">
                <div>
                  <span className="sport-display block text-xs leading-none">
                    Cobro Total a Futuro
                  </span>
                  <span className="text-[11px] font-body text-accent-ink/80">
                    Inversión + Ganancia neta
                  </span>
                </div>
                <span className="font-mono font-medium text-lg leading-none tabular-nums">
                  {formatMoney(metrics.totalPayout, currency)}
                </span>
              </div>

              {/* 4. Botón Copiar Resumen */}
              <button
                type="button"
                onClick={handleCopySummary}
                className="sport-btn w-full py-2 px-3 flex items-center justify-center gap-2 bg-ink text-paper border-2 border-ink hover:bg-ink-2 text-sm"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
                    <span>Resumen Copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Copiar Resumen</span>
                  </>
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
