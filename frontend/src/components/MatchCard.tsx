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
      className={`group px-3 py-2 border-b border-slate-800/40 last:border-b-0 hover:bg-slate-900/40 transition-colors flex items-center gap-3 ${
        isLive ? 'bg-emerald-950/10' : ''
      }`}
    >
      {/* Columna Estado / Hora */}
      <div className="w-20 shrink-0 font-mono text-center flex flex-col items-center justify-center">
        {isLive ? (
          <div className="flex flex-col items-center">
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              VIVO
            </span>
            <span className="text-[10px] text-emerald-400 font-semibold mt-0.5">
              {match.etapa || 'Juego'}
            </span>
          </div>
        ) : isFinished ? (
          <div className="flex flex-col items-center">
            <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-slate-800/80 text-slate-400 border border-slate-700/50">
              FIN
            </span>
            {match.etapa && match.etapa !== 'Final' && (
              <span className="text-[9px] text-slate-500 mt-0.5">{match.etapa}</span>
            )}
          </div>
        ) : isUpcoming ? (
          <div className="flex flex-col items-center">
            <span className="text-xs font-semibold text-slate-300 tabular-nums">
              {match.hora || '--:--'}
            </span>
            <span className="text-[9px] text-slate-500">Hora VET</span>
          </div>
        ) : (
          <span className="text-[10px] font-medium text-amber-400/90 px-1 py-0.5 rounded bg-amber-950/30 border border-amber-800/40">
            {match.estado}
          </span>
        )}
      </div>

      {/* Columna Equipos y Marcadores */}
      <div className="flex-1 min-w-0 flex flex-col justify-center">
        {showLeagueBadge && (
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            {maxProbability !== undefined && maxProbability > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black font-mono tracking-wider bg-gradient-to-r from-amber-500/25 via-yellow-500/20 to-amber-500/15 text-amber-300 border border-amber-400/80 shadow-sm shadow-amber-500/10">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                {Math.round(maxProbability)}% MAX
              </span>
            )}
            <span
              className="text-[10px] text-slate-400 font-mono font-medium truncate max-w-xs sm:max-w-md"
              title={match.liga}
            >
              {match.liga}
            </span>
          </div>
        )}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        {/* Equipo Local */}
        <div className="flex items-center justify-end gap-2 text-right min-w-0">
          <span
            className={`text-xs sm:text-sm truncate ${
              localWins
                ? 'font-bold text-slate-100'
                : visWins
                ? 'text-slate-400 font-normal'
                : isLive
                ? 'font-semibold text-slate-100'
                : 'text-slate-300 font-medium'
            }`}
            title={match.local}
          >
            {match.local}
          </span>
          {match.logo_local ? (
            <img
              src={match.logo_local}
              alt=""
              className="w-4 h-4 sm:w-5 sm:h-5 object-contain shrink-0 rounded-sm bg-slate-800/50 p-0.5"
              onError={(e) => {
                // Si falla la carga del logo, ocultarlo limpiamente
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
          ) : (
            <div className="w-1.5 h-1.5 rounded-full bg-slate-700 shrink-0" />
          )}
        </div>

        {/* Marcador Central Tabular */}
        <div className="px-2.5 py-1 rounded bg-slate-900/90 border border-slate-800 min-w-[70px] text-center font-mono tabular-nums shadow-inner">
          {showScore ? (
            <div className="flex items-center justify-center gap-1.5 text-xs sm:text-sm font-bold tracking-wider">
              <span
                className={`${
                  localWins
                    ? 'text-slate-50 font-black'
                    : visWins
                    ? 'text-slate-500 font-normal'
                    : isLive
                    ? 'text-emerald-400 font-black'
                    : 'text-slate-200'
                }`}
              >
                {match.marcador_local}
              </span>
              <span className="text-slate-600 font-normal">-</span>
              <span
                className={`${
                  visWins
                    ? 'text-slate-50 font-black'
                    : localWins
                    ? 'text-slate-500 font-normal'
                    : isLive
                    ? 'text-emerald-400 font-black'
                    : 'text-slate-200'
                }`}
              >
                {match.marcador_visitante}
              </span>
            </div>
          ) : (
            <span className="text-xs text-slate-500 font-mono">vs</span>
          )}
        </div>

        {/* Equipo Visitante */}
        <div className="flex items-center justify-start gap-2 text-left min-w-0">
          {match.logo_visitante ? (
            <img
              src={match.logo_visitante}
              alt=""
              className="w-4 h-4 sm:w-5 sm:h-5 object-contain shrink-0 rounded-sm bg-slate-800/50 p-0.5"
              onError={(e) => {
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
          ) : (
            <div className="w-1.5 h-1.5 rounded-full bg-slate-700 shrink-0" />
          )}
          <span
            className={`text-xs sm:text-sm truncate ${
              visWins
                ? 'font-bold text-slate-100'
                : localWins
                ? 'text-slate-400 font-normal'
                : isLive
                ? 'font-semibold text-slate-100'
                : 'text-slate-300 font-medium'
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
        <div className="shrink-0 flex items-center gap-1.5 sm:gap-2">
          {match.consensus && (
            <span
              className="shrink-0 text-[8px] sm:text-[9px] font-black tracking-widest px-2 py-1 rounded-md bg-gradient-to-r from-amber-500/30 via-yellow-500/25 to-amber-500/20 text-amber-300 border border-amber-400/90 shadow-md shadow-amber-500/20 flex items-center gap-1.5 uppercase font-mono"
              title="Consenso: Ambos modelos coinciden en el ganador principal"
            >
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shadow-sm shadow-amber-300" />
              CONSENSO
            </span>
          )}

          <div
            className={`flex flex-col gap-1 font-mono text-[10px] px-2 py-1 rounded shadow-sm tabular-nums transition-colors ${
              match.consensus
                ? 'bg-amber-950/25 border border-amber-500/50 ring-1 ring-amber-500/20'
                : 'bg-[#070b12] border border-slate-800/80'
            }`}
          >
            {/* Fila Vitisport */}
            {match.prediction && (
              <div className="flex items-center justify-between gap-1.5 leading-none">
                <div className="flex items-center gap-1">
                  <span className="text-[8px] sm:text-[9px] font-bold px-1 py-0.5 rounded bg-emerald-950/80 text-emerald-300 border border-emerald-500/30">
                    VITI
                  </span>
                  {match.prediction.index && (
                    <span
                      className={`text-[9px] font-bold px-1 py-0.5 rounded ${
                        match.prediction.index.startsWith('+')
                          ? 'text-emerald-400 bg-emerald-950/60'
                          : match.prediction.index.startsWith('-')
                          ? 'text-rose-400 bg-rose-950/60'
                          : 'text-amber-400 bg-amber-950/60'
                      }`}
                      title={`Índice Vitisport: ${match.prediction.index}`}
                    >
                      {match.prediction.index}
                    </span>
                  )}
                </div>

                {/* Porcentajes 1 | X | 2 */}
                <div className="hidden sm:flex items-center gap-1 text-[9px] text-slate-400">
                  <span>1:<strong className="text-slate-200">{match.prediction.prob_1}</strong></span>
                  {match.prediction.prob_x && (
                    <>
                      <span className="text-slate-700">|</span>
                      <span>X:<strong className="text-slate-200">{match.prediction.prob_x}</strong></span>
                    </>
                  )}
                  <span className="text-slate-700">|</span>
                  <span>2:<strong className="text-slate-200">{match.prediction.prob_2}</strong></span>
                </div>

                <div className="flex items-center gap-1">
                  {match.prediction.marcador_probable && (
                    <span
                      className="px-1 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300 font-semibold text-[9px]"
                      title="Marcador estimado Vitisport"
                    >
                      {match.prediction.marcador_probable}
                    </span>
                  )}
                  {match.prediction.tip && (
                    <span
                      className="px-1 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-bold text-[9px]"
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
              <div className="flex items-center justify-between gap-1.5 leading-none">
                <div className="flex items-center gap-1">
                  <span className="text-[8px] sm:text-[9px] font-bold px-1 py-0.5 rounded bg-indigo-950/80 text-indigo-300 border border-indigo-500/30">
                    FORE
                  </span>
                  {match.forebet.avg_goles && (
                    <span
                      className="text-[9px] text-slate-400 px-1 py-0.5 rounded bg-slate-900/80 border border-slate-800/60 hidden sm:inline"
                      title={`Promedio estimado Forebet: ${match.forebet.avg_goles}`}
                    >
                      {match.forebet.avg_goles}
                      {parseFloat(match.forebet.avg_goles) <= 10 ? 'g' : ''}
                    </span>
                  )}
                </div>

                {/* Porcentajes 1 | X | 2 */}
                <div className="hidden sm:flex items-center gap-1 text-[9px] text-slate-400">
                  <span>1:<strong className="text-slate-200">{match.forebet.prob_1}</strong></span>
                  {match.forebet.prob_x && (
                    <>
                      <span className="text-slate-700">|</span>
                      <span>X:<strong className="text-slate-200">{match.forebet.prob_x}</strong></span>
                    </>
                  )}
                  <span className="text-slate-700">|</span>
                  <span>2:<strong className="text-slate-200">{match.forebet.prob_2}</strong></span>
                </div>

                <div className="flex items-center gap-1">
                  {match.forebet.marcador_probable && (
                    <span
                      className="px-1 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300 font-semibold text-[9px]"
                      title="Marcador estimado Forebet"
                    >
                      {match.forebet.marcador_probable}
                    </span>
                  )}
                  {match.forebet.tip && (
                    <span
                      className="px-1 py-0.5 rounded bg-indigo-500/20 border border-indigo-500/40 text-indigo-300 font-bold text-[9px]"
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
        <div className="hidden lg:flex items-center gap-1 font-mono text-[10px] text-slate-400 shrink-0">
          {match.parciales.map((p, idx) => (
            <span
              key={idx}
              className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800/80 text-slate-400"
            >
              {p}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
