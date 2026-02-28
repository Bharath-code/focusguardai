# 🚀 FocusGuard.ai - Quick Start Guide

## One-Command Start (Recommended)

```bash
npm run start:all:hybrid
```

This starts both the Vision Agents backend and Electron app together.

---

## Manual Start (Separate Terminals)

### Terminal 1: Vision Agents Backend

```bash
cd backend
npm run dev:backend:hybrid
```

**Or use the cleanup script:**
```bash
cd backend
./start.sh
```

### Terminal 2: Electron App

```bash
npm run dev
```

---

## Troubleshooting

### Port 8000 Already in Use

**Error:** `ERROR: [Errno 48] error while attempting to bind on address ('127.0.0.1', 8000): address already in use`

**Solution 1: Use the cleanup script**
```bash
cd backend
./start.sh
```

**Solution 2: Manual cleanup**
```bash
# Kill process on port 8000
lsof -ti:8000 | xargs kill -9

# Then start backend
npm run dev:backend:hybrid
```

**Solution 3: Find what's using port 8000**
```bash
lsof -i:8000
```

---

## Verify Everything is Running

### Check Backend Health

```bash
curl http://127.0.0.1:8000/health
```

**Expected output:**
```json
{
  "status": "ok",
  "mode": "vision_agents_hybrid",
  "model_loaded": true,
  "vision_agents": true
}
```

### Check Backend Metrics

```bash
curl http://127.0.0.1:8000/metrics
```

**Expected output:**
```json
{
  "frames_processed": 0,
  "detections": {
    "FOCUSED": 0,
    "DISTRACTED": 0,
    "AWAY": 0,
    "FACE_DETECTED": 0
  },
  "avg_latency_ms": 0.0,
  "uptime_seconds": 10.5
}
```

### Check Electron App

Look for the FocusGuard icon (🧠 or colored circle) in the macOS menu bar.

---

## Run Tests

### Unit Tests (PhoneDetectionProcessor)

```bash
cd backend
uv run python test_detector.py
```

### Integration Tests (WebSocket)

```bash
cd backend
uv run python test_integration.py
```

---

## Different Startup Modes

### Vision Agents Mode (Recommended) ⭐

```bash
npm run start:all:hybrid
```

Uses Vision Agents framework with PhoneDetectionProcessor.

### Local Mode (YOLO Only)

```bash
npm run start:all
```

Uses simple YOLO detection without Vision Agents.

### Full Agent Mode (Advanced)

```bash
npm run dev:backend:agent
```

Uses full Vision Agents with GetStream Edge and Gemini Realtime. Requires API keys.

---

## Common Issues

### "AI Offline" in UI

**Cause:** Backend not running or not detected.

**Fix:**
1. Check backend: `curl http://127.0.0.1:8000/health`
2. If not responding: `npm run dev:backend:hybrid`
3. Restart Electron app

### Camera Permission Denied

**Fix:**
1. Go to System Settings → Privacy & Security → Camera
2. Grant access to Electron
3. Restart app

### High CPU Usage

**Fix:**
1. Reduce FPS in `backend/processors.py`: `fps=0.5`
2. Reduce resolution in `src/renderer/src/hooks/useWebcam.ts`: `width: 320, height: 240`

### Phone Not Detected

**Fix:**
1. Ensure good lighting
2. Hold phone clearly in frame
3. Lower threshold in `backend/processors.py`: `phone_conf=0.30`

---

## Development Workflow

### 1. Make Changes to Backend

Edit files in `backend/` folder. The backend auto-reloads on save.

### 2. Make Changes to Frontend

Edit files in `src/` folder. Electron auto-reloads on save.

### 3. Test Changes

```bash
# Run tests
cd backend && uv run python test_integration.py

# Check metrics
curl http://127.0.0.1:8000/metrics
```

### 4. Debug Issues

**Backend logs:** Check the terminal running `npm run dev:backend:hybrid`

**Frontend logs:** 
- Main process: Terminal running `npm run dev`
- Renderer: Open Electron dev tools (Cmd+Option+I)

---

## Build for Production

### Build Backend

```bash
npm run build:python:hybrid
```

### Build Electron

```bash
npm run build
```

### Create Distributable

```bash
npm run package
```

Output: `dist/FocusGuard AI.dmg`

---

## Quick Reference

| Command | Description |
|---------|-------------|
| `npm run start:all:hybrid` | Start both backend + frontend (Vision Agents) |
| `npm run dev:backend:hybrid` | Start Vision Agents backend only |
| `npm run dev` | Start Electron app only |
| `./backend/start.sh` | Start backend with port cleanup |
| `curl http://127.0.0.1:8000/health` | Check backend health |
| `curl http://127.0.0.1:8000/metrics` | Check metrics |
| `uv run python test_integration.py` | Run integration tests |

---

## Need Help?

1. **Check documentation:**
   - [VISION_AGENTS.md](./VISION_AGENTS.md) — Vision Agents integration
   - [README.md](./README.md) — Project overview
   - [INTEGRATION_TEST_REPORT.md](./INTEGRATION_TEST_REPORT.md) — Test results

2. **Check logs:**
   - Backend terminal output
   - Electron terminal output
   - Browser dev tools (Cmd+Option+I)

3. **Restart everything:**
   ```bash
   # Kill all processes
   lsof -ti:8000 | xargs kill -9
   pkill -f "electron-vite"
   
   # Start fresh
   npm run start:all:hybrid
   ```

---

**Happy Coding! 🚀**
