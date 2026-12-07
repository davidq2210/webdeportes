import asyncio
from datetime import datetime
import logging
from typing import Any, Optional
from zoneinfo import ZoneInfo
import httpx

from app.core.cache import score_cache

logger = logging.getLogger(__name__)

CARACAS_TZ = ZoneInfo("America/Caracas")

DEPORTES = {
    "futbol": {"id": "1", "name": "Fútbol", "icon": "⚽"},
    "beisbol": {"id": "6", "name": "Béisbol", "icon": "⚾"},
    "basquetbol": {"id": "3", "name": "Básquetbol", "icon": "🏀"},
    "tenis": {"id": "2", "name": "Tenis", "icon": "🎾"},
    "voleibol": {"id": "12", "name": "Voleibol", "icon": "🏐"},
}

ALIASES = {
    "soccer": "futbol",
    "football": "futbol",
    "baseball": "beisbol",
    "basketball": "basquetbol",
    "tennis": "tenis",
    "volleyball": "voleibol",
}

ESTADOS_MAP = {
    "1": "Próximo",
    "2": "EN VIVO",
    "3": "Finalizado",
    "4": "Pospuesto",
    "5": "Cancelado",
    "6": "Interrumpido",
    "7": "Abandonado",
    "9": "Retirado",
    "10": "Finalizado",
    "11": "Cancelado",
    "43": "Pospuesto",
}

ETAPAS_MAP = {
    # Fútbol
    "12": "1T",
    "13": "2T",
    "38": "Descanso",
    "46": "Prórroga",
    "54": "Penales",
    # Baloncesto
    "22": "1C",
    "23": "2C",
    "24": "3C",
    "25": "4C",
    "36": "Prórroga",
    # Béisbol
    "26": "1ra Entrada",
    "27": "2da Entrada",
    "28": "3ra Entrada",
    "29": "4ta Entrada",
    "30": "5ta Entrada",
    "31": "6ta Entrada",
    "32": "7ma Entrada",
    "33": "8va Entrada",
    "34": "9na Entrada",
    "35": "Extra Inning",
    # Tenis / Voleibol
    "17": "1er Set",
    "18": "2do Set",
    "19": "3er Set",
    "20": "4to Set",
    "21": "5to Set",
    # Genéricos
    "1": "Programado",
    "3": "Final",
    "4": "Tras prórroga",
    "10": "Tras penales",
}

HEADERS = {
    "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "x-fsign": "SW9D1eZo",
    "Referer": "https://www.flashscore.com.ve/",
    "Origin": "https://www.flashscore.com.ve",
}


def resolver_deporte(sport_query: str) -> Optional[tuple[str, dict[str, str]]]:
    """Resuelve el nombre o alias del deporte a su clave canónica e información."""
    norm = sport_query.strip().lower()
    if norm in DEPORTES:
        return norm, DEPORTES[norm]
    if norm in ALIASES and ALIASES[norm] in DEPORTES:
        canonica = ALIASES[norm]
        return canonica, DEPORTES[canonica]
    # Comprobar por ID directo
    for k, v in DEPORTES.items():
        if v["id"] == norm:
            return k, v
    return None


def format_hora_caracas(timestamp_str: Optional[str]) -> tuple[str, str, Optional[int]]:
    """Convierte un timestamp Unix a hora y fecha legible en zona horaria America/Caracas."""
    if not timestamp_str or not timestamp_str.isdigit():
        return ("", "", None)
    try:
        ts = int(timestamp_str)
        dt = datetime.fromtimestamp(ts, tz=CARACAS_TZ)
        return (dt.strftime("%H:%M"), dt.strftime("%Y-%m-%d %H:%M"), ts)
    except Exception:
        return ("", "", None)


