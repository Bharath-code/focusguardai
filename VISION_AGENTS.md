# FocusGuard.ai — Vision Agents Integration Guide

## Overview

FocusGuard.ai now supports **three backend modes**, with **Vision Agents** being the recommended approach for production and hackathon demonstrations.

## Backend Modes Comparison

| Mode | Description | Best For | Command |
|------|-------------|----------|---------|
| **Local** | YOLO-only, no Vision Agents | Development, testing | `npm run dev:backend` |
| **Hybrid** ⭐ | Vision Agents + PhoneDetectionProcessor via WebSocket | **Hackathon, Production** | `npm run dev:backend:hybrid` |
| **Agent** | Full Vision Agents + GetStream Edge + Gemini Realtime | Advanced features, WebRTC | `npm run dev:backend:agent` |

---

## 🚀 Quick Start (Recommended: Hybrid Mode)

### Start the Vision Agents Hybrid Backend

```bash
# Terminal 1: Start Vision Agents backend
npm run dev:backend:hybrid
```

### Start Electron App

```bash
# Terminal 2: Start Electron
npm run dev
```

### Or Start Both Concurrently

```bash
npm run start:all:hybrid
```

---

## 📦 What is Vision Agents?

**Vision Agents** is an open-source Python framework by GetStream for building real-time video AI applications. It provides:

- **Unified Agent class** orchestrating LLMs, video processors, and events
- **GetStream Edge** global infrastructure for low-latency video transport
- **Plugin ecosystem** for LLMs (Gemini, OpenAI), STT/TTS, and computer vision
- **Event system** for custom detection events
- **Production-ready** deployment with HTTP servers and metrics

**Documentation:** https://visionagents.ai

---

## 🏗️ Architecture

### Hybrid Mode (Recommended)

```
┌─────────────────────────────────────┐
│     Electron (React + TypeScript)    │
│  ┌───────────┐  ┌────────────────┐ │
│  │  Webcam   │  │  WebSocket     │ │
│  │  Capture  │→ │  Client        │ │
│  └───────────┘  └───────┬─────────┘ │
└─────────────────────────┼───────────┘
                          │ WebSocket
                          │ (base64 frames)
┌─────────────────────────▼───────────┐
│   Vision Agents Hybrid Backend      │
│  ┌──────────────────────────────┐  │
│  │  FastAPI + WebSocket Server  │  │
│  │  ┌────────────────────────┐  │  │
│  │  │ PhoneDetectionProcessor│  │  │
│  │  │ (Vision Agents Plugin) │  │  │
│  │  │ + YOLO 11n             │  │  │
│  │  └────────────────────────┘  │  │
│  │  + Vision Agents Event System│  │
│  └──────────────────────────────┘  │
└─────────────────────────────────────┘
```

**Benefits:**
- ✅ Uses Vision Agents framework and PhoneDetectionProcessor
- ✅ Keeps existing WebSocket transport (no WebRTC complexity)
- ✅ Events flow through Vision Agents event system
- ✅ Easy to upgrade to full Agent mode later
- ✅ Works without Stream API keys (optional)

---

## 🔧 Configuration

### Environment Variables (`.env` in `backend/` folder)

```bash
# GetStream API credentials (optional for Hybrid, required for Agent mode)
STREAM_API_KEY=your_key_here
STREAM_API_SECRET=your_secret_here

# Google AI Studio key for Gemini (optional for Hybrid, required for Agent mode)
GOOGLE_API_KEY=your_google_api_key_here
```

**Get your keys:**
- Stream API: https://getstream.io/dashboard
- Google AI Studio: https://aistudio.google.com/apikey

---

## 📡 API Endpoints (Hybrid Mode)

### Health Check
```bash
GET http://127.0.0.1:8000/health

Response:
{
  "status": "ok",
  "mode": "vision_agents_hybrid",
  "model_loaded": true,
  "vision_agents": true
}
```

### Readiness Check
```bash
GET http://127.0.0.1:8000/ready

Response:
{
  "status": "ready"
}
```

### Session Metrics
```bash
GET http://127.0.0.1:8000/metrics

Response:
{
  "frames_processed": 142,
  "detections": {
    "FOCUSED": 128,
    "DISTRACTED": 8,
    "AWAY": 6,
    "FACE_DETECTED": 0
  },
  "avg_latency_ms": 245.3,
  "uptime_seconds": 142.5
}
```

### Set Session Mode
```bash
POST http://127.0.0.1:8000/session/mode
Content-Type: application/json

{
  "mode": "work"  // or "break"
}
```

### WebSocket Frame Processing
```
WS ws://127.0.0.1:8000/ws

Client → Server:
{
  "image": "<base64_jpeg>",
  "mode": "work",
  "session_elapsed_seconds": 742
}

Server → Client:
{
  "status": "DISTRACTED",
  "reason": "phone",
  "confidence": 0.87,
  "score_delta": -5
}
```

---

## 🎯 Vision Agents Features Used

### 1. PhoneDetectionProcessor

A custom `VideoProcessor` that uses YOLO 11n to detect:
- **Cell phones** (COCO class 67)
- **People/faces** (COCO class 0)

Maps detections to focus states:
- **Work mode:** FOCUSED, DISTRACTED (phone), AWAY (no face 3s+)
- **Break mode:** FOCUSED, FACE_DETECTED (screen staring)

