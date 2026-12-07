import logging
from typing import Annotated, Any
from fastapi import APIRouter, HTTPException, Query, status

from app.core.cache import score_cache
from app.scrapers.flashscore import DEPORTES, obtener_marcadores, resolver_deporte
from app.scrapers.forebet import enriquecer_partidos_con_forebet
from app.scrapers.vitisport import enriquecer_partidos_con_predicciones

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api")


@router.get("/sports", summary="Obtener lista de deportes configurados")
async def listar_deportes() -> list[dict[str, Any]]:
    """
    Retorna la lista de deportes soportados con sus IDs y metadatos.
    """
    return [
        {
            "id": clave,
            "name": data["name"],
            "icon": data["icon"],
            "flashscore_id": data["id"],
        }
        for clave, data in DEPORTES.items()
    ]


@router.get("/scores/{sport}", summary="Obtener marcadores de un deporte")
async def obtener_partidos(
    sport: str,
    day: Annotated[int, Query(ge=-1, le=1, description="Offset de día (-1: Ayer, 0: Hoy, 1: Mañana)")] = 0,
) -> dict[str, Any]:
    """
    Retorna los partidos del deporte indicado para el día especificado.
    Aprovecha la caché en memoria con TTL de 45s.
    """
    info = resolver_deporte(sport)
    if not info:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Deporte '{sport}' no soportado. Deportes válidos: {list(DEPORTES.keys())}",
        )

    canonica, _ = info
    try:
        resultado = await obtener_marcadores(canonica, day_offset=day)
        if resultado.get("partidos"):
            # 1. Enriquecer con predicciones de Vitisport (multi-día)
            if canonica in ("futbol", "basquetbol", "beisbol"):
                await enriquecer_partidos_con_predicciones(resultado["partidos"], canonica, day_offset=day)

            # 2. Enriquecer con predicciones de Forebet (multi-día) y calcular consenso
            if canonica in ("futbol", "basquetbol", "voleibol"):
                await enriquecer_partidos_con_forebet(resultado["partidos"], canonica, day_offset=day)
            else:
                for p in resultado["partidos"]:
                    if "forebet" not in p:
                        p["forebet"] = None
                    if "consensus" not in p:
                        p["consensus"] = False
        return resultado
    except Exception as httpx_err:
        logger.exception("Error al obtener marcadores")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"No se pudieron consultar los marcadores de {sport}: {str(httpx_err)}",
        )


@router.post("/cache/clear", summary="Limpiar la memoria caché")
async def limpiar_cache() -> dict[str, str]:
    """Limpia la caché en memoria manualmente."""
    score_cache.clear()
    return {"message": "Caché limpiada con éxito"}


@router.get("/health", summary="Estado del servicio")
async def health_check() -> dict[str, str]:
    return {"status": "ok", "service": "WebDeportes API"}
