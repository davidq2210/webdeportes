import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Header } from './components/Header';
import { Controls } from './components/Controls';
import { LeagueSection } from './components/LeagueSection';
import { MatchCard } from './components/MatchCard';
import { fetchScores, fetchSports } from './services/api';
import { DayOffset, League, Match, ScoresResponse, SportInfo, StatusFilter, ViewMode } from './types';
import { Star, AlertCircle, RefreshCw, Percent } from 'lucide-react';

const STORAGE_PINNED_KEY = 'webdeportes_pinned_leagues';

export const getMatchMaxProbability = (match: Match): number => {
  const values: number[] = [];
  const parseVal = (str?: string | null) => {
    if (!str) return;
    const num = parseFloat(str.replace('%', '').trim());
    if (!isNaN(num)) values.push(num);
  };

  if (match.prediction) {
    parseVal(match.prediction.prob_1);
    parseVal(match.prediction.prob_x);
    parseVal(match.prediction.prob_2);
  }
  if (match.forebet) {
    parseVal(match.forebet.prob_1);
    parseVal(match.forebet.prob_x);
    parseVal(match.forebet.prob_2);
  }
  return values.length > 0 ? Math.max(...values) : 0;
};

const DEFAULT_PINNED_LEAGUES = [
  'VENEZUELA: LVBP',
  'VENEZUELA: Liga FUTVE',
  'EE.UU.: MLB',
  'EE.UU.: NBA',
  'EUROPA: Champions League',
  'ESPAÑA: LaLiga EA Sports',
];

