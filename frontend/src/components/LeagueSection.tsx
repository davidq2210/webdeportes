import React, { useState } from 'react';
import { Star, ChevronDown, ChevronUp } from 'lucide-react';
import { DayOffset, League } from '../types';
import { MatchCard } from './MatchCard';

interface LeagueSectionProps {
  league: League;
  isPinned: boolean;
  onTogglePin: (leagueName: string) => void;
  sportId: string;
  sportName: string;
  dayOffset: DayOffset;
}

export const LeagueSection: React.FC<LeagueSectionProps> = ({
  league,
  isPinned,
  onTogglePin,
  sportId,
  sportName,
  dayOffset,
}) => {
  const [isOpen, setIsOpen] = useState(true);

  return (
    <section
      className={`border-b border-rule transition-colors duration-micro ease-out ${
        isPinned
          ? 'border-t-2 border-t-ink bg-paper-2'
          : 'border-t-2 border-t-rule-2 bg-paper'
      }`}
    >
      {/* Cabecera de la Liga */}
      <div
        className={`px-3 py-2 flex items-center justify-between gap-3 border-b border-rule cursor-pointer select-none transition-colors duration-micro ease-out ${
          isPinned ? 'bg-paper-2 hover:bg-paper-3' : 'bg-paper-2 hover:bg-paper-3'
        }`}
        onClick={() => setIsOpen(!isOpen)}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {/* Botón de fijar (Estrella) */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTogglePin(league.nombre);
            }}
            aria-label={isPinned ? `Desfijar ${league.nombre} de favoritas` : `Fijar ${league.nombre} en favoritas`}
            className={`p-1 rounded-card border transition-colors duration-micro ease-out shrink-0 ${
              isPinned
                ? 'bg-accent text-accent-ink border-ink'
                : 'bg-paper text-muted border-rule hover:text-ink hover:border-ink'
            }`}
            title={isPinned ? 'Desfijar de favoritas' : 'Fijar en favoritas'}
          >
            <Star className={`w-3.5 h-3.5 ${isPinned ? 'fill-accent-ink' : ''}`} aria-hidden="true" />
          </button>

          {/* Nombre de la liga y país */}
          <div className="flex items-center gap-2 min-w-0">
            {league.pais && (
              <span className="text-xs font-body font-medium px-1.5 py-0.5 rounded-card bg-paper text-ink-2 border border-rule shrink-0">
                {league.pais}
              </span>
            )}
            <h2 className="font-display font-extrabold uppercase text-lg sm:text-xl text-ink truncate leading-none tracking-[var(--tracking-display)]">
              {league.nombre.includes(':')
                ? league.nombre.split(':').slice(1).join(':').trim()
                : league.nombre}
            </h2>
          </div>
        </div>

        {/* Badges y control desplegable */}
        <div className="flex items-center gap-2 shrink-0 text-xs">
          {league.en_vivo > 0 && (
            <span className="sport-display inline-flex items-center px-2 py-0.5 rounded-card bg-accent text-accent-ink text-xs tabular-nums">
              {league.en_vivo} EN VIVO
            </span>
          )}
          <span className="text-xs font-mono text-muted tabular-nums">
            {league.total} {league.total === 1 ? 'partido' : 'partidos'}
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen(!isOpen);
            }}
            aria-label={isOpen ? `Contraer ${league.nombre}` : `Expandir ${league.nombre}`}
            aria-expanded={isOpen}
            className="text-ink-2 hover:text-ink p-1 rounded-card"
          >
            {isOpen ? (
              <ChevronUp className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Lista de partidos */}
      {isOpen && (
        <div className="divide-y divide-rule bg-paper">
          {league.partidos.map((match) => (
            <MatchCard
              key={match.id}
              match={match}
              sportId={sportId}
              sportName={sportName}
              dayOffset={dayOffset}
            />
          ))}
        </div>
      )}
    </section>
  );
};
