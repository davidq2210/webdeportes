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
import httpx

logger = logging.getLogger(__name__)

CARACAS_TZ = ZoneInfo("America/Caracas")

VITISPORT_SECTIONS = {
    "futbol": "fotbal",
    "basquetbol": "basket",
    "beisbol": "baseball",
}

CACHE_TTL = 1800.0  # 30 minutos

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
    "Accept-Language": "es-ES,es;q=0.9,en;q=0.8",
}

# Caché en memoria para las predicciones de Vitisport separada por (sport, day_offset)
_vitisport_cache: dict[tuple[str, int], dict[str, Any]] = {}
_vitisport_lock = asyncio.Lock()

NOISE_WORDS = {
    "fc", "cf", "cd", "cs", "sc", "ac", "as", "ca", "sk", "fk", "bk", "rk",
    "ud", "sd", "ad", "rc", "rcd", "ssc", "sv", "vfl", "vfb", "tsg", "rb",
    "nk", "if", "ik", "afc", "tsv", "1", "04", "05", "09",
    "u17", "u18", "u19", "u20", "u21", "u23", "sub17", "sub19", "sub20", "sub21",
    "women", "femenino", "fem", "ii", "b"
}


def normalizar_nombre(nombre: str) -> str:
    """
    Normaliza el nombre del equipo eliminando acentos, puntuación
    y prefijos/sufijos comunes de clubes.
    """
    # 1. Quitar acentos y diacríticos
    texto = unicodedata.normalize("NFKD", nombre).encode("ASCII", "ignore").decode("utf-8").lower()
    # 2. Puntuación a espacios
    texto = re.sub(r"[^a-z0-9\s]", " ", texto)
    # 3. Filtrar palabras de ruido
    palabras = [w for w in texto.split() if w not in NOISE_WORDS]
    return " ".join(palabras) if palabras else texto.strip()


def similitud_nombre(a: str, b: str) -> float:
    """Calcula similitud entre dos nombres de equipo."""
    na = normalizar_nombre(a)
    nb = normalizar_nombre(b)
    if not na or not nb:
        return 0.0
    if na == nb:
        return 1.0
    # Contención directa si tienen al menos 4 caracteres (ej. "levante" en "levante ud")
    if len(na) >= 4 and len(nb) >= 4 and (na in nb or nb in na):
        return 0.92
    return SequenceMatcher(None, na, nb).ratio()


