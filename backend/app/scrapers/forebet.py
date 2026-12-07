import asyncio
from datetime import datetime, timedelta
from difflib import SequenceMatcher
import logging
import re
import time
from typing import Any, Optional
import unicodedata
from zoneinfo import ZoneInfo
from bs4 import BeautifulSoup
import curl_cffi.requests

from app.scrapers.vitisport import normalizar_nombre, similitud_nombre

logger = logging.getLogger(__name__)

CARACAS_TZ = ZoneInfo("America/Caracas")

CACHE_TTL = 1800.0  # 30 minutos

FOREBET_SPORT_MAP = {
    "futbol": "futbol",
    "soccer": "futbol",
    "football": "futbol",
    "basquetbol": "basquetbol",
    "basketball": "basquetbol",
    "baloncesto": "basquetbol",
    "voleibol": "voleibol",
    "volleyball": "voleibol",
}

FOREBET_URLS: dict[str, dict[int, str]] = {
    "futbol": {
        0: "https://www.forebet.com/es/predicciones-para-hoy",
        1: "https://www.forebet.com/es/predicciones-para-manana",
        -1: "https://www.forebet.com/es/predicciones-para-ayer",
    },
    "basquetbol": {
        0: "https://www.forebet.com/es/basketball/predictions-today",
        1: "https://www.forebet.com/es/basketball/predictions-tomorrow",
        -1: "https://www.forebet.com/es/basketball/predictions-yesterday",
    },
    "voleibol": {
        0: "https://www.forebet.com/es/volleyball/predictions-today",
        1: "https://www.forebet.com/es/volleyball/predictions-tomorrow",
        -1: "https://www.forebet.com/es/volleyball/predictions-yesterday",
    },
}

FOREBET_TOP_LEAGUES = [
    "https://www.forebet.com/es/predicciones-espana/la-liga",
    "https://www.forebet.com/es/predicciones-espana/segunda-division",
    "https://www.forebet.com/es/predicciones-inglaterra/premier-league",
    "https://www.forebet.com/es/predicciones-italia/serie-a",
    "https://www.forebet.com/es/predicciones-alemania/bundesliga",
    "https://www.forebet.com/es/predicciones-francia/ligue-1",
    "https://www.forebet.com/es/predictions-europe/uefa-champions-league",
    "https://www.forebet.com/es/predictions-europe/uefa-europa-league",
    "https://www.forebet.com/es/predictions-europe/uefa-europa-conference-league",
    "https://www.forebet.com/es/predicciones-paises-bajos/eredivision",
    "https://www.forebet.com/es/predicciones-portugal/liga-portugal",
    "https://www.forebet.com/es/predicciones-argentina/liga-profesional",
    "https://www.forebet.com/es/predicciones-brasil/serie-a",
]

# Caché en memoria para las predicciones de Forebet separada por (sport, day_offset)
_forebet_cache: dict[tuple[str, int], dict[str, Any]] = {}
_forebet_lock = asyncio.Lock()


def _fetch_forebet_html(url: str) -> str:
    """Ejecuta la petición sincrónica con curl_cffi impersonando Chrome para evadir Cloudflare."""
    try:
        resp = curl_cffi.requests.get(
            url,
            impersonate="chrome",
            timeout=25,
            headers={
                "Accept-Language": "es-ES,es;q=0.9,en;q=0.8",
            },
        )
        if resp.status_code != 200:
            logger.warning(f"Forebet respondió status {resp.status_code} para {url}")
            return ""
        return resp.text
    except Exception as e:
        logger.error(f"Excepción en curl_cffi al consultar {url}: {e}")
        return ""


def _parsear_html_forebet(html: str) -> list[dict[str, Any]]:
    """Parsea el HTML de Forebet extrayendo las filas .rcnt con sus probabilidades y tips."""
    if not html:
        return []

    soup = BeautifulSoup(html, "html.parser")
    rows = soup.select("div.rcnt")
    predicciones: list[dict[str, Any]] = []

    for row in rows:
        home_el = row.select_one(".homeTeam")
        away_el = row.select_one(".awayTeam")
        if not home_el or not away_el:
            continue

        home = home_el.get_text(strip=True)
        away = away_el.get_text(strip=True)
        if not home or not away:
            continue

        fprc_spans = row.select(".fprc span")
        probs = [s.get_text(strip=True) for s in fprc_spans if s.get_text(strip=True)]
        if len(probs) < 2:
            continue

        if len(probs) >= 3:
            prob_1 = f"{probs[0]}%" if not probs[0].endswith("%") else probs[0]
            prob_x = f"{probs[1]}%" if not probs[1].endswith("%") else probs[1]
            prob_2 = f"{probs[2]}%" if not probs[2].endswith("%") else probs[2]
        else:
            prob_1 = f"{probs[0]}%" if not probs[0].endswith("%") else probs[0]
            prob_x = ""
            prob_2 = f"{probs[1]}%" if not probs[1].endswith("%") else probs[1]

        tip_el = row.select_one(".forepr")
        tip = tip_el.get_text(strip=True) if tip_el else ""

        ex_sc_el = row.select_one(".ex_sc")
        marcador_raw = ex_sc_el.get_text(strip=True) if ex_sc_el else ""
        marcador_probable = re.sub(r"\s+", "", marcador_raw)

        avg_sc_el = row.select_one(".avg_sc")
        avg_goles = avg_sc_el.get_text(strip=True) if avg_sc_el else ""

        predicciones.append({
            "home": home,
            "away": away,
            "prob_1": prob_1,
            "prob_x": prob_x,
            "prob_2": prob_2,
            "tip": tip,
            "marcador_probable": marcador_probable,
            "avg_goles": avg_goles,
        })

    return predicciones


