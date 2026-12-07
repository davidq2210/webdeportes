# ⚡ WebDeportes — Dashboard Deportivo Personal & Ultrarrápido

WebDeportes es un dashboard deportivo personal con estética de **terminal financiera/deportiva oscura**, diseñado para consumir marcadores en tiempo real directamente desde los feeds internos de Flashscore (`https://www.flashscore.com.ve/x/feed/`) utilizando **`httpx` puro** (sin navegadores headless como Playwright o Selenium ni sobrecargas de RAM).

---

## 🚀 Inicio Rápido (Ubuntu / Linux)

Se incluyen scripts dedicados para levantar y detener ambos servicios de forma limpia en segundo plano sin dejar procesos huérfanos:

```bash
# 1. Iniciar ambos servicios (Backend en :8020 y Frontend en :5175)
./deportes-start.sh

# 2. Detener ambos servicios de forma limpia (libera puertos y RAM)
./deportes-stop.sh
```

Una vez iniciado, abre en tu navegador:
- 📊 **Dashboard Deportivo:** [http://localhost:5175](http://localhost:5175)
- 🔌 **API REST (FastAPI):** [http://localhost:8020](http://localhost:8020)
- 📚 **Documentación Interactiva Swagger:** [http://localhost:8020/docs](http://localhost:8020/docs)

---

## 🛠️ Arquitectura Técnica

### 1. Backend (`/backend`)
- **Framework:** Python 3.12 + FastAPI + Uvicorn + httpx.
- **Entorno:** `.venv/` en la raíz del proyecto.
- **Feed Scraper (`backend/app/scrapers/flashscore.py`):**
  - Cliente asíncrono `httpx.AsyncClient` configurado con cabeceras de sesión de Flashscore (`x-fsign: SW9D1eZo`, `Referer: https://www.flashscore.com.ve/`, `Origin`).
  - Parser especializado para procesar bloques binarios delimitados por `~` y campos delimitados por `¬` con pares clave `÷` valor.
  - Conversión nativa de timestamps Unix (`AD`) a hora legible de Venezuela en zona horaria **`America/Caracas` (UTC-4)** mediante `zoneinfo`.
  - Mapeo de estados (`AB`: Próximo, EN VIVO, Finalizado, etc.) y etapas (`AC`: cuartos, innings, sets, prórroga, penales).
- **Pronósticos & Probabilidades Vitisport (`backend/app/scrapers/vitisport.py`):**
  - Scraper asíncrono con `httpx` + `BeautifulSoup4` para `https://www.vitisport.es/`.
  - Caché en memoria independiente con TTL de **1800 segundos (30 minutos)**.
  - Emparejamiento inteligente de clubes mediante `unicodedata` y `difflib.SequenceMatcher` (umbral `>= 0.78`) limpiando ruido de siglas y sufijos (`FC`, `CF`, `U19`, etc.).
  - Enriquece cada partido con `prediction`: `INDEX`, probabilidades (`1`, `X`, `2`), marcador probable y recomendación (`tip`).
- **Caché TTL en Memoria (`backend/app/core/cache.py`):**
  - TTL de **45 segundos** por tupla `(sport, day_offset)` con lock asíncrono para prevenir el problema de estampida (*thundering herd*).
  - Tiempo de respuesta en caché: **<5 ms**.
- **CORS:** Habilitado para comunicación fluida con el frontend.

### 2. Frontend (`/frontend`)
- **Stack:** Vite + React 18 + TypeScript + Tailwind CSS + Lucide React.
- **Estética Terminal:**
  - Fondo oscuro profundo (`#090d16`), bordes sutiles (`slate-800/80`) y números tabulares monoespaciados (`tabular-nums font-mono`) para alineación perfecta en columna.
  - **Indicadores en Vivo:** Badge verde esmeralda con punto pulsante, etapa actual (`1T`, `2C`, `7ma Entrada`) y marcador resaltado.
  - **Indicadores de Finalizado:** Badge `FIN` discreto con marcador del equipo ganador resaltado en blanco brillante.
- **Sistema de Favoritos ("Ligas Fijadas"):**
  - Botón de estrella (`★`) en cada cabecera de liga para fijarla en un bloque superior destacado.
  - Persistencia en `localStorage` bajo `webdeportes_pinned_leagues`.
  - Pre-configuración inteligente por defecto (`LVBP`, `Liga FUTVE`, `MLB`, `NBA`, `Champions League`, `LaLiga`).
- **Barra de Control:**
  - Pestañas por deporte: Fútbol (⚽), Béisbol (⚾), Básquetbol (🏀), Tenis (🎾), Voleibol (🏐).
  - Selector de fecha rápida: `Ayer (-1)`, `Hoy (0)`, `Mañana (1)`.
  - Filtro por estado: `Todos`, `En Vivo` (con contador dinámico), `Finalizados`, `Próximos`.
  - Toggle de filtro rápido **"Con Pronóstico"** para aislar instantáneamente partidos con probabilidades algorítmicas de Vitisport.
  - Buscador instantáneo por equipo, liga o país.
- **Sincronización:**
  - Auto-actualización cada 45 segundos sincronizada con el TTL del backend.
  - Indicador de estado del backend (`CONECTADO` / `DESCONECTADO`).
  - Botón de refresco manual instantáneo (`SYNC`).

---

## 📡 Referencia de la API

| Método | Endpoint | Parámetros | Descripción |
|---|---|---|---|
| `GET` | `/api/sports` | - | Lista de deportes configurados con iconos y IDs. |
| `GET` | `/api/scores/{sport}` | `day` (-1, 0, 1) | Marcadores del deporte consultado (ej. `beisbol`, `futbol`). |
| `POST` | `/api/cache/clear` | - | Limpia la caché en memoria de forma inmediata. |
| `GET` | `/api/health` | - | Chequeo de salud del servicio. |

Ejemplo de consulta:
```bash
curl -s "http://127.0.0.1:8020/api/scores/beisbol?day=0"
```

---

## ⚙️ Control Manual de Procesos

Si prefieres ejecutar los comandos manualmente en terminales separadas:

### Backend:
```bash
cd ~/Webdeportes
source .venv/bin/activate
uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8020 --reload
```

### Frontend:
```bash
cd ~/Webdeportes/frontend
npm run dev
```

---

## 🛡️ Cero Procesos Huérfanos
Los scripts `./deportes-start.sh` y `./deportes-stop.sh` controlan los PIDs mediante los archivos ocultos `.backend.pid` y `.frontend.pid`, y ejecutan además un barrido con `fuser -k` en los puertos `8020` y `5175` para garantizar que la memoria RAM de tu máquina quede 100% limpia.