### 2. Custom Events

```python
@dataclass
class FocusStateEvent(VideoProcessorDetectionEvent):
    type: str = "focusguard.focus_state"
    status: str  # FOCUSED, DISTRACTED, AWAY, FACE_DETECTED
    reason: Optional[str]
    confidence: float
    score_delta: int
    frame_number: int

@dataclass
class DistractionEvent(VideoProcessorDetectionEvent):
    type: str = "focusguard.distraction"
    confidence: float
    frame_number: int
```

### 3. Event System

Events are sent through Vision Agents event manager:
```python
self._events.send(event)
```

This enables:
- Event subscription in other components
- Event logging and observability
- Future integration with Vision Agents dashboards

### 4. Proper Lifecycle Management

```python
async def stop_processing(self) -> None:
    await forwarder.remove_frame_handler(self._on_frame)

async def close(self) -> None:
    await self.stop_processing()
    self._model = None
```

---

## 🚀 Full Agent Mode (Advanced)

For complete Vision Agents features including Gemini Realtime TTS and WebRTC:

```bash
npm run dev:backend:agent
```

**Requirements:**
- STREAM_API_KEY and STREAM_API_SECRET
- GOOGLE_API_KEY
- WebRTC-compatible Electron client

**Features:**
- Gemini Realtime for natural TTS coaching
- GetStream Edge for ultra-low latency video
- Built-in turn detection
- Multi-session support

---

## 📊 Metrics & Observability

### Session Metrics

Track per-session statistics:
- Frames processed
- Detection counts by state
- Average latency
- Uptime

Access via `GET /metrics` endpoint.

### Vision Agents Event Logging

All events flow through Vision Agents event system, enabling:
- Event replay for debugging
- Integration with external analytics
- Custom event handlers

---

## 🛠️ Development

### Running Tests

```bash
# Test detector initialization
cd backend
uv run python -c "from processors import PhoneDetectionProcessor; p = PhoneDetectionProcessor(); print('✅ OK')"
```

### Debugging

Enable verbose logging:
```bash
cd backend
LOG_LEVEL=debug uv run python main_hybrid.py
```

### Hot Reload

```bash
# Auto-restart on Python file changes
cd backend
uv run python -m watchfiles main_hybrid.py
```

---

## 📦 Deployment

### Build Standalone Binary

```bash
npm run build:python:hybrid
```

This creates `backend/dist/focusguard-backend-hybrid` (macOS/Linux) or `.exe` (Windows).

### Docker Deployment

```bash
cd backend
docker build -t focusguard-ai:latest .
docker run -p 8000:8000 --env-file .env focusguard-ai:latest
```

### Kubernetes (Production)

See `backend/deployment.yaml` for K8s configuration with:
- Health checks (`/health`, `/ready`)
- Resource limits
- Horizontal pod autoscaling

---

## 🎤 Hackathon Pitch Points

### "We Use Cutting-Edge AI Framework"

> "FocusGuard.ai is built on **GetStream's Vision Agents framework**, enabling real-time computer vision at the edge with intelligent event-driven architecture."

### "Production-Ready Architecture"

> "Our hybrid approach combines Vision Agents' robust detection pipeline with efficient WebSocket transport, achieving sub-300ms latency while maintaining production scalability."

### "Privacy-First AI"

> "All AI processing runs locally using Vision Agents' flexible plugin system. No frames leave your device — only detection events are processed."

---

## 🔗 Resources

- **Vision Agents Docs:** https://visionagents.ai
- **GetStream Edge:** https://getstream.io
- **YOLO Documentation:** https://docs.ultralytics.com
- **FocusGuard GitHub:** [Your Repo Link]

---

## 🆘 Troubleshooting

### "Module not found: vision_agents"

```bash
cd backend
uv sync
```

### "STREAM_API_KEY not found"

For Hybrid mode, this is optional. The detector will work without Stream API keys.

For Agent mode, add to `.env`:
```bash
STREAM_API_KEY=your_key
STREAM_API_SECRET=your_secret
```

### "YOLO model fails to load"

Ensure `yolo11n.pt` exists in `backend/` folder:
```bash
ls -la backend/yolo11n.pt
```

If missing, download:
```bash
cd backend
curl -L https://github.com/ultralytics/assets/releases/download/v0.0.0/yolo11n.pt -o yolo11n.pt
```

### "WebSocket connection refused"

Check if backend is running:
```bash
curl http://127.0.0.1:8000/health
```

If not running:
```bash
npm run dev:backend:hybrid
```

---

## ✅ Verification Checklist

Before your hackathon demo:

- [ ] Vision Agents backend starts without errors
- [ ] Health endpoint returns `vision_agents: true`
- [ ] Webcam frames are being processed (check `/metrics`)
- [ ] Detection events flow to Electron (check console logs)
- [ ] Phone detection works with actual phone
- [ ] Face detection works (person in frame)
- [ ] AWAY detection works (leave frame for 3s)
- [ ] Break mode detects screen staring
- [ ] Focus score updates correctly
- [ ] Edge glow changes colors based on state
- [ ] TTS coaching messages play
- [ ] Native notifications appear
- [ ] Session debrief shows correct metrics

---

**Built with ❤️ using Vision Agents Framework**