async def obtener_predicciones_forebet(
    sport: str = "futbol", day_offset: int = 0
) -> list[dict[str, Any]]:
    """
    Descarga y parsea los pronósticos de Forebet para el deporte y offset de día
    (-1: Ayer, 0: Hoy, 1: Mañana) con caché TTL de 30 minutos (1800s).
    Para fútbol, consulta tanto las páginas generales como la vista completa 1x2,
    la fecha YYYY-MM-DD y las ligas principales para asegurar cobertura exhaustiva.
    """
    sport_key = FOREBET_SPORT_MAP.get(sport.lower())
    if not sport_key or sport_key not in FOREBET_URLS or day_offset not in FOREBET_URLS[sport_key]:
        return []

    cache_key = (sport_key, day_offset)
    ahora = time.time()

    if cache_key in _forebet_cache and ahora < _forebet_cache[cache_key]["expires_at"]:
        return _forebet_cache[cache_key]["data"]

    async with _forebet_lock:
        if cache_key in _forebet_cache and ahora < _forebet_cache[cache_key]["expires_at"]:
            return _forebet_cache[cache_key]["data"]

        urls: list[str] = [FOREBET_URLS[sport_key][day_offset]]

        if sport_key == "futbol":
            fecha_obj = datetime.now(CARACAS_TZ).date() + timedelta(days=day_offset)
            fecha_str = fecha_obj.strftime("%Y-%m-%d")

            # Páginas 1X2 por día específico
            if day_offset == 0:
                urls.append("https://www.forebet.com/es/predicciones-para-hoy/predicciones-1x2")
            elif day_offset == 1:
                urls.append("https://www.forebet.com/es/predicciones-para-manana/predicciones-1x2")
            elif day_offset == -1:
                urls.append("https://www.forebet.com/es/predicciones-para-ayer/predicciones-1x2")

            # Vista general completa 1x2 y por fecha YYYY-MM-DD
            urls.extend([
                "https://www.forebet.com/es/predicciones-de-futbol/predicciones-1x2",
                f"https://www.forebet.com/es/predicciones-de-futbol/predicciones-1x2/{fecha_str}",
                f"https://www.forebet.com/es/predicciones-de-futbol/{fecha_str}",
            ])

            # Ligas principales donde residen partidos de alto interés
            urls.extend(FOREBET_TOP_LEAGUES)

        try:
            tasks = [asyncio.to_thread(_fetch_forebet_html, u) for u in urls]
            html_results = await asyncio.gather(*tasks, return_exceptions=True)

            predicciones: list[dict[str, Any]] = []
            vistos: set[tuple[str, str]] = set()

            for res in html_results:
                if isinstance(res, str) and res:
                    partidos_extraidos = _parsear_html_forebet(res)
                    for p in partidos_extraidos:
                        key = (normalizar_nombre(p["home"]), normalizar_nombre(p["away"]))
                        if key not in vistos and key[0] and key[1]:
                            vistos.add(key)
                            predicciones.append(p)

            logger.info(
                f"Forebet ({sport_key}, offset={day_offset}): {len(predicciones)} predicciones únicas extraídas de {len(urls)} fuentes."
            )
            _forebet_cache[cache_key] = {
                "data": predicciones,
                "cached_at": ahora,
                "expires_at": ahora + CACHE_TTL,
            }
            return predicciones

        except Exception as e:
            logger.error(f"Error al procesar Forebet ({sport_key}, offset={day_offset}): {e}")
            if cache_key in _forebet_cache:
                return _forebet_cache[cache_key]["data"]
            return []


