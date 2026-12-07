import React from 'react';
import { Match } from '../types';

interface MatchCardProps {
  match: Match;
  showLeagueBadge?: boolean;
  maxProbability?: number;
}

export const MatchCard: React.FC<MatchCardProps> = ({ match, showLeagueBadge, maxProbability }) => {
  const isLive = match.en_vivo;
  const isFinished = match.estado_codigo === '3' || match.estado_codigo === '10' || match.estado === 'Finalizado';
  const isUpcoming = match.estado_codigo === '1';

  // Comprobar si hay marcador real disponible
  const hasScores =
    Boolean(match.marcador_local && match.marcador_visitante) &&
    match.marcador_local !== '-' &&
    match.marcador_visitante !== '-' &&
    match.marcador_local.trim() !== '' &&
    match.marcador_visitante.trim() !== '';

  // Mostrar marcador numérico si está en vivo, finalizado o tiene marcador válido
  const showScore = (isLive || isFinished || hasScores) && hasScores;

  // Determinar ganador si el partido finalizó
  const localScoreNum = parseInt(match.marcador_local, 10);
  const visScoreNum = parseInt(match.marcador_visitante, 10);
  const hasValidNumericScore = !isNaN(localScoreNum) && !isNaN(visScoreNum);

  const localWins = isFinished && hasValidNumericScore && localScoreNum > visScoreNum;
  const visWins = isFinished && hasValidNumericScore && visScoreNum > localScoreNum;

  return (
    <div
      className={`px-3 py-2.5 transition-colors duration-micro ease-out flex flex-wrap md:flex-nowrap items-center gap-3 ${
        isLive ? 'bg-paper-2 border-l-2 border-l-ink' : 'hover:bg-paper-2'
      }`}
    >
      {/* Columna Estado / Hora */}
      <div className="w-20 shrink-0 text-center flex flex-col items-center justify-center">
        {isLive ? (
          <div className="flex flex-col items-center gap-0.5">
            <span className="sport-display inline-flex items-center px-2 py-0.5 rounded-card text-xs bg-accent text-accent-ink">
              EN VIVO
            </span>
            <span className="text-[11px] font-mono font-medium text-ink tabular-nums">
              {match.etapa || 'Juego'}
            </span>
          </div>
        ) : isFinished ? (
          <div className="flex flex-col items-center gap-0.5">
            <span className="sport-display text-xs px-2 py-0.5 rounded-card bg-paper-3 text-ink-2">
              FIN
            </span>
            {match.etapa && match.etapa !== 'Final' && (
              <span className="text-[11px] font-body text-muted">{match.etapa}</span>
            )}
          </div>
        ) : isUpcoming ? (
          <div className="flex flex-col items-center">
            <span className="text-xs font-mono font-medium text-ink tabular-nums">
              {match.hora || '--:--'}
            </span>
            <span className="text-[11px] font-body text-muted">Hora VET</span>
          </div>
        ) : (
          <span className="text-[11px] font-body font-medium text-ink-2 px-1.5 py-0.5 rounded-card bg-paper-2 border border-rule">
            {match.estado}
          </span>
        )}
      </div>

      {/* Columna Equipos y Marcadores */}
      <div className="flex-1 min-w-[200px] flex flex-col justify-center">
        {showLeagueBadge && (
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            {maxProbability !== undefined && maxProbability > 0 && (
              <span className="sport-display inline-flex items-center px-2 py-0.5 rounded-card text-xs bg-accent text-accent-ink tabular-nums">
                {Math.round(maxProbability)}% MAX
              </span>
            )}
            <span
              className="text-xs text-muted font-body font-medium truncate max-w-xs sm:max-w-md"
              title={match.liga}
            >
              {match.liga}
            </span>
          </div>
        )}

        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2.5">
          {/* Equipo Local */}
          <div className="flex items-center justify-end gap-2 text-right min-w-0">
            <span
              className={`text-sm font-body truncate ${
                localWins
                  ? 'font-medium text-ink'
                  : visWins
                  ? 'text-muted font-normal'
                  : isLive
                  ? 'font-medium text-ink'
                  : 'text-ink-2 font-normal'
              }`}
              title={match.local}
            >
              {match.local}
            </span>
            {match.logo_local ? (
              <img
                src={match.logo_local}
                alt=""
                width={20}
                height={20}
                className="w-5 h-5 object-contain shrink-0 rounded-card"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
            ) : (
              <div className="w-1.5 h-1.5 rounded-full bg-rule shrink-0" />
            )}
          </div>

          {/* Marcador Central Tabular */}
          <div
            className={`px-2.5 py-1 rounded-card min-w-[74px] text-center tabular-nums ${
              isLive
                ? 'bg-accent text-accent-ink border border-ink'
                : 'bg-paper-2 border border-rule text-ink'
            }`}
          >
            {showScore ? (
              <div className="sport-display flex items-center justify-center gap-1.5 text-xl leading-none tabular-nums">
                <span
                  className={
                    localWins
                      ? 'text-ink'
                      : visWins
                      ? 'text-muted'
                      : isLive
                      ? 'text-accent-ink'
                      : 'text-ink'
                  }
                >
                  {match.marcador_local}
                </span>
                <span className={isLive ? 'text-accent-ink' : 'text-muted'}>-</span>
                <span
                  className={
                    visWins
                      ? 'text-ink'
                      : localWins
                      ? 'text-muted'
                      : isLive
                      ? 'text-accent-ink'
                      : 'text-ink'
                  }
                >
                  {match.marcador_visitante}
                </span>
              </div>
            ) : (
              <span className="text-xs font-body text-muted">vs</span>
            )}
          </div>

          {/* Equipo Visitante */}
          <div className="flex items-center justify-start gap-2 text-left min-w-0">
            {match.logo_visitante ? (
              <img
                src={match.logo_visitante}
                alt=""
                width={20}
                height={20}
                className="w-5 h-5 object-contain shrink-0 rounded-card"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
            ) : (
              <div className="w-1.5 h-1.5 rounded-full bg-rule shrink-0" />
            )}
            <span
              className={`text-sm font-body truncate ${
                visWins
                  ? 'font-medium text-ink'
                  : localWins
                  ? 'text-muted font-normal'
                  : isLive
                  ? 'font-medium text-ink'
                  : 'text-ink-2 font-normal'
              }`}
              title={match.visitante}
            >
              {match.visitante}
            </span>
          </div>
        </div>
      </div>

      {/* Columna Pronósticos (Vitisport / Forebet / Consenso) */}
      {(match.prediction || match.forebet) && (
        <div className="shrink-0 flex items-center gap-2">
          {match.consensus && (
            <span
              className="sport-display shrink-0 text-xs px-2 py-1 rounded-card bg-accent text-accent-ink border border-ink"
              title="Consenso: Ambos modelos coinciden en el ganador principal"
            >
              CONSENSO
            </span>
          )}

          <div
            className={`flex flex-col divide-y divide-rule text-[11px] px-2 py-0.5 tabular-nums border-t-2 border-b ${
              match.consensus
                ? 'bg-paper-2 border-t-ink border-b-ink'
                : 'border-t-rule-2 border-b-rule'
            }`}
          >
            {/* Fila Vitisport */}
            {match.prediction && (
              <div className="flex items-center justify-between gap-2 py-0.5 leading-none">
                <div className="flex items-center gap-1.5">
                  <span className="sport-display text-[11px] px-1.5 py-0.5 rounded-card bg-ink text-paper">
                    VITI
                  </span>
                  {match.prediction.index && (
                    <span
                      className={`font-mono text-[11px] font-medium px-1 py-0.5 rounded-card ${
                        match.prediction.index.startsWith('+')
                          ? 'text-success'
                          : match.prediction.index.startsWith('-')
                          ? 'text-error'
                          : 'text-ink-2'
                      }`}
                      title={`Índice Vitisport: ${match.prediction.index}`}
                    >
                      {match.prediction.index}
                    </span>
                  )}
                </div>

                {/* Porcentajes 1 | X | 2 */}
                <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-body text-muted">
                  <span>
                    1: <strong className="font-mono font-medium text-ink tabular-nums">{match.prediction.prob_1}</strong>
                  </span>
                  {match.prediction.prob_x && (
                    <>
                      <span className="text-rule">|</span>
                      <span>
                        X: <strong className="font-mono font-medium text-ink tabular-nums">{match.prediction.prob_x}</strong>
                      </span>
                    </>
                  )}
                  <span className="text-rule">|</span>
                  <span>
                    2: <strong className="font-mono font-medium text-ink tabular-nums">{match.prediction.prob_2}</strong>
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  {match.prediction.marcador_probable && (
                    <span
                      className="px-1.5 py-0.5 rounded-card bg-paper border border-rule text-ink-2 font-mono text-[11px] tabular-nums"
                      title="Marcador estimado Vitisport"
                    >
                      {match.prediction.marcador_probable}
                    </span>
                  )}
                  {match.prediction.tip && (
                    <span
                      className="sport-display px-1.5 py-0.5 rounded-card bg-ink text-paper text-xs"
                      title="Tip Vitisport"
                    >
                      {match.prediction.tip}
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Fila Forebet */}
            {match.forebet && (
              <div className="flex items-center justify-between gap-2 py-0.5 leading-none">
                <div className="flex items-center gap-1.5">
                  <span className="sport-display text-[11px] px-1.5 py-0.5 rounded-card bg-paper-3 text-ink border border-rule-2">
                    FORE
                  </span>
                  {match.forebet.avg_goles && (
                    <span
                      className="text-[11px] font-mono text-muted hidden sm:inline tabular-nums"
                      title={`Promedio estimado Forebet: ${match.forebet.avg_goles}`}
                    >
                      {match.forebet.avg_goles}
                      {parseFloat(match.forebet.avg_goles) <= 10 ? 'g' : ''}
                    </span>
                  )}
                </div>

                {/* Porcentajes 1 | X | 2 */}
                <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-body text-muted">
                  <span>
                    1: <strong className="font-mono font-medium text-ink tabular-nums">{match.forebet.prob_1}</strong>
                  </span>
                  {match.forebet.prob_x && (
                    <>
                      <span className="text-rule">|</span>
                      <span>
                        X: <strong className="font-mono font-medium text-ink tabular-nums">{match.forebet.prob_x}</strong>
                      </span>
                    </>
                  )}
                  <span className="text-rule">|</span>
                  <span>
                    2: <strong className="font-mono font-medium text-ink tabular-nums">{match.forebet.prob_2}</strong>
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  {match.forebet.marcador_probable && (
                    <span
                      className="px-1.5 py-0.5 rounded-card bg-paper border border-rule text-ink-2 font-mono text-[11px] tabular-nums"
                      title="Marcador estimado Forebet"
                    >
                      {match.forebet.marcador_probable}
                    </span>
                  )}
                  {match.forebet.tip && (
                    <span
                      className="sport-display px-1.5 py-0.5 rounded-card bg-paper-3 text-ink border border-rule-2 text-xs"
                      title="Tip Forebet"
                    >
                      {match.forebet.tip}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Columna Parciales / Sets / Cuartos (opcional) */}
      {match.parciales && match.parciales.length > 0 && (
        <div className="hidden lg:flex items-center gap-1 font-mono text-[11px] text-ink-2 shrink-0 tabular-nums">
          {match.parciales.map((p, idx) => (
            <span
              key={idx}
              className="px-1.5 py-0.5 rounded-card bg-paper-2 border border-rule"
            >
              {p}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
