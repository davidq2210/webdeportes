import asyncio
from datetime import datetime, timedelta
import logging
import re
import time
from typing import Any, Optional
from zoneinfo import ZoneInfo
from bs4 import BeautifulSoup
import curl_cffi.requests

from app.scrapers.vitisport import (
    buscar_en_indice_equipos,
    construir_indice_equipos,
    normalizar_nombre,
)

logger = logging.getLogger(__name__)

CARACAS_TZ = ZoneInfo("America/Caracas")

CACHE_TTL = 1800.0  # 30 minutos
COOLDOWN_SECONDS = 300.0  # 5 minutos sin reintentar ante HTTP 429 o timeout
REQUEST_DELAY_SECONDS = 0.45
REQUEST_TIMEOUT_SECONDS = 10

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

# Control global de concurrencia, caché y circuit-breaker en memoria
_forebet_semaphore = asyncio.Semaphore(2)
_forebet_cache: dict[tuple[str, int], dict[str, Any]] = {}
_forebet_locks: dict[tuple[str, int], asyncio.Lock] = {}
_forebet_cooldown_until: float = 0.0


def _en_cooldown(ahora: Optional[float] = None) -> bool:
    ts = time.time() if ahora is None else ahora
    return ts < _forebet_cooldown_until


def _activar_cooldown(motivo: str) -> None:
    global _forebet_cooldown_until
    ya_activo = _en_cooldown()
    _forebet_cooldown_until = max(_forebet_cooldown_until, time.time() + COOLDOWN_SECONDS)
    if not ya_activo:
        logger.warning(
            f"Circuit-breaker de Forebet activado por {int(COOLDOWN_SECONDS)}s ({motivo})."
        )


def _obtener_cache(
    cache_key: tuple[str, int], permitir_expirada: bool = False
) -> Optional[list[dict[str, Any]]]:
    entry = _forebet_cache.get(cache_key)
    if not entry:
        return None
    if permitir_expirada or time.time() < entry["expires_at"]:
        return entry["data"]
    return None


def _fetch_forebet_html(url: str) -> tuple[str, bool, str]:
    """
    Ejecuta la petición sincrónica con curl_cffi impersonando Chrome para evadir Cloudflare.
    Retorna (html, tripped_circuit_breaker, motivo).
    """
    try:
        resp = curl_cffi.requests.get(
            url,
            impersonate="chrome",
            timeout=REQUEST_TIMEOUT_SECONDS,
            headers={
                "Accept-Language": "es-ES,es;q=0.9,en;q=0.8",
            },
        )
        if resp.status_code == 429:
            logger.warning(f"Forebet respondió HTTP 429 (Too Many Requests) para {url}")
            return "", True, f"HTTP 429 en {url}"
        if resp.status_code != 200:
            logger.warning(f"Forebet respondió status {resp.status_code} para {url}")
            return "", False, ""
        return resp.text, False, ""
    except (
        curl_cffi.requests.exceptions.Timeout,
        curl_cffi.requests.exceptions.ConnectTimeout,
        curl_cffi.requests.exceptions.ReadTimeout,
    ) as e:
        logger.warning(f"Timeout al consultar Forebet ({url}): {e}")
        return "", True, f"timeout en {url}"
    except Exception as e:
        if "timeout" in str(e).lower() or "timed out" in str(e).lower():
            logger.warning(f"Timeout al consultar Forebet ({url}): {e}")
            return "", True, f"timeout en {url}"
        logger.warning(f"Error en curl_cffi al consultar {url}: {e}")
        return "", False, ""