async def obtener_predicciones_forebet_multidia(
    sport: str = "futbol", day_offset: int = 0
) -> list[dict[str, Any]]:
    """
    Combina en memoria los pronósticos de [day_offset, day_offset + 1, day_offset - 1]
    (cubriendo desfase horario CET vs. UTC-4) reutilizando la caché TTL de 1800s.
    Prioriza el día solicitado y deduplica partidos por (local, visitante).
    """
    sport_key = FOREBET_SPORT_MAP.get(sport.lower(), sport.lower())
    target_days = [day_offset]
    for d in (day_offset + 1, day_offset - 1):
        if -1 <= d <= 1 and d not in target_days:
            target_days.append(d)

    tasks = [obtener_predicciones_forebet(sport=sport_key, day_offset=d) for d in target_days]
    resultados = await asyncio.gather(*tasks, return_exceptions=True)

    predicciones_combinadas: list[dict[str, Any]] = []
    vistos: set[tuple[str, str]] = set()

    for res in resultados:
        if isinstance(res, list):
            for p in res:
                key = (normalizar_nombre(p.get("home", "")), normalizar_nombre(p.get("away", "")))
                if key not in vistos and key[0] and key[1]:
                    vistos.add(key)
                    predicciones_combinadas.append(p)

    return predicciones_combinadas


def buscar_prediccion_forebet(
    local: str, visitante: str, predicciones: list[dict[str, Any]], umbral: float = 0.74
) -> Optional[dict[str, str]]:
    """
    Encuentra la mejor predicción para un partido dado de Flashscore
    comparando (local, visitante) contra Forebet con SequenceMatcher >= umbral.
    """
    mejor_pred = None
    mejor_similitud = 0.0

    for pred in predicciones:
        s_loc = similitud_nombre(local, pred["home"])
        s_vis = similitud_nombre(visitante, pred["away"])

        if s_loc >= umbral and s_vis >= umbral:
            sim_promedio = (s_loc + s_vis) / 2
            if sim_promedio > mejor_similitud:
                mejor_similitud = sim_promedio
                mejor_pred = pred

    if mejor_pred:
        return {
            "prob_1": mejor_pred["prob_1"],
            "prob_x": mejor_pred["prob_x"],
            "prob_2": mejor_pred["prob_2"],
            "marcador_probable": mejor_pred["marcador_probable"],
            "tip": mejor_pred["tip"],
            "avg_goles": mejor_pred["avg_goles"],
        }
    return None


def calcular_consenso(
    viti_pred: Optional[dict[str, Any]], fore_pred: Optional[dict[str, Any]]
) -> bool:
    """
    Calcula si existe consenso entre Vitisport y Forebet.
    Retorna True si ambos coinciden en el ganador principal (1 o 2, o empate X).
    """
    if not viti_pred or not fore_pred:
        return False

    v_tip = (viti_pred.get("tip") or "").strip().upper()
    f_tip = (fore_pred.get("tip") or "").strip().upper()
    if not v_tip or not f_tip:
        return False

    v_winner = None
    if v_tip == "1":
        v_winner = "1"
    elif v_tip == "2":
        v_winner = "2"
    elif v_tip in ("X", "0"):
        v_winner = "X"
    elif v_tip == "10":
        v_winner = "1"
    elif v_tip == "02":
        v_winner = "2"
    elif v_tip.startswith("1") and not v_tip.startswith("12"):
        v_winner = "1"
    elif v_tip.endswith("2") and not v_tip.startswith("12"):
        v_winner = "2"

    f_winner = None
    if f_tip == "1":
        f_winner = "1"
    elif f_tip == "2":
        f_winner = "2"
    elif f_tip in ("X", "0"):
        f_winner = "X"
    elif f_tip in ("1X", "10"):
        f_winner = "1"
    elif f_tip in ("X2", "02"):
        f_winner = "2"
    elif f_tip.startswith("1") and not f_tip.startswith("12"):
        f_winner = "1"
    elif f_tip.endswith("2") and not f_tip.startswith("12"):
        f_winner = "2"

    return v_winner is not None and v_winner == f_winner


async def enriquecer_partidos_con_forebet(
    partidos: list[dict[str, Any]], sport: str, day_offset: int = 0
) -> None:
    """
    Enriquece la lista de partidos con el campo 'forebet' y calcula 'consensus'.
    Aplica para fútbol, básquetbol y voleibol cuando hay pronósticos en Forebet,
    utilizando el cruce multi-día para resolver desfases de zona horaria.
    """
    sport_key = FOREBET_SPORT_MAP.get(sport.lower())
    if not sport_key or not partidos:
        for p in partidos:
            if "forebet" not in p:
                p["forebet"] = None
            if "consensus" not in p:
                p["consensus"] = False
        return

    try:
        predicciones = await obtener_predicciones_forebet_multidia(sport=sport_key, day_offset=day_offset)
    except Exception as e:
        logger.error(f"Error al obtener predicciones de Forebet ({sport_key}): {e}")
        predicciones = []

    if not predicciones:
        for p in partidos:
            if "forebet" not in p:
                p["forebet"] = None
            if "consensus" not in p:
                p["consensus"] = False
        return

    for p in partidos:
        local = p.get("local", "")
        visitante = p.get("visitante", "")
        p["forebet"] = buscar_prediccion_forebet(local, visitante, predicciones)
        p["consensus"] = calcular_consenso(p.get("prediction"), p.get("forebet"))
