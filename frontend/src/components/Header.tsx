import React, { useEffect, useState } from 'react';
import { RefreshCw, Radio, Zap, ShieldCheck, AlertCircle, Ticket } from 'lucide-react';
import { useParley } from '../context/ParleyContext';

interface HeaderProps {
  backendConnected: boolean;
  isFetching: boolean;
  lastUpdated: string | null;
  cacheExpiresIn: number;
  autoRefreshSeconds: number;
  totalPartidos: number;
  totalEnVivo: number;
  onRefresh: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  backendConnected,
  isFetching,
  lastUpdated,
  cacheExpiresIn,
  autoRefreshSeconds,
  totalPartidos,
  totalEnVivo,
  onRefresh,
}) => {
  const { legs, isDrawerOpen, toggleDrawer } = useParley();

  // Reloj en tiempo real hora de Venezuela (UTC-4)
  const [caracasTime, setCaracasTime] = useState<string>('');

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      // Formatear en hora de Caracas
      const formatter = new Intl.DateTimeFormat('es-VE', {
        timeZone: 'America/Caracas',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      });
      setCaracasTime(formatter.format(now));
    };

    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <header className="border-b-2 border-rule-2 bg-paper sticky top-0 z-[var(--z-sticky-nav)]">
      <div className="max-w-[var(--container)] mx-auto px-4 sm:px-6 lg:px-10 py-2.5 flex flex-wrap items-center justify-between gap-3">
        {/* Brand / Logo */}
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-8 h-8 rounded-card bg-ink text-accent flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            <Zap className="w-4 h-4 fill-accent" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="font-display font-extrabold text-2xl leading-none tracking-[var(--tracking-display)] text-ink uppercase">
                WebDeportes
              </h1>
              <span className="text-xs px-2 py-0.5 rounded-card bg-paper-2 text-ink-2 border border-rule font-body font-medium">
                Terminal
              </span>
            </div>
            <p className="text-xs text-muted font-body truncate" title={lastUpdated ? `Actualizado: ${lastUpdated}` : undefined}>
              Feed nativo Flashscore, tiempo real
            </p>
          </div>
        </div>

        {/* Status Center (Caracas Clock & Stats) */}
        <div className="hidden md:flex items-center gap-2.5 text-xs">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-card bg-paper-2 border border-rule text-ink-2 font-body">
            <span className="text-muted">VET (UTC-4):</span>
            <span className="font-mono font-medium text-ink tabular-nums">
              {caracasTime || '--:--:--'}
            </span>
          </div>

          <div className="flex items-center gap-2 text-ink-2 font-body">
            <span className="px-2.5 py-1 rounded-card bg-paper-2 border border-rule">
              Partidos: <strong className="font-mono font-medium text-ink tabular-nums">{totalPartidos}</strong>
            </span>
            {totalEnVivo > 0 && (
              <span className="sport-display inline-flex items-center px-2.5 py-1 rounded-card bg-accent text-accent-ink border border-ink text-xs tabular-nums">
                {totalEnVivo} EN VIVO
              </span>
            )}
          </div>
        </div>

        {/* System Controls & Sync Indicator */}
        <div className="flex items-center gap-2 text-xs">
          {/* Connection status */}
          <div
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-card border font-body font-medium ${
              backendConnected
                ? 'bg-paper-2 text-ink-2 border-rule'
                : 'bg-paper-2 text-error border-error'
            }`}
            title={backendConnected ? 'Conexión con FastAPI activa' : 'Error conectando con backend'}
          >
            {backendConnected ? (
              <>
                <ShieldCheck className="w-3.5 h-3.5 text-success shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Conectado</span>
              </>
            ) : (
              <>
                <AlertCircle className="w-3.5 h-3.5 text-error shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Desconectado</span>
              </>
            )}
          </div>

          {/* Cache timer countdown */}
          <div className="hidden lg:flex items-center gap-1.5 text-xs text-muted bg-paper-2 px-2.5 py-1 rounded-card border border-rule font-body">
            <span>
              Caché: <strong className="font-mono font-medium text-ink tabular-nums">{cacheExpiresIn}s</strong>
            </span>
          </div>

          {/* Auto-refresh countdown indicator */}
          <div className="flex items-center gap-1.5 text-xs text-muted bg-paper-2 px-2.5 py-1 rounded-card border border-rule font-body">
            <Radio
              className={`w-3.5 h-3.5 shrink-0 ${isFetching ? 'text-ink animate-spin keep-motion' : 'text-muted'}`}
              aria-hidden="true"
            />
            <span className="tabular-nums">
              Auto: <strong className="font-mono font-medium text-ink">{autoRefreshSeconds}s</strong>
            </span>
          </div>

          {/* Parley Calculator Toggle */}
          <button
            type="button"
            onClick={toggleDrawer}
            aria-expanded={isDrawerOpen}
            aria-label={`Abrir o cerrar calculadora parley (${legs.length} selecciones)`}
            className={`sport-btn flex items-center gap-1.5 px-3 py-1.5 text-sm tabular-nums border-2 ${
              legs.length > 0
                ? 'bg-accent text-accent-ink border-ink hover:bg-paper-3'
                : isDrawerOpen
                ? 'bg-ink text-paper border-ink'
                : 'bg-paper-2 text-ink-2 border-rule hover:border-ink hover:text-ink'
            }`}
            title="Abrir / cerrar Calculadora de Parley"
          >
            <Ticket className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>PARLEY ({legs.length})</span>
          </button>

          {/* Manual Refresh button */}
          <button
            type="button"
            onClick={onRefresh}
            disabled={isFetching}
            className="sport-btn flex items-center gap-1.5 px-3 py-1.5 bg-paper-2 text-ink border-2 border-ink hover:bg-paper-3 text-sm disabled:opacity-55 disabled:cursor-not-allowed"
            title="Refrescar datos ahora"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 shrink-0 ${isFetching ? 'animate-spin keep-motion' : ''}`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">SYNC</span>
          </button>
        </div>
      </div>
    </header>
  );
};
