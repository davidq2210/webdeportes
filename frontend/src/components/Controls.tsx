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
    <div className="bg-[#0b101c] border-b border-slate-800/80 sticky top-[53px] z-30 shadow-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        {/* Row 1: Sport Tabs */}
        <div className="flex items-center overflow-x-auto no-scrollbar border-b border-slate-800/60 py-1.5 gap-1.5">
          {sports.map((sport) => {
            const isActive = selectedSport === sport.id;
            return (
              <button
                key={sport.id}
                onClick={() => onSelectSport(sport.id)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-all ${
                  isActive
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent'
                }`}
              >
                <span className="text-sm">{sport.icon}</span>
                <span>{sport.name}</span>
              </button>
            );
          })}
        </div>

        {/* Row 2: Secondary Controls (Days, View Mode, Filters, Search) */}
        <div className="py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Day Selector */}
            <div className="flex items-center bg-slate-900/90 rounded-md p-0.5 border border-slate-800 text-xs font-mono">
              <button
                onClick={() => onChangeDay(-1)}
                className={`px-3 py-1 rounded text-xs transition-colors ${
                  dayOffset === -1
                    ? 'bg-slate-800 text-slate-100 font-bold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Ayer
              </button>
              <button
                onClick={() => onChangeDay(0)}
                className={`px-3 py-1 rounded text-xs transition-colors ${
                  dayOffset === 0
                    ? 'bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Hoy
              </button>
              <button
                onClick={() => onChangeDay(1)}
                className={`px-3 py-1 rounded text-xs transition-colors ${
                  dayOffset === 1
                    ? 'bg-slate-800 text-slate-100 font-bold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Mañana
              </button>
            </div>

            {/* View Mode Switcher (Por Liga / Por % Probabilidad) */}
            <div className="flex items-center bg-slate-900/90 rounded-md p-0.5 border border-slate-800 text-xs font-mono">
              <button
                onClick={() => onChangeViewMode('por_liga')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs transition-colors ${
                  viewMode === 'por_liga'
                    ? 'bg-slate-800 text-slate-100 font-bold shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Vista agrupada por competiciones"
              >
                <LayoutList className="w-3.5 h-3.5" />
                <span>Por Liga</span>
              </button>
              <button
                onClick={() => onChangeViewMode('por_probabilidad')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs transition-all ${
                  viewMode === 'por_probabilidad'
                    ? 'bg-amber-500/20 text-amber-300 font-bold border border-amber-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Ranking plano ordenado de mayor a menor probabilidad"
              >
                <Percent className="w-3.5 h-3.5 text-amber-400" />
                <span>Por % Probabilidad</span>
              </button>
            </div>
          </div>

          {/* Status Filters */}
          <div className="flex items-center gap-1 overflow-x-auto text-xs font-mono">
            <button
              onClick={() => onChangeFilter('todos')}
              className={`px-2.5 py-1 rounded transition-colors ${
                statusFilter === 'todos'
                  ? 'bg-slate-800 text-slate-100 font-semibold border border-slate-700'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Todos ({totalPartidos})
            </button>
            <button
              onClick={() => onChangeFilter('en_vivo')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded transition-colors ${
                statusFilter === 'en_vivo'
                  ? 'bg-emerald-950/60 text-emerald-400 font-semibold border border-emerald-800/80 shadow-sm'
                  : totalEnVivo > 0
                  ? 'text-emerald-400 hover:bg-emerald-950/30'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              <Flame className={`w-3 h-3 ${totalEnVivo > 0 ? 'text-emerald-400 animate-pulse' : 'text-slate-500'}`} />
              <span>En Vivo ({totalEnVivo})</span>
            </button>
            <button
              onClick={() => onChangeFilter('finalizados')}
              className={`px-2.5 py-1 rounded transition-colors ${
                statusFilter === 'finalizados'
                  ? 'bg-slate-800 text-slate-100 font-semibold border border-slate-700'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Finalizados ({totalFinalizados})
            </button>
            <button
              onClick={() => onChangeFilter('proximos')}
              className={`px-2.5 py-1 rounded transition-colors ${
                statusFilter === 'proximos'
                  ? 'bg-slate-800 text-slate-100 font-semibold border border-slate-700'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Próximos ({totalProximos})
            </button>

            {/* Toggle Con Pronóstico */}
            <button
              onClick={onTogglePrediction}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded transition-all border ${
                onlyWithPrediction
                  ? 'bg-amber-500/20 text-amber-300 font-semibold border-amber-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 border-slate-800 bg-slate-900/60'
              }`}
              title="Aislar partidos con pronósticos de Vitisport o Forebet"
            >
              <TrendingUp className={`w-3 h-3 ${onlyWithPrediction ? 'text-amber-400' : 'text-slate-500'}`} />
              <span>Con Pronóstico{totalConPronostico !== undefined ? ` (${totalConPronostico})` : ''}</span>
            </button>

            {/* Toggle Consenso */}
            <button
              onClick={onToggleConsensus}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded transition-all border ${
                onlyConsensus
                  ? 'bg-amber-500/25 text-amber-300 font-semibold border-amber-500/50 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 border-slate-800 bg-slate-900/60'
              }`}
              title="Aislar únicamente partidos donde Vitisport y Forebet coinciden en el ganador"
            >
              <CheckCheck className={`w-3 h-3 ${onlyConsensus ? 'text-amber-400' : 'text-slate-500'}`} />
              <span>Consenso{totalConsenso !== undefined ? ` (${totalConsenso})` : ''}</span>
            </button>
          </div>

          {/* Search Box */}
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar equipo o liga..."
              value={searchQuery}
              onChange={(e) => onChangeSearch(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded-md pl-8 pr-7 py-1 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/50 font-mono transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => onChangeSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
