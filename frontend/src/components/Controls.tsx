import React from 'react';
import { Search, X, Flame, TrendingUp, CheckCheck, LayoutList, Percent } from 'lucide-react';
import { DayOffset, SportInfo, StatusFilter, ViewMode } from '../types';

interface ControlsProps {
  sports: SportInfo[];
  selectedSport: string;
  onSelectSport: (sportId: string) => void;
  dayOffset: DayOffset;
  onChangeDay: (day: DayOffset) => void;
  viewMode: ViewMode;
  onChangeViewMode: (mode: ViewMode) => void;
  statusFilter: StatusFilter;
  onChangeFilter: (filter: StatusFilter) => void;
  onlyWithPrediction: boolean;
  onTogglePrediction: () => void;
  onlyConsensus: boolean;
  onToggleConsensus: () => void;
  searchQuery: string;
  onChangeSearch: (query: string) => void;
  totalPartidos: number;
  totalEnVivo: number;
  totalFinalizados: number;
  totalProximos: number;
  totalConPronostico?: number;
  totalConsenso?: number;
}

const SportIcon: React.FC<{ sportId: string }> = ({ sportId }) => {
  switch (sportId) {
    case 'futbol':
      return (
        <svg viewBox="0 0 16 16" className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <circle cx="8" cy="8" r="6.25" />
          <polygon points="8,4.7 10.7,6.7 9.7,9.9 6.3,9.9 5.3,6.7" />
        </svg>
      );
    case 'beisbol':
      return (
        <svg viewBox="0 0 16 16" className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <circle cx="8" cy="8" r="6.25" />
          <path d="M4.2 3.5c1.7 2.4 1.7 6.6 0 9" />
          <path d="M11.8 3.5c-1.7 2.4-1.7 6.6 0 9" />
        </svg>
      );
    case 'basquetbol':
      return (
        <svg viewBox="0 0 16 16" className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <circle cx="8" cy="8" r="6.25" />
          <path d="M1.8 8h12.4M8 1.8v12.4" />
        </svg>
      );
    case 'tenis':
      return (
        <svg viewBox="0 0 16 16" className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <circle cx="8" cy="8" r="6.25" />
          <path d="M3.2 4.5c2.2 2.2 2.2 4.8 0 7M12.8 4.5c-2.2 2.2-2.2 4.8 0 7" />
        </svg>
      );
    case 'voleibol':
      return (
        <svg viewBox="0 0 16 16" className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <circle cx="8" cy="8" r="6.25" />
          <path d="M8 8V1.8M8 8l5.4 3.1M8 8L2.6 11.1" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 16 16" className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <circle cx="8" cy="8" r="6.25" />
        </svg>
      );
  }
};

