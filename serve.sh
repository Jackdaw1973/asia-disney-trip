#!/bin/sh
# Serves this folder on 127.0.0.1 and opens it. Usage: sh serve.sh [--no-open]
# Tries port 8766 first, then 8767 to 8799. Runs in the foreground: press Ctrl-C to stop the server.
cd "$(dirname "$0")" || exit 2
OPEN=1
[ "$1" = "--no-open" ] && OPEN=0
PORT=$(python3 - <<'PY'
import socket
for p in [8766] + list(range(8767, 8800)):
    s = socket.socket()
    try:
        s.bind(('127.0.0.1', p))
        print(p)
        break
    except OSError:
        pass
    finally:
        s.close()
PY
)
[ -n "$PORT" ] || { echo "No free port between 8766 and 8799."; exit 1; }
python3 -m http.server "$PORT" --bind 127.0.0.1 >/dev/null 2>&1 &
PID=$!
trap 'kill "$PID" 2>/dev/null; wait "$PID" 2>/dev/null; echo "Server stopped."; exit 0' INT TERM
URL="http://127.0.0.1:$PORT/"
i=0
until curl -fs "$URL" >/dev/null 2>&1; do
    i=$((i+1))
    if [ "$i" -gt 50 ] || ! kill -0 "$PID" 2>/dev/null; then echo "Server did not start."; kill "$PID" 2>/dev/null; exit 1; fi
    sleep 0.1
done
if [ "$OPEN" = 1 ]; then
    if command -v open >/dev/null 2>&1; then open "$URL"; elif command -v xdg-open >/dev/null 2>&1; then xdg-open "$URL"; fi
fi
echo "Planner running at $URL"
echo "To stop: press Ctrl-C here, or run: kill $PID"
wait "$PID"
