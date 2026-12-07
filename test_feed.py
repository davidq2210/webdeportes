import asyncio
import httpx

# IDs internos de Flashscore:
# 1 = Fútbol | 3 = Básquetbol | 6 = Béisbol
DEPORTES = {
    "futbol": "1",
    "basquetbol": "3",
    "beisbol": "6",
}


def parsear_feed_flashscore(raw_text: str) -> list[dict]:
    partidos = []
    liga_actual = "Sin liga"

    for bloque in raw_text.split("~"):
        if not bloque.strip():
            continue

        campos = {}
        for item in bloque.split("¬"):
            if "÷" in item:
                k, v = item.split("÷", 1)
                campos[k] = v

        if "ZA" in campos:
            liga_actual = campos["ZA"]

        if "AA" in campos and "AE" in campos and "AF" in campos:
            estado_cod = campos.get("AB", "")
            estado_map = {"1": "Próximo", "2": "EN VIVO", "3": "Finalizado"}

            partidos.append(
                {
                    "id": campos.get("AA"),
                    "liga": liga_actual,
                    "estado": estado_map.get(estado_cod, estado_cod),
                    "local": campos.get("AE"),
                    "visitante": campos.get("AF"),
                    "marcador_local": campos.get("AG", "-"),
                    "marcador_visitante": campos.get("AH", "-"),
                }
            )

    return partidos


async def probar_feed(deporte: str, sport_id: str):
    url = f"https://www.flashscore.com.ve/x/feed/f_{sport_id}_0_-4_es-ve_1"

    headers = {
        "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        "x-fsign": "SW9D1eZo",
        "Referer": "https://www.flashscore.com.ve/",
        "Origin": "https://www.flashscore.com.ve",
    }

    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.get(url, headers=headers)
        print(f"\n=== {deporte.upper()} | HTTP {resp.status_code} | Bytes: {len(resp.text)} ===")

        if resp.status_code != 200 or not resp.text:
            print("Bloqueado o respuesta vacía (habría que actualizar x-fsign o usar Crawl4AI).")
            return

        partidos = parsear_feed_flashscore(resp.text)
        print(f"Total partidos extraídos: {len(partidos)}")

        for p in partidos[:6]:
            print(
                f"[{p['estado']}] ({p['liga']}) -> "
                f"{p['local']} {p['marcador_local']} - {p['marcador_visitante']} {p['visitante']}"
            )


async def main():
    for nombre, sport_id in DEPORTES.items():
        await probar_feed(nombre, sport_id)


if __name__ == "__main__":
    asyncio.run(main())