export const App: React.FC = () => {
  // Configuración de deportes y estado de selección
  const [sports, setSports] = useState<SportInfo[]>([
    { id: 'futbol', name: 'Fútbol', icon: '⚽', flashscore_id: '1' },
    { id: 'beisbol', name: 'Béisbol', icon: '⚾', flashscore_id: '6' },
    { id: 'basquetbol', name: 'Básquetbol', icon: '🏀', flashscore_id: '3' },
    { id: 'tenis', name: 'Tenis', icon: '🎾', flashscore_id: '2' },
    { id: 'voleibol', name: 'Voleibol', icon: '🏐', flashscore_id: '12' },
  ]);
  const [selectedSport, setSelectedSport] = useState<string>('beisbol');
  const [dayOffset, setDayOffset] = useState<DayOffset>(0);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('todos');
  const [onlyWithPrediction, setOnlyWithPrediction] = useState<boolean>(false);
  const [onlyConsensus, setOnlyConsensus] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<ViewMode>('por_liga');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Datos y sincronización
  const [data, setData] = useState<ScoresResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isFetching, setIsFetching] = useState<boolean>(false);
  const [backendConnected, setBackendConnected] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Contador regresivo para auto-refresh (45 segundos)
  const [autoRefreshTimer, setAutoRefreshTimer] = useState<number>(45);

  // Ligas fijadas (Persistencia en localStorage)
  const [pinnedLeagues, setPinnedLeagues] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PINNED_KEY);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.warn('Error al leer pinned_leagues de localStorage', e);
    }
    // Pre-configuración por defecto inteligente
    return DEFAULT_PINNED_LEAGUES;
  });

  const togglePinLeague = (leagueName: string) => {
    setPinnedLeagues((prev) => {
      let updated: string[];
      if (prev.includes(leagueName)) {
        updated = prev.filter((name) => name !== leagueName);
      } else {
        updated = [...prev, leagueName];
      }
      try {
        localStorage.setItem(STORAGE_PINNED_KEY, JSON.stringify(updated));
      } catch (e) {
        console.warn('Error al guardar en localStorage', e);
      }
      return updated;
    });
  };

  // Cargar lista de deportes al montar
  useEffect(() => {
    fetchSports()
      .then((res) => {
        if (res && res.length > 0) setSports(res);
      })
      .catch((err) => console.warn('Usando deportes fallback:', err));
  }, []);

  // Función principal para cargar marcadores
  const loadScores = async (isManual = false) => {
    if (isManual) setIsFetching(true);
    setErrorMsg(null);

    try {
      const response = await fetchScores(selectedSport, dayOffset);
      setData(response);
      setBackendConnected(true);
    } catch (err: any) {
      console.error('Error fetching scores:', err);
      setBackendConnected(false);
      setErrorMsg(err.message || 'Error de conexión con el backend');
    } finally {
      setIsLoading(false);
      setIsFetching(false);
      setAutoRefreshTimer(45);
    }
  };

  // Cargar cada vez que cambia el deporte o el día
  useEffect(() => {
    setIsLoading(true);
    loadScores();
  }, [selectedSport, dayOffset]);

  // Intervalo de Auto-Refresh (45 segundos)
  useEffect(() => {
    const timer = setInterval(() => {
      setAutoRefreshTimer((prev) => {
        if (prev <= 1) {
          loadScores();
          return 45;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [selectedSport, dayOffset]);

  // Filtrado de partidos y ligas según estado y búsqueda
  const { pinnedLeagueList, otherLeagueList, totalFilteredMatches } = useMemo(() => {
    if (!data || !data.ligas) {
      return { pinnedLeagueList: [], otherLeagueList: [], totalFilteredMatches: 0 };
    }

    const query = searchQuery.trim().toLowerCase();

    const filterMatch = (m: Match): boolean => {
      // 1. Filtro de predicción (Vitisport o Forebet)
      if (onlyWithPrediction && !(m.prediction || m.forebet)) return false;

      // 2. Filtro de consenso (ambos coinciden en el ganador)
      if (onlyConsensus && !m.consensus) return false;

      // 3. Filtro de estado
      if (statusFilter === 'en_vivo' && !m.en_vivo) return false;
      if (statusFilter === 'finalizados' && m.estado_codigo !== '3') return false;
      if (statusFilter === 'proximos' && m.estado_codigo !== '1') return false;

      // 4. Filtro de búsqueda por texto
      if (query) {
        const matchText = `${m.local} ${m.visitante} ${m.liga} ${m.pais}`.toLowerCase();
        if (!matchText.includes(query)) return false;
      }

      return true;
    };

    const processLeague = (league: League): League | null => {
      const filteredMatches = league.partidos.filter(filterMatch);
      if (filteredMatches.length === 0) return null;

      return {
        ...league,
        partidos: filteredMatches,
        total: filteredMatches.length,
        en_vivo: filteredMatches.filter((m) => m.en_vivo).length,
      };
    };

    const pinned: League[] = [];
    const others: League[] = [];
    let matchCount = 0;

    data.ligas.forEach((rawLeague) => {
      const processed = processLeague(rawLeague);
      if (!processed) return;

      matchCount += processed.partidos.length;

      // Verificar si está fijada
      const isPinned = pinnedLeagues.some(
        (p) =>
          p.toLowerCase() === processed.nombre.toLowerCase() ||
          processed.nombre.toLowerCase().includes(p.toLowerCase())
      );

      if (isPinned) {
        pinned.push(processed);
      } else {
        others.push(processed);
      }
    });

    return {
      pinnedLeagueList: pinned,
      otherLeagueList: others,
      totalFilteredMatches: matchCount,
    };
  }, [data, searchQuery, statusFilter, onlyWithPrediction, onlyConsensus, pinnedLeagues]);

  const totalConPronostico = useMemo(
    () => data?.partidos?.filter((p) => Boolean(p.prediction || p.forebet)).length || 0,
    [data]
  );

  const totalConsenso = useMemo(
    () => data?.partidos?.filter((p) => Boolean(p.consensus)).length || 0,
    [data]
  );

  // Ranking plano de partidos ordenados por mayor porcentaje de probabilidad (descendente)
  const probabilityRankedMatches = useMemo(() => {
    if (!data || !data.partidos) return [];

    const query = searchQuery.trim().toLowerCase();

    return data.partidos
      .filter((m) => {
        // Solo partidos con pronósticos disponibles
        if (!m.prediction && !m.forebet) return false;

        // Filtro de consenso si está activo
        if (onlyConsensus && !m.consensus) return false;

        // Filtro de estado
        if (statusFilter === 'en_vivo' && !m.en_vivo) return false;
        if (statusFilter === 'finalizados' && m.estado_codigo !== '3' && m.estado_codigo !== '10' && m.estado !== 'Finalizado') return false;
        if (statusFilter === 'proximos' && m.estado_codigo !== '1') return false;

        // Filtro de búsqueda
        if (query) {
          const matchText = `${m.local} ${m.visitante} ${m.liga} ${m.pais}`.toLowerCase();
          if (!matchText.includes(query)) return false;
        }

        return true;
      })
      .map((m) => ({
        match: m,
        maxProb: getMatchMaxProbability(m),
      }))
      .filter((item) => item.maxProb > 0)
      .sort((a, b) => b.maxProb - a.maxProb);
  }, [data, searchQuery, statusFilter, onlyConsensus]);

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 flex flex-col font-sans">
      {/* Header Fijo */}
      <Header
        backendConnected={backendConnected}
        isFetching={isFetching}
        lastUpdated={data?.updated_at_legible || null}
        cacheExpiresIn={data?.cache_expires_in || 0}
        autoRefreshSeconds={autoRefreshTimer}
        totalPartidos={data?.total_partidos || 0}
        totalEnVivo={data?.total_en_vivo || 0}
        onRefresh={() => loadScores(true)}
      />

      {/* Barra de Controles y Filtros */}
      <Controls
        sports={sports}
        selectedSport={selectedSport}
        onSelectSport={(id) => setSelectedSport(id)}
        dayOffset={dayOffset}
        onChangeDay={(day) => setDayOffset(day)}
        viewMode={viewMode}
        onChangeViewMode={(mode) => setViewMode(mode)}
        statusFilter={statusFilter}
        onChangeFilter={(filter) => setStatusFilter(filter)}
        onlyWithPrediction={onlyWithPrediction}
        onTogglePrediction={() => setOnlyWithPrediction((prev) => !prev)}
        onlyConsensus={onlyConsensus}
        onToggleConsensus={() => setOnlyConsensus((prev) => !prev)}
        totalConPronostico={totalConPronostico}
        totalConsenso={totalConsenso}
        searchQuery={searchQuery}
        onChangeSearch={(q) => setSearchQuery(q)}
        totalPartidos={data?.total_partidos || 0}
        totalEnVivo={data?.total_en_vivo || 0}
        totalFinalizados={data?.total_finalizados || 0}
        totalProximos={data?.total_proximos || 0}
      />

      {/* Contenido Principal */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex-1 w-full">
        {/* Banner de Error si se desconecta el backend */}
        {errorMsg && (
          <div className="mb-4 p-3 rounded-lg bg-rose-950/40 border border-rose-800/80 text-rose-300 text-xs font-mono flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <button
              onClick={() => loadScores(true)}
              className="px-2 py-1 rounded bg-rose-900/60 hover:bg-rose-800 text-rose-200 text-xs font-semibold"
            >
              Reintentar
            </button>
          </div>
        )}

        {/* Estado de Carga Inicial */}
        {isLoading ? (
          <div className="py-20 flex flex-col items-center justify-center text-center">
            <RefreshCw className="w-8 h-8 text-emerald-400 animate-spin mb-3" />
            <p className="text-sm font-mono text-slate-400 tracking-wider">
              CONSULTANDO FEEDS EN VIVO DE FLASHSCORE...
            </p>
          </div>
        ) : viewMode === 'por_probabilidad' ? (
          <div>
            <div className="flex items-center justify-between mb-3 pb-1 border-b border-amber-500/30">
              <div className="flex items-center gap-2">
                <Percent className="w-4 h-4 text-amber-400" />
                <h3 className="text-xs font-mono font-bold tracking-wider uppercase text-amber-400">
                  Ranking por Probabilidad (% Mayor a Menor) ({probabilityRankedMatches.length})
                </h3>
              </div>
              <span className="text-[11px] font-mono text-slate-400">
                Lista plana sin importar hora ni liga • Orden descendente
              </span>
            </div>

            {probabilityRankedMatches.length > 0 ? (
              <div className="bg-[#0b101c] border border-slate-800 rounded-lg overflow-hidden shadow-md divide-y divide-slate-800/40">
                {probabilityRankedMatches.map(({ match, maxProb }) => (
                  <MatchCard
                    key={match.id}
                    match={match}
                    showLeagueBadge={true}
                    maxProbability={maxProb}
                  />
                ))}
              </div>
            ) : (
              <div className="py-16 text-center border border-dashed border-slate-800 rounded-xl bg-slate-950/40">
                <p className="text-base font-semibold text-slate-300 mb-1">
                  No se encontraron pronósticos de probabilidad
                </p>
                <p className="text-xs font-mono text-slate-400 max-w-md mx-auto">
                  {searchQuery
                    ? `No hay pronósticos coincidentes con "${searchQuery}".`
                    : 'No hay partidos con porcentajes de probabilidad estimados para la selección actual.'}
                </p>
                {(searchQuery || statusFilter !== 'todos' || onlyConsensus) && (
                  <button
                    onClick={() => {
                      setSearchQuery('');
                      setStatusFilter('todos');
                      setOnlyConsensus(false);
                    }}
                    className="mt-4 px-3 py-1.5 rounded-md text-xs font-mono bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
                  >
                    Restablecer Filtros
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          <>
            {/* SECCIÓN 1: LIGAS FIJADAS (FAVORITAS) */}
            {pinnedLeagueList.length > 0 && (
              <div className="mb-6">
                <div className="flex items-center gap-2 mb-2.5 pb-1 border-b border-amber-500/20">
                  <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                  <h3 className="text-xs font-mono font-bold tracking-wider uppercase text-amber-400">
                    Ligas Fijadas ({pinnedLeagueList.length})
                  </h3>
                </div>
                <div className="space-y-3">
                  {pinnedLeagueList.map((league) => (
                    <LeagueSection
                      key={league.nombre}
                      league={league}
                      isPinned={true}
                      onTogglePin={togglePinLeague}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* SECCIÓN 2: OTRAS LIGAS */}
            {otherLeagueList.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-2.5 pb-1 border-b border-slate-800/80">
                  <h3 className="text-xs font-mono font-bold tracking-wider uppercase text-slate-400">
                    {pinnedLeagueList.length > 0 ? 'Otras Competiciones' : 'Competiciones'} ({otherLeagueList.length})
                  </h3>
                  <span className="text-[11px] font-mono text-slate-400">
                    {totalFilteredMatches} partidos mostrados
                  </span>
                </div>
                <div className="space-y-3">
                  {otherLeagueList.map((league) => (
                    <LeagueSection
                      key={league.nombre}
                      league={league}
                      isPinned={false}
                      onTogglePin={togglePinLeague}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* ESTADO VACÍO (Si ningún partido coincide con los filtros) */}
            {pinnedLeagueList.length === 0 && otherLeagueList.length === 0 && (
              <div className="py-16 text-center border border-dashed border-slate-800 rounded-xl bg-slate-950/40">
                <p className="text-base font-semibold text-slate-300 mb-1">
                  No se encontraron partidos
                </p>
                <p className="text-xs font-mono text-slate-400 max-w-md mx-auto">
                  {searchQuery
                    ? `No hay coincidencias para "${searchQuery}" con el filtro actual.`
                    : statusFilter === 'en_vivo'
                    ? 'No hay encuentros en vivo para este deporte en este momento.'
                    : 'No hay partidos programados para el día seleccionado.'}
                </p>
                {(searchQuery || statusFilter !== 'todos' || onlyWithPrediction) && (
                  <button
                    onClick={() => {
                      setSearchQuery('');
                      setStatusFilter('todos');
                      setOnlyWithPrediction(false);
                    }}
                    className="mt-4 px-3 py-1.5 rounded-md text-xs font-mono bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
                  >
                    Restablecer Filtros
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </main>

      {/* Footer Minimalista */}
      <footer className="border-t border-slate-800/60 py-3 text-center text-[11px] font-mono text-slate-400 bg-[#070b13]">
        <div className="max-w-7xl mx-auto px-4 flex flex-wrap items-center justify-between gap-2">
          <span>WebDeportes Personal Dashboard • Sin anuncios • Sin tracking</span>
          <span>Feed: Flashscore.com.ve • TTL Caché: 45s</span>
        </div>
      </footer>
    </div>
  );
};
export default App;