def parsear_feed(raw_text: str) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """
    Parsea el feed binario/texto de Flashscore delimitado por ~ y ¬ con clave÷valor.
    Retorna (lista_partidos, ligas_agrupadas).
    """
    partidos: list[dict[str, Any]] = []
    ligas_dict: dict[str, list[dict[str, Any]]] = {}
    liga_actual = "Otras Competiciones"
    pais_actual = ""

    bloques = raw_text.split("~")
    for bloque in bloques:
        if not bloque.strip():
            continue

        campos: dict[str, str] = {}
        for item in bloque.split("¬"):
            if "÷" in item:
                k, v = item.split("÷", 1)
                campos[k] = v

        # ZA: Cabecera de Liga / Torneo
        if "ZA" in campos:
            liga_actual = campos["ZA"].strip()
            if ":" in liga_actual:
                partes = liga_actual.split(":", 1)
                pais_actual = partes[0].strip()
            else:
                pais_actual = ""

        # AA: ID de partido
        if "AA" in campos and "AE" in campos and "AF" in campos:
            id_partido = campos["AA"]
            local = campos["AE"].strip()
            visitante = campos["AF"].strip()

            # AG/AH representan el marcador final/actual
            marcador_local = campos.get("AG", "").strip()
            marcador_visitante = campos.get("AH", "").strip()

            codigo_estado = campos.get("AB", "").strip()
            estado_texto = ESTADOS_MAP.get(codigo_estado, "Desconocido")

            codigo_etapa = campos.get("AC", "").strip()
            etapa_texto = ETAPAS_MAP.get(codigo_etapa, codigo_etapa)

            # Fallback para marcadores: si AG/AH vienen vacíos o son "-", buscar en AT/AU
            # (resultado prórroga/penales) y luego en BA/BB (parciales/tiempo reglamentario)
            if not marcador_local or marcador_local == "-":
                for k in ("AT", "BA"):
                    v = campos.get(k, "").strip()
                    if v and v != "-":
                        marcador_local = v
                        break

            if not marcador_visitante or marcador_visitante == "-":
                for k in ("AU", "BB"):
                    v = campos.get(k, "").strip()
                    if v and v != "-":
                        marcador_visitante = v
                        break

            if not marcador_local:
                marcador_local = "-"
            if not marcador_visitante:
                marcador_visitante = "-"

            hora_corta, fecha_hora, ts = format_hora_caracas(campos.get("AD"))

            # Parciales (cuartos, sets, etc.)
            parciales = []
            for p_loc, p_vis in [("BC", "BD"), ("BE", "BF"), ("BG", "BH"), ("BI", "BJ"), ("BK", "BL")]:
                if p_loc in campos and p_vis in campos:
                    parciales.append(f"{campos[p_loc]}-{campos[p_vis]}")

            # Logos si vienen en el feed
            logo_local = f"https://static.flashscore.com/res/image/data/{campos['OA']}" if "OA" in campos else None
            logo_visitante = f"https://static.flashscore.com/res/image/data/{campos['OB']}" if "OB" in campos else None

            partido = {
                "id": id_partido,
                "liga": liga_actual,
                "pais": pais_actual,
                "local": local,
                "visitante": visitante,
                "marcador_local": marcador_local,
                "marcador_visitante": marcador_visitante,
                "estado": estado_texto,
                "estado_codigo": codigo_estado,
                "en_vivo": codigo_estado == "2",
                "etapa": etapa_texto,
                "hora": hora_corta,
                "fecha_hora": fecha_hora,
                "timestamp": ts,
                "parciales": parciales,
                "logo_local": logo_local,
                "logo_visitante": logo_visitante,
                "prediction": None,
            }

            partidos.append(partido)

            if liga_actual not in ligas_dict:
                ligas_dict[liga_actual] = []
            ligas_dict[liga_actual].append(partido)

    # Formar estructura agrupada
    ligas_agrupadas = [
        {
            "nombre": nombre_liga,
            "pais": partidos_liga[0]["pais"] if partidos_liga else "",
            "total": len(partidos_liga),
            "en_vivo": sum(1 for p in partidos_liga if p["en_vivo"]),
            "partidos": partidos_liga,
        }
        for nombre_liga, partidos_liga in ligas_dict.items()
    ]

    return partidos, ligas_agrupadas


async def obtener_marcadores(
    sport_key: str, day_offset: int = 0
) -> dict[str, Any]:
    """
    Obtiene los marcadores para un deporte y offset de día.
    Revisa la caché en memoria (TTL 45s); si hay miss, hace la petición HTTP a Flashscore.
    """
    info = resolver_deporte(sport_key)
    if not info:
        raise ValueError(f"Deporte no soportado: '{sport_key}'")

    canonica, sport_meta = info
    cache_key = (canonica, day_offset)

    # 1. Verificar caché
    cached_entry = score_cache.get(cache_key)
    if cached_entry:
        datos = cached_entry["data"]
        return {
            **datos,
            "cached": True,
            "cache_expires_in": cached_entry["expires_in"],
            "cached_at": datetime.fromtimestamp(cached_entry["cached_at"], tz=CARACAS_TZ).isoformat(),
        }

    # 2. Si no está en caché, sincronizar para evitar peticiones redundantes
    async with score_cache.lock:
        # Doble verificación tras adquirir el lock
        cached_entry = score_cache.get(cache_key)
        if cached_entry:
            datos = cached_entry["data"]
            return {
                **datos,
                "cached": True,
                "cache_expires_in": cached_entry["expires_in"],
                "cached_at": datetime.fromtimestamp(cached_entry["cached_at"], tz=CARACAS_TZ).isoformat(),
            }

        url = f"https://www.flashscore.com.ve/x/feed/f_{sport_meta['id']}_{day_offset}_-4_es-ve_1"

        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.get(url, headers=HEADERS)

            if resp.status_code != 200:
                logger.error(f"Error Flashscore HTTP {resp.status_code} para {canonica}")
                raise RuntimeError(
                    f"Flashscore feed retornó status {resp.status_code}"
                )

            partidos, ligas = parsear_feed(resp.text)
            from app.scrapers.vitisport import enriquecer_partidos_con_predicciones
            await enriquecer_partidos_con_predicciones(partidos, canonica, day_offset=day_offset)
            if canonica == "futbol":
                from app.scrapers.forebet import enriquecer_partidos_con_forebet
                await enriquecer_partidos_con_forebet(partidos, canonica, day_offset=day_offset)
            ahora = datetime.now(CARACAS_TZ)

            payload = {
                "deporte": canonica,
                "nombre_deporte": sport_meta["name"],
                "icono_deporte": sport_meta["icon"],
                "day_offset": day_offset,
                "total_partidos": len(partidos),
                "total_en_vivo": sum(1 for p in partidos if p["en_vivo"]),
                "total_finalizados": sum(1 for p in partidos if p["estado_codigo"] in ("3", "10")),
                "total_proximos": sum(1 for p in partidos if p["estado_codigo"] == "1"),
                "updated_at": ahora.isoformat(),
                "updated_at_legible": ahora.strftime("%H:%M:%S (%d/%m/%Y)"),
                "ligas": ligas,
                "partidos": partidos,
            }

            score_cache.set(cache_key, payload)

            return {
                **payload,
                "cached": False,
                "cache_expires_in": int(score_cache.default_ttl),
                "cached_at": ahora.isoformat(),
            }
