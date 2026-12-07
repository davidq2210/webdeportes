from curl_cffi import requests
from bs4 import BeautifulSoup

resp = requests.get("https://www.forebet.com/es/", impersonate="chrome", timeout=15)
print(f"Portada Forebet | HTTP {resp.status_code} | Bytes: {len(resp.text)}")

soup = BeautifulSoup(resp.text, "html.parser")

# 1. Verificamos si la portada ya trae partidos (.rcnt)
filas = soup.select("div.rcnt")
print(f"Filas (.rcnt) en portada: {len(filas)}")
for f in filas[:3]:
    print(" ->", " | ".join(f.stripped_strings))

# 2. Extraemos las URLs reales del menú de navegación de Forebet
print("\nEnlaces relevantes detectados:")
for a in soup.find_all("a", href=True):
    href = a["href"]
    texto = a.get_text(strip=True)
    if any(k in href.lower() for k in ["predicciones", "baloncesto", "beisbol", "futbol", "1x2"]):
        print(f"  [{texto}] -> {href}")
