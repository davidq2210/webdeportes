import React, { useEffect, useState } from 'react';
import { RefreshCw, Radio, Zap, ShieldCheck, AlertCircle } from 'lucide-react';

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
    <header className="border-b border-slate-800/80 bg-[#090d16]/95 backdrop-blur sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
        {/* Brand / Logo */}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-md bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center text-slate-950 font-black shadow-lg shadow-emerald-950/40">
            <Zap className="w-5 h-5 fill-slate-950" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold tracking-tight text-slate-100 uppercase font-mono">
                Web<span className="text-emerald-400">Deportes</span>
              </h1>
              <span className="text-[10px] tracking-wider uppercase px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-mono font-semibold">
                Terminal
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-mono">
              FLASHSCORE NATIVE FEED • ZERO HEADLESS • ULTRA-FAST
            </p>
          </div>
        </div>

        {/* Status Center (Caracas Clock & Stats) */}
        <div className="hidden md:flex items-center gap-4 text-xs font-mono">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-900 border border-slate-800 text-slate-300">
            <span className="text-slate-400">VET (UTC-4):</span>
            <span className="font-semibold text-emerald-400 tabular-nums">{caracasTime || '--:--:--'}</span>
          </div>

          <div className="flex items-center gap-2 px-2.5 py-1 rounded bg-slate-900 border border-slate-800 text-slate-300">
            <span>Partidos: <strong className="text-slate-100">{totalPartidos}</strong></span>
            {totalEnVivo > 0 && (
              <span className="flex items-center gap-1 text-emerald-400 font-semibold">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                {totalEnVivo} en vivo
              </span>
            )}
          </div>
        </div>

        {/* System Controls & Sync Indicator */}
        <div className="flex items-center gap-2 sm:gap-3 text-xs font-mono">
          {/* Connection status */}
          <div
            className={`flex items-center gap-1.5 px-2 py-1 rounded border text-[11px] ${
              backendConnected
                ? 'bg-emerald-950/30 text-emerald-400 border-emerald-800/40'
                : 'bg-rose-950/30 text-rose-400 border-rose-800/40'
            }`}
            title={backendConnected ? 'Conexión con FastAPI activa' : 'Error conectando con backend'}
          >
            {backendConnected ? (
              <>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="hidden sm:inline">CONECTADO</span>
              </>
            ) : (
              <>
                <AlertCircle className="w-3 h-3 text-rose-400" />
                <span className="hidden sm:inline">DESCONECTADO</span>
              </>
            )}
          </div>

          {/* Cache timer countdown */}
          <div className="hidden lg:flex items-center gap-1 text-[11px] text-slate-400 bg-slate-900/80 px-2 py-1 rounded border border-slate-800/80">
            <ShieldCheck className="w-3.5 h-3.5 text-teal-400" />
            <span>Caché: <strong className="text-slate-300 tabular-nums">{cacheExpiresIn}s</strong></span>
          </div>

          {/* Auto-refresh countdown indicator */}
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400 bg-slate-900 px-2.5 py-1 rounded border border-slate-800">
            <Radio className={`w-3 h-3 ${isFetching ? 'text-emerald-400 animate-spin' : 'text-slate-400'}`} />
            <span className="tabular-nums">Auto: <strong className="text-slate-200">{autoRefreshSeconds}s</strong></span>
          </div>

          {/* Manual Refresh button */}
          <button
            onClick={onRefresh}
            disabled={isFetching}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-slate-950 font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
            title="Refrescar datos ahora"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">SYNC</span>
          </button>
        </div>
      </div>
    </header>
  );
};