async def _fetch_url_con_limite(url: str) -> tuple[str, bool]:
    """Respeta el semáforo global, la pausa anti-ráfaga y el circuit-breaker."""
    if _en_cooldown():
        return "", True

    async with _forebet_semaphore:
        if _en_cooldown():
            return "", True

        await asyncio.sleep(REQUEST_DELAY_SECONDS)
        if _en_cooldown():
            return "", True

        html, tripped, motivo = await asyncio.to_thread(_fetch_forebet_html, url)
        if tripped:
            _activar_cooldown(motivo)
        return html, tripped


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
    Para fútbol, consulta únicamente 2 URLs por fecha (vista del día y vista
    completa 1X2 por fecha YYYY-MM-DD en America/Caracas). Para básquetbol y
    voleibol mantiene 1 URL por día. Respeta semáforo global y cooldown ante 429/timeout.
    """
    sport_key = FOREBET_SPORT_MAP.get(sport.lower())
    if not sport_key or sport_key not in FOREBET_URLS or day_offset not in FOREBET_URLS[sport_key]:
        return []

    cache_key = (sport_key, day_offset)
    cached = _obtener_cache(cache_key)
    if cached is not None:
        return cached

    if _en_cooldown():
        return _obtener_cache(cache_key, permitir_expirada=True) or []

    lock = _forebet_locks.setdefault(cache_key, asyncio.Lock())
    async with lock:
        cached = _obtener_cache(cache_key)
        if cached is not None:
            return cached

        if _en_cooldown():
            return _obtener_cache(cache_key, permitir_expirada=True) or []

        urls: list[str] = [FOREBET_URLS[sport_key][day_offset]]
        if sport_key == "futbol":
            fecha_obj = datetime.now(CARACAS_TZ).date() + timedelta(days=day_offset)
            fecha_str = fecha_obj.strftime("%Y-%m-%d")
            urls.append(
                f"https://www.forebet.com/es/predicciones-de-futbol/predicciones-1x2/{fecha_str}"
            )

        try:
            tasks = [_fetch_url_con_limite(u) for u in urls]
            results = await asyncio.gather(*tasks, return_exceptions=True)

            predicciones: list[dict[str, Any]] = []
            vistos: set[tuple[str, str]] = set()
            tripped = False

            for res in results:
                if isinstance(res, tuple):
                    html, url_tripped = res
                    if url_tripped:
                        tripped = True
                    if isinstance(html, str) and html:
                        partidos_extraidos = _parsear_html_forebet(html)
                        for p in partidos_extraidos:
                            key = (normalizar_nombre(p["home"]), normalizar_nombre(p["away"]))
                            if key not in vistos and key[0] and key[1]:
                                vistos.add(key)
                                predicciones.append(p)

            if (tripped or _en_cooldown()) and not predicciones:
                return _obtener_cache(cache_key, permitir_expirada=True) or []

            ahora = time.time()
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
            return _obtener_cache(cache_key, permitir_expirada=True) or []


async def obtener_predicciones_forebet_multidia(
    sport: str = "futbol", day_offset: int = 0
) -> list[dict[str, Any]]:
    """
    Combina en memoria los pronósticos de [day_offset, day_offset + 1]
    (cubriendo desfase horario CET vs. UTC-4 sin multiplicar ráfagas) reutilizando
    la caché TTL de 1800s. Prioriza el día solicitado y deduplica por (local, visitante).
    """
    sport_key = FOREBET_SPORT_MAP.get(sport.lower(), sport.lower())
    target_days = [day_offset]
    next_day = day_offset + 1
    if -1 <= next_day <= 1 and next_day not in target_days:
        target_days.append(next_day)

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


def _formatear_prediccion(pred: dict[str, Any]) -> dict[str, str]:
    return {
        "prob_1": pred["prob_1"],
        "prob_x": pred["prob_x"],
        "prob_2": pred["prob_2"],
        "marcador_probable": pred["marcador_probable"],
        "tip": pred["tip"],
        "avg_goles": pred["avg_goles"],
    }


def buscar_prediccion_forebet(
    local: str, visitante: str, predicciones: list[dict[str, Any]], umbral: float = 0.74
) -> Optional[dict[str, str]]:
    """
    Encuentra la mejor predicción para un partido dado de Flashscore
    comparando (local, visitante) contra Forebet con SequenceMatcher >= umbral.
    """
    exact_index, items = construir_indice_equipos(predicciones)
    mejor_pred = buscar_en_indice_equipos(local, visitante, exact_index, items, umbral=umbral)
    return _formatear_prediccion(mejor_pred) if mejor_pred else None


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

    exact_index, items = construir_indice_equipos(predicciones)
    for p in partidos:
        local = p.get("local", "")
        visitante = p.get("visitante", "")
        mejor_pred = buscar_en_indice_equipos(local, visitante, exact_index, items)
        p["forebet"] = _formatear_prediccion(mejor_pred) if mejor_pred else None
        p["consensus"] = calcular_consenso(p.get("prediction"), p.get("forebet"))
