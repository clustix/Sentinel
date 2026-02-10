#!/usr/bin/env sh

# Simple helper to run Sentinel backend (FastAPI) and frontend (Vite/React).
# - On first run: installs Node dependencies (and creates Python venv if missing)
# - On subsequent runs: just starts the servers and prints where to open the UI

PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$PROJECT_DIR" || exit 1

MARKER_FILE="$PROJECT_DIR/.sentinel_setup_done"

echo "=== Sentinel System Monitor ==="
echo "Project directory: $PROJECT_DIR"

###############################################################################
# 1. One‑time setup (dependencies)
###############################################################################

if [ ! -f "$MARKER_FILE" ]; then
  echo
  echo "[Setup] First run detected – installing dependencies..."

  # --- Node dependencies for frontend ---
  if [ ! -d "$PROJECT_DIR/node_modules" ]; then
    if command -v npm >/dev/null 2>&1; then
      echo "[Setup] Installing npm dependencies..."
      npm install || {
        echo "[Error] npm install failed. Fix the error above and re‑run this script."
        exit 1
      }
    else
      echo "[Error] npm is not installed. Please install Node.js/npm and re‑run this script."
      exit 1
    fi
  else
    echo "[Setup] npm dependencies already present (node_modules/ found)."
  fi

  # --- Python virtualenv for backend (optional if already present) ---
  if [ ! -d "$PROJECT_DIR/venv" ]; then
    echo "[Setup] Python venv not found. Creating venv in ./venv ..."
    if command -v python3 >/dev/null 2>&1; then
      python3 -m venv venv || {
        echo "[Error] Failed to create Python venv. Create it manually and re‑run."
        exit 1
      }
    elif command -v python >/dev/null 2>&1; then
      python -m venv venv || {
        echo "[Error] Failed to create Python venv. Create it manually and re‑run."
        exit 1
      }
    else
      echo "[Warning] python3/python not found. Backend will try to run with system Python later."
    fi

    echo "[Setup] Installing minimal backend dependencies (fastapi, uvicorn, psutil)..."
    if [ -x "$PROJECT_DIR/venv/bin/pip" ]; then
      "$PROJECT_DIR/venv/bin/pip" install fastapi uvicorn psutil || {
        echo "[Error] Failed to install Python dependencies. Fix the error and re‑run."
        exit 1
      }
    else
      echo "[Warning] Could not find pip in venv; skipping automatic Python deps install."
    fi
  else
    echo "[Setup] Python venv already present (venv/ found)."
  fi

  touch "$MARKER_FILE"
  echo "[Setup] Done. Future runs will skip dependency installation."
  echo
else
  echo "[Setup] Dependencies already configured (marker file found)."
fi

###############################################################################
# 2. Start backend (FastAPI on http://localhost:8000)
###############################################################################

echo
echo "[Run] Starting backend (FastAPI) on http://localhost:8000 ..."

BACKEND_CMD=""
if [ -x "$PROJECT_DIR/venv/bin/python" ]; then
  BACKEND_CMD="$PROJECT_DIR/venv/bin/python main.py"
elif [ -x "$PROJECT_DIR/venv/bin/uvicorn" ]; then
  BACKEND_CMD="$PROJECT_DIR/venv/bin/uvicorn main:app --host 0.0.0.0 --port 8000"
elif command -v python3 >/dev/null 2>&1; then
  BACKEND_CMD="python3 main.py"
elif command -v python >/dev/null 2>&1; then
  BACKEND_CMD="python main.py"
else
  echo "[Error] No Python interpreter found to run backend."
  exit 1
fi

sh -c "$BACKEND_CMD" &
BACKEND_PID=$!
echo "[Run] Backend PID: $BACKEND_PID"

###############################################################################
# 3. Start frontend (Vite dev server on http://localhost:3000)
###############################################################################

echo
echo "[Run] Starting frontend (Vite/React) on http://localhost:3000 ..."
echo
echo "────────────────────────────────────────────────────────"
echo "  Backend API:   http://localhost:8000"
echo "  Stats endpoint: http://localhost:8000/api/stats"
echo
echo "  UI (frontend): http://localhost:3000"
echo "────────────────────────────────────────────────────────"
echo
echo "Press Ctrl+C to stop both frontend and backend."
echo

# Ensure we stop backend when user interrupts
cleanup() {
  echo
  echo "[Run] Stopping backend (PID $BACKEND_PID)..."
  if [ -n "$BACKEND_PID" ]; then
    kill "$BACKEND_PID" >/dev/null 2>&1 || true
  fi
  exit 0
}

trap cleanup INT TERM

# Run frontend in the foreground so user sees logs
if command -v npm >/dev/null 2>&1; then
  npm run dev
else
  echo "[Error] npm not found when trying to start frontend."
  cleanup
fi

# If frontend exits on its own, also stop backend
cleanup

