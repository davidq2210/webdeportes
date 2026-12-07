import asyncio
import re
import httpx
from bs4 import BeautifulSoup

URL = "https://www.vitisport.es/index.php?clanek=quicktips&sekce=fotbal&lang=es"
HEADERS = {
    "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Accept-Language": "es-ES,es;q=0.9",
}

async def main():
    async with httpx.AsyncClient(timeout=15.0, follow_redirects=True) as client:
        resp = await client.get(URL, headers=HEADERS)
        print(f"Bytes recibidos: {len(resp.text)}")
        soup = BeautifulSoup(resp.text, "html.parser")

        # Buscamos nodos de texto que tengan porcentajes (ej. "48%") o "INDEX"
        nodos_pct = soup.find_all(string=re.compile(r"\b\d{1,2}%"))
        print(f"Nodos con porcentaje encontrados: {len(nodos_pct)}")

        for nodo in nodos_pct[:5]:
            contenedor = nodo.parent
            # Subimos 3 niveles para ver la fila/tarjeta completa del partido
            for _ in range(3):
                if contenedor and contenedor.parent:
                    contenedor = contenedor.parent
            print("\n--- BLOQUE DETECTADO ---")
            print("Clases contenedor:", contenedor.get("class"))
            print("Texto limpio:", " | ".join(contenedor.stripped_strings))

        # Si no hay porcentajes en el HTML inicial, buscamos scripts o rutas API internas
        if not nodos_pct:
            scripts = [s.get("src") or s.string[:120] for s in soup.find_all("script") if s.get("src") or s.string]
            print("No hay '%' en HTML estático. Scripts detectados:", len(scripts))
            for sc in scripts[:6]:
                print("  script:", sc.strip().replace("\n", " "))

asyncio.run(main())