export const Controls: React.FC<ControlsProps> = ({
  sports,
  selectedSport,
  onSelectSport,
  dayOffset,
  onChangeDay,
  viewMode,
  onChangeViewMode,
  statusFilter,
  onChangeFilter,
  onlyWithPrediction,
  onTogglePrediction,
  onlyConsensus,
  onToggleConsensus,
  searchQuery,
  onChangeSearch,
  totalPartidos,
  totalEnVivo,
  totalFinalizados,
  totalProximos,
  totalConPronostico,
  totalConsenso,
}) => {
  return (
    <div className="bg-paper border-b-2 border-rule-2 md:sticky md:top-[58px] z-[var(--z-sticky)]">
      <div className="max-w-[var(--container)] mx-auto px-4 sm:px-6 lg:px-10">
        {/* Row 1: Sport Tabs */}
        <div className="flex items-center overflow-x-auto no-scrollbar border-b border-rule py-2 gap-1.5">
          {sports.map((sport) => {
            const isActive = selectedSport === sport.id;
            return (
              <button
                key={sport.id}
                type="button"
                onClick={() => onSelectSport(sport.id)}
                className={`sport-btn flex items-center gap-2 px-3 py-1.5 text-base whitespace-nowrap border-2 ${
                  isActive
                    ? 'bg-accent text-accent-ink border-ink'
                    : 'text-ink-2 border-transparent hover:bg-paper-2 hover:text-ink'
                }`}
              >
                <SportIcon sportId={sport.id} />
                <span>{sport.name}</span>
              </button>
            );
          })}
        </div>

        {/* Row 2: Secondary Controls (Days, View Mode, Filters, Search) */}
        <div className="py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Day Selector */}
            <div className="flex items-center bg-paper-2 rounded-card p-0.5 border border-rule gap-0.5">
              <button
                type="button"
                onClick={() => onChangeDay(-1)}
                className={`sport-btn px-3 py-1 text-sm ${
                  dayOffset === -1
                    ? 'bg-ink text-paper'
                    : 'text-ink-2 hover:bg-paper-3 hover:text-ink'
                }`}
              >
                Ayer
              </button>
              <button
                type="button"
                onClick={() => onChangeDay(0)}
                className={`sport-btn px-3 py-1 text-sm ${
                  dayOffset === 0
                    ? 'bg-ink text-paper'
                    : 'text-ink-2 hover:bg-paper-3 hover:text-ink'
                }`}
              >
                Hoy
              </button>
              <button
                type="button"
                onClick={() => onChangeDay(1)}
                className={`sport-btn px-3 py-1 text-sm ${
                  dayOffset === 1
                    ? 'bg-ink text-paper'
                    : 'text-ink-2 hover:bg-paper-3 hover:text-ink'
                }`}
              >
                Mañana
              </button>
            </div>

            {/* View Mode Switcher (Por Liga / Por % Probabilidad) */}
            <div className="flex items-center bg-paper-2 rounded-card p-0.5 border border-rule gap-0.5">
              <button
                type="button"
                onClick={() => onChangeViewMode('por_liga')}
                className={`sport-btn flex items-center gap-1.5 px-2.5 py-1 text-sm ${
                  viewMode === 'por_liga'
                    ? 'bg-ink text-paper'
                    : 'text-ink-2 hover:bg-paper-3 hover:text-ink'
                }`}
                title="Vista agrupada por competiciones"
              >
                <LayoutList className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Por Liga</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeViewMode('por_probabilidad')}
                className={`sport-btn flex items-center gap-1.5 px-2.5 py-1 text-sm ${
                  viewMode === 'por_probabilidad'
                    ? 'bg-ink text-paper'
                    : 'text-ink-2 hover:bg-paper-3 hover:text-ink'
                }`}
                title="Ranking plano ordenado de mayor a menor probabilidad"
              >
                <Percent className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Por % Probabilidad</span>
              </button>
            </div>
          </div>

          {/* Status Filters */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => onChangeFilter('todos')}
              className={`sport-btn px-2.5 py-1 text-sm whitespace-nowrap border tabular-nums ${
                statusFilter === 'todos'
                  ? 'bg-ink text-paper border-ink'
                  : 'text-ink-2 border-transparent hover:bg-paper-2 hover:text-ink'
              }`}
            >
              Todos ({totalPartidos})
            </button>

            <button
              type="button"
              onClick={() => onChangeFilter('en_vivo')}
              className={`sport-btn flex items-center gap-1.5 px-2.5 py-1 text-sm whitespace-nowrap border tabular-nums ${
                statusFilter === 'en_vivo'
                  ? 'bg-accent text-accent-ink border-ink'
                  : totalEnVivo > 0
                  ? 'bg-paper-2 text-ink border-ink hover:bg-paper-3'
                  : 'text-muted border-transparent hover:bg-paper-2 hover:text-ink-2'
              }`}
            >
              <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>En Vivo ({totalEnVivo})</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeFilter('finalizados')}
              className={`sport-btn px-2.5 py-1 text-sm whitespace-nowrap border tabular-nums ${
                statusFilter === 'finalizados'
                  ? 'bg-ink text-paper border-ink'
                  : 'text-ink-2 border-transparent hover:bg-paper-2 hover:text-ink'
              }`}
            >
              Finalizados ({totalFinalizados})
            </button>

            <button
              type="button"
              onClick={() => onChangeFilter('proximos')}
              className={`sport-btn px-2.5 py-1 text-sm whitespace-nowrap border tabular-nums ${
                statusFilter === 'proximos'
                  ? 'bg-ink text-paper border-ink'
                  : 'text-ink-2 border-transparent hover:bg-paper-2 hover:text-ink'
              }`}
            >
              Próximos ({totalProximos})
            </button>

            {/* Toggle Con Pronóstico */}
            <button
              type="button"
              onClick={onTogglePrediction}
              className={`sport-btn flex items-center gap-1.5 px-2.5 py-1 text-sm whitespace-nowrap border tabular-nums ${
                onlyWithPrediction
                  ? 'bg-ink text-paper border-ink'
                  : 'bg-paper-2 text-ink-2 border-rule hover:bg-paper-3 hover:text-ink'
              }`}
              title="Aislar partidos con pronósticos de Vitisport o Forebet"
            >
              <TrendingUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Con Pronóstico{totalConPronostico !== undefined ? ` (${totalConPronostico})` : ''}</span>
            </button>

            {/* Toggle Consenso */}
            <button
              type="button"
              onClick={onToggleConsensus}
              className={`sport-btn flex items-center gap-1.5 px-2.5 py-1 text-sm whitespace-nowrap border tabular-nums ${
                onlyConsensus
                  ? 'bg-accent text-accent-ink border-ink'
                  : 'bg-paper-2 text-ink-2 border-rule hover:bg-paper-3 hover:text-ink'
              }`}
              title="Aislar únicamente partidos donde Vitisport y Forebet coinciden en el ganador"
            >
              <CheckCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Consenso{totalConsenso !== undefined ? ` (${totalConsenso})` : ''}</span>
            </button>
          </div>

          {/* Search Box */}
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search
              className="w-3.5 h-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              aria-label="Buscar equipo o liga"
              placeholder="Buscar equipo o liga..."
              value={searchQuery}
              onChange={(e) => onChangeSearch(e.target.value)}
              className="sport-input w-full pl-8 pr-7 py-1.5 text-xs font-body placeholder:text-muted"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onChangeSearch('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-ink p-0.5 rounded-card"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
