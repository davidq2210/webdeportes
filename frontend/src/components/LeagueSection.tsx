import React, { useState } from 'react';
import { Star, ChevronDown, ChevronUp, Flame } from 'lucide-react';
import { League } from '../types';
import { MatchCard } from './MatchCard';

interface LeagueSectionProps {
  league: League;
  isPinned: boolean;
  onTogglePin: (leagueName: string) => void;
}

export const LeagueSection: React.FC<LeagueSectionProps> = ({
  league,
  isPinned,
  onTogglePin,
}) => {
  const [isOpen, setIsOpen] = useState(true);

  return (
    <div
      className={`rounded-lg border mb-3 overflow-hidden transition-all shadow-sm ${
        isPinned
          ? 'border-amber-500/40 bg-slate-950/90 shadow-amber-950/20'
          : 'border-slate-800/80 bg-slate-950/60'
      }`}
    >
      {/* Cabecera de la Liga */}
      <div
        className={`px-3 py-2 flex items-center justify-between gap-3 border-b cursor-pointer select-none ${
          isPinned
            ? 'bg-amber-950/15 border-amber-500/30'
            : 'bg-slate-900/70 border-slate-800/80 hover:bg-slate-900/90'
        }`}
        onClick={() => setIsOpen(!isOpen)}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {/* Botón de fijar (Estrella) */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              onTogglePin(league.nombre);
            }}
            className={`p-1 rounded transition-colors ${
              isPinned
                ? 'text-amber-400 hover:text-amber-300 bg-amber-400/10'
                : 'text-slate-600 hover:text-amber-400 hover:bg-slate-800'
            }`}
            title={isPinned ? 'Desfijar de favoritas' : 'Fijar en favoritas'}
          >
            <Star className={`w-4 h-4 ${isPinned ? 'fill-amber-400' : ''}`} />
          </button>

          {/* Nombre de la liga y país */}
          <div className="flex items-center gap-2 truncate">
            {league.pais && (
              <span className="text-[10px] font-mono tracking-wider font-semibold uppercase px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700/60">
                {league.pais}
              </span>
            )}
            <h2 className="text-xs sm:text-sm font-bold text-slate-100 truncate tracking-tight">
              {league.nombre.includes(':')
                ? league.nombre.split(':').slice(1).join(':').trim()
                : league.nombre}
            </h2>
          </div>
        </div>

        {/* Badges y control desplegable */}
        <div className="flex items-center gap-2 shrink-0 font-mono text-xs">
          {league.en_vivo > 0 && (
            <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
              <Flame className="w-3 h-3 text-emerald-400 animate-pulse" />
              {league.en_vivo} en vivo
            </span>
          )}
          <span className="text-[11px] text-slate-400 bg-slate-800/60 px-1.5 py-0.5 rounded border border-slate-700/40">
            {league.total} {league.total === 1 ? 'partido' : 'partidos'}
          </span>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen(!isOpen);
            }}
            className="text-slate-400 hover:text-slate-200 p-0.5"
          >
            {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Lista de partidos */}
      {isOpen && (
        <div className="divide-y divide-slate-800/40">
          {league.partidos.map((match) => (
            <MatchCard key={match.id} match={match} />
          ))}
        </div>
      )}
    </div>
  );
};
