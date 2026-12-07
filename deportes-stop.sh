#!/usr/bin/env bash

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_PID_FILE="$PROJECT_ROOT/.backend.pid"
FRONTEND_PID_FILE="$PROJECT_ROOT/.frontend.pid"

echo "=========================================="
echo "  WebDeportes — Deteniendo Servicios"
echo "=========================================="

kill_proc() {
    local pid_file=$1
    local name=$2

    if [ -f "$pid_file" ]; then
        local pid
        pid=$(cat "$pid_file")
        if kill -0 "$pid" 2>/dev/null; then
            echo "[*] Deteniendo $name (PID: $pid)..."
            kill "$pid" 2>/dev/null || true
            for i in {1..5}; do
                if kill -0 "$pid" 2>/dev/null; then
                    sleep 0.5
                else
                    break
                fi
            done
            if kill -0 "$pid" 2>/dev/null; then
                kill -9 "$pid" 2>/dev/null || true
            fi
            echo "    $name detenido."
        else
            echo "[-] PID $pid ($name) ya estaba inactivo."
        fi
        rm -f "$pid_file"
    fi
}

# 1. Detener por PID registrado
kill_proc "$FRONTEND_PID_FILE" "Frontend (Vite)"
kill_proc "$BACKEND_PID_FILE" "Backend (FastAPI)"

# 2. Barrido final de seguridad por puerto para garantizar 0 huérfanos en RAM
echo "[*] Verificando liberación de puertos :8020 y :5175..."
fuser -k 8020/tcp 5175/tcp 2>/dev/null || true

echo "=========================================="
echo "  Todos los servicios han sido detenidos."
echo "=========================================="