async def obtener_predicciones_vitisport(
    sport: str = "futbol", day_offset: int = 0
) -> list[dict[str, Any]]:
    """
    Descarga y parsea los pronósticos de Vitisport para el deporte y offset de día
    (-1: Ayer, 0: Hoy, 1: Mañana) con caché TTL de 30 minutos (1800s) por (sport, day_offset).
    Si falla la petición, retorna la última caché disponible o una lista vacía.
    """
    if sport not in VITISPORT_SECTIONS:
        return []

    sekce = VITISPORT_SECTIONS[sport]
    cache_key = (sport, day_offset)
    ahora = time.time()

    if cache_key in _vitisport_cache and ahora < _vitisport_cache[cache_key]["expires_at"]:
        return _vitisport_cache[cache_key]["data"]

    async with _vitisport_lock:
        if cache_key in _vitisport_cache and ahora < _vitisport_cache[cache_key]["expires_at"]:
            return _vitisport_cache[cache_key]["data"]

        base_url = f"https://www.vitisport.es/index.php?clanek=quicktips&sekce={sekce}&lang=es"
        if day_offset == 0:
            url = base_url
        else:
            fecha_obj = datetime.now(CARACAS_TZ).date() + timedelta(days=day_offset)
            fecha_str = fecha_obj.strftime("%Y-%m-%d")
            url = f"{base_url}&date={fecha_str}&datum={fecha_str}"

        try:
            async with httpx.AsyncClient(timeout=15.0, follow_redirects=True) as client:
                resp = await client.get(url, headers=HEADERS)

            if resp.status_code != 200:
                logger.warning(
                    f"Vitisport respondió status {resp.status_code} para {sport} (day_offset={day_offset})"
                )
                if cache_key in _vitisport_cache:
                    return _vitisport_cache[cache_key]["data"]
                return []

            soup = BeautifulSoup(resp.text, "html.parser")
            rows = soup.select("a.livescore-match-row")
            predicciones: list[dict[str, Any]] = []

            for row in rows:
                teams = [s.get_text(strip=True) for s in row.select(".livescore-team-name")]
                idx_el = row.select_one(".idx-val")

                # Solo procesar filas con ambos equipos e índice presente
                if len(teams) >= 2 and idx_el:
                    prob_col = row.select_one(".livescore-match-prob-col")
                    prob_1, prob_x, prob_2 = "", "", ""
                    if prob_col:
                        # Buscar por etiquetas de cabeza 1, X, 2 (aplica a fútbol, básquetbol, béisbol)
                        for item in prob_col.select(".pct-item, .prob-itemPct"):
                            head = item.select_one(".prob-head")
                            val = item.select_one(".prob-val")
                            if head and val:
                                h_text = head.get_text(strip=True)
                                v_text = val.get_text(strip=True)
                                if h_text == "1":
                                    prob_1 = v_text
                                elif h_text in ("X", "0"):
                                    prob_x = v_text
                                elif h_text == "2":
                                    prob_2 = v_text

                        # Fallback por orden de columnas si no vienen con prob-head
                        if not (prob_1 or prob_x or prob_2):
                            vals = [
                                p.get_text(strip=True)
                                for p in prob_col.select(".pct-item .prob-val, .prob-itemPct .prob-val")
                            ]
                            if len(vals) > 0:
                                prob_1 = vals[0]
                            if len(vals) > 1:
                                prob_x = vals[1]
                            if len(vals) > 2:
                                prob_2 = vals[2]

                    # Marcador probable: selector unificado
                    score_col = row.select_one(".livescore-match-score-col")
                    marcador_probable = ""
                    if score_col:
                        score_combined = score_col.select_one(".livescore-score-combined")
                        if score_combined:
                            marcador_probable = score_combined.get_text(strip=True)
                        else:
                            lines = [s.get_text(strip=True) for s in score_col.select(".livescore-score-line")]
                            if len(lines) >= 2:
                                marcador_probable = f"{lines[0]}:{lines[1]}"
                            elif lines:
                                marcador_probable = lines[0]
                            else:
                                marcador_probable = score_col.get_text(strip=True)

                    # Tip / Recomendación: indicador circular
                    tip_el = row.select_one(".tip-indicator-circle")
                    if not tip_el:
                        tip_el = row.select_one(".livescore-match-circle-col")
                    tip = tip_el.get_text(strip=True) if tip_el else ""

                    predicciones.append({
                        "home": teams[0],
                        "away": teams[1],
                        "index": idx_el.get_text(strip=True),
                        "prob_1": prob_1,
                        "prob_x": prob_x,
                        "prob_2": prob_2,
                        "marcador_probable": marcador_probable,
                        "tip": tip,
                    })

            logger.info(
                f"Vitisport ({sport}, offset={day_offset}): {len(predicciones)} predicciones extraídas con éxito."
            )
            _vitisport_cache[cache_key] = {
                "data": predicciones,
                "cached_at": ahora,
                "expires_at": ahora + CACHE_TTL,
            }
            return predicciones

        except Exception as e:
            logger.error(f"Error al consultar Vitisport ({sport}, offset={day_offset}): {e}")
            if cache_key in _vitisport_cache:
                return _vitisport_cache[cache_key]["data"]
            return []


async def obtener_predicciones_vitisport_multidia(
    sport: str = "futbol", day_offset: int = 0
) -> list[dict[str, Any]]:
    """
    Combina en memoria los pronósticos de [day_offset, day_offset + 1, day_offset - 1]
    (cubriendo desfase horario CET vs. UTC-4) reutilizando la caché TTL de 1800s.
    Prioriza el día solicitado y deduplica partidos por (local, visitante).
    """
    target_days = [day_offset]
    for d in (day_offset + 1, day_offset - 1):
        if -1 <= d <= 1 and d not in target_days:
            target_days.append(d)

    tasks = [obtener_predicciones_vitisport(sport=sport, day_offset=d) for d in target_days]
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


def buscar_prediccion_partido(
    local: str, visitante: str, predicciones: list[dict[str, Any]], umbral: float = 0.74
) -> Optional[dict[str, str]]:
    """
    Encuentra la mejor predicción para un partido dado de Flashscore
    comparando (local, visitante) contra Vitisport.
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
            "index": mejor_pred["index"],
            "prob_1": mejor_pred["prob_1"],
            "prob_x": mejor_pred["prob_x"],
            "prob_2": mejor_pred["prob_2"],
            "marcador_probable": mejor_pred["marcador_probable"],
            "tip": mejor_pred["tip"],
        }
    return None


async def enriquecer_partidos_con_predicciones(
    partidos: list[dict[str, Any]], sport: str, day_offset: int = 0
) -> None:
    """
    Enriquece en su lugar la lista de partidos con el campo 'prediction'.
    Aplica para fútbol, básquetbol y béisbol cuando hay pronósticos en Vitisport,
    utilizando el cruce multi-día para resolver desfases de zona horaria.
    """
    if sport not in VITISPORT_SECTIONS or not partidos:
        for p in partidos:
            if "prediction" not in p:
                p["prediction"] = None
        return

    predicciones = await obtener_predicciones_vitisport_multidia(sport=sport, day_offset=day_offset)
    if not predicciones:
        for p in partidos:
            if "prediction" not in p:
                p["prediction"] = None
        return

    for p in partidos:
        local = p.get("local", "")
        visitante = p.get("visitante", "")
        p["prediction"] = buscar_prediccion_partido(local, visitante, predicciones)
