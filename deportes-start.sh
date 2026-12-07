#!/usr/bin/env bash
set -e

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_PID_FILE="$PROJECT_ROOT/.backend.pid"
FRONTEND_PID_FILE="$PROJECT_ROOT/.frontend.pid"
LOG_DIR="$PROJECT_ROOT/logs"

mkdir -p "$LOG_DIR"

echo "=========================================="
echo "  WebDeportes — Iniciando Servicios"
echo "=========================================="

# 1. Comprobar y levantar Backend (FastAPI en :8020)
if [ -f "$BACKEND_PID_FILE" ] && kill -0 "$(cat "$BACKEND_PID_FILE")" 2>/dev/null; then
    echo "[!] Backend ya en ejecución (PID: $(cat "$BACKEND_PID_FILE"))."
else
    # Liberar puerto 8020 si estuviera ocupado
    fuser -k 8020/tcp 2>/dev/null || true
    sleep 0.5

    echo "[+] Iniciando Backend FastAPI en http://127.0.0.1:8020 ..."
    cd "$PROJECT_ROOT"
    setsid "$PROJECT_ROOT/.venv/bin/uvicorn" app.main:app --app-dir backend --host 127.0.0.1 --port 8020 > "$LOG_DIR/backend.log" 2>&1 &
    BACKEND_PID=$!
    echo $BACKEND_PID > "$BACKEND_PID_FILE"
    disown $BACKEND_PID 2>/dev/null || true
    echo "    Backend iniciado con PID: $BACKEND_PID"
fi

# 2. Comprobar y levantar Frontend (Vite en :5175)
if [ -f "$FRONTEND_PID_FILE" ] && kill -0 "$(cat "$FRONTEND_PID_FILE")" 2>/dev/null; then
    echo "[!] Frontend ya en ejecución (PID: $(cat "$FRONTEND_PID_FILE"))."
else
    # Liberar puerto 5175 si estuviera ocupado
    fuser -k 5175/tcp 2>/dev/null || true
    sleep 0.5

    echo "[+] Iniciando Frontend Vite en http://localhost:5175 ..."
    cd "$PROJECT_ROOT/frontend"
    setsid node "$PROJECT_ROOT/frontend/node_modules/vite/bin/vite.js" --host 0.0.0.0 --port 5175 </dev/null > "$LOG_DIR/frontend.log" 2>&1 &
    FRONTEND_PID=$!
    echo $FRONTEND_PID > "$FRONTEND_PID_FILE"
    disown $FRONTEND_PID 2>/dev/null || true
    echo "    Frontend iniciado con PID: $FRONTEND_PID"
fi

echo "=========================================="
echo "  WebDeportes listo:"
echo "  - Dashboard UI: http://localhost:5175"
echo "  - API Backend:  http://localhost:8020"
echo "  - Swagger Docs: http://localhost:8020/docs"
echo "  Logs: logs/backend.log y logs/frontend.log"
echo "  Para detener:   ./deportes-stop.sh"
echo "=========================================="
