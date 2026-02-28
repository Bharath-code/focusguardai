# 🧠 FocusGuard.ai

**AI-powered focus coach for macOS — detects distractions via webcam during Pomodoro sessions**

Built with [Vision Agents](https://visionagents.ai) framework by GetStream.

---

## 🎯 What It Does

FocusGuard.ai watches your webcam during focus sessions and:
- 📱 **Detects phone usage** — Knows when you pick up your phone
- 👋 **Detects when you leave** — Tracks if you step away from desk
- 👀 **Enforces break wellness** — Makes you look away from screen during breaks
- 🏆 **Scores your focus** — 0-100 score per session with detailed debrief
- 🎨 **Ambient edge glow** — Screen-edge colors reflect your focus state
- 🗣️ **Voice coaching** — Real-time TTS encouragement

**All processing runs 100% locally.** No frames stored, no cloud transmission.

---

## 🚀 Quick Start

### Prerequisites

- macOS (for menu bar integration)
- Node.js 18+
- Python 3.10+
- [uv](https://github.com/astral-sh/uv) for Python package management

### Installation

```bash
# Clone the repository
git clone <your-repo-url>
cd focusguard-ai

# Install Node dependencies
npm install

# Install Python dependencies
cd backend
uv sync
```

### Run the App (Vision Agents Mode)

```bash
# Option 1: Start both concurrently (recommended)
npm run start:all:hybrid

# Option 2: Start separately
# Terminal 1: Vision Agents backend
npm run dev:backend:hybrid

# Terminal 2: Electron app
npm run dev
```

### Other Modes

```bash
# Local mode (YOLO only, no Vision Agents)
npm run start:all

# Full Vision Agents with GetStream Edge (requires API keys)
npm run start:all:agent
```

---

## 🎬 Demo

![Demo GIF](./demo.gif) *(add your demo GIF here)*

### 3-Minute Demo Script

1. **0:00** — "Every knowledge worker fights the same enemy: their phone"
2. **0:15** — Click menu bar icon → Start Focus Session
3. **0:25** — Green glow appears, timer running
4. **0:35** — Pick up phone → RED glow → notification → TTS: "Phone detected"
5. **0:50** — Put phone down → GREEN returns → "Nice recovery"
6. **1:05** — Show Focus Score climbing
7. **1:30** — Break mode → screen stare → "Rest your eyes" notification
8. **2:00** — Session complete → Debrief screen with score and metrics
9. **2:30** — "Built with GetStream Vision Agents for real-time CV"

---

## 🏗️ Architecture

```
┌─────────────────────────────────────┐
│     Electron (Menu Bar App)          │
│  ┌───────────┐  ┌────────────────┐ │
│  │  React UI │  │  Timer Engine  │ │
│  │  (Renderer)│  │  Pomodoro      │ │
│  └─────┬─────┘  └───────┬─────────┘ │
│        │                 │           │
│  ┌─────▼─────────────────▼───────┐   │
│  │      Main Process (Node)      │   │
│  │  - Tray icon                  │   │
│  │  - Native notifications       │   │
│  │  - TTS (macOS say)            │   │
│  │  - Edge glow overlay          │   │
│  └───────────────┬───────────────┘   │
└──────────────────┼───────────────────┘
                   │ WebSocket (frames)
┌──────────────────▼───────────────────┐
│   Vision Agents Hybrid Backend       │
│  ┌────────────────────────────────┐ │
│  │  FastAPI + WebSocket Server    │ │
│  │  ┌──────────────────────────┐  │ │
│  │  │ PhoneDetectionProcessor  │  │ │
│  │  │ (Vision Agents Plugin)   │  │ │
│  │  │ + YOLO 11n               │  │ │
│  │  └──────────────────────────┘  │ │
│  │  + Vision Agents Event System  │ │
│  └────────────────────────────────┘ │
└──────────────────────────────────────┘
```

### Tech Stack

**Frontend (Electron)**
- Electron 30 + React 18 + TypeScript
- TailwindCSS for styling
- WebSocket for frame streaming
- Web Audio API for chimes
- macOS native notifications

**Backend (Python + Vision Agents)**
- FastAPI + Uvicorn + WebSocket
- Vision Agents framework
- YOLO 11n for object detection
- OpenCV for frame processing
- Python-dotenv for config

---

## 🎯 Features

### Pomodoro Timer
- 25-minute work sessions
- 5-minute breaks
- Auto-loop between sessions
- Menu bar status icon

### AI Distraction Detection
- **Phone detection** via YOLO 11n
- **Face presence** tracking
- **Away detection** (3s threshold)
- **Screen staring** during breaks

### Focus Scoring
- Real-time score calculation
- Streak tracking
- Penalty system for distractions
- Session debrief with timeline

### Coaching
- TTS voice messages (macOS Samantha)
- Contextual encouragement
- Milestone celebrations
- Break reminders

### Visual Feedback
- **Green glow** — Focused
- **Red glow** — Distracted
- **Yellow glow** — Away
- **Blue glow** — Break mode

---

## ⚙️ Configuration

### Environment Variables

Create `backend/.env`:

```bash
# GetStream API (optional - for full Vision Agents mode)
STREAM_API_KEY=your_key_here
STREAM_API_SECRET=your_secret_here

# Google AI Studio (optional - for Gemini TTS)
GOOGLE_API_KEY=your_google_api_key_here
```

### Defaults

- Work session: 25 minutes
- Break session: 5 minutes
- Away threshold: 3 seconds
- Phone detection confidence: 0.35
- Person detection confidence: 0.40
- Frame rate: 1 FPS

---

## 📦 Build & Package

### Build Python Backend

```bash
# Hybrid mode (Vision Agents)
npm run build:python:hybrid

# Local mode (YOLO only)
npm run build:python
```

### Build Electron App

```bash
npm run build
```

### Create Distributable

```bash
npm run package
```

Output: `dist/FocusGuard AI.dmg` (macOS)

---

## 🧪 Testing

### Test Backend

```bash
cd backend

# Health check
curl http://127.0.0.1:8000/health

# Metrics
curl http://127.0.0.1:8000/metrics

# Test detector
uv run python -c "from processors import PhoneDetectionProcessor; p = PhoneDetectionProcessor(); print('✅ OK')"
```

### Test Electron

```bash
# Type checking
npm run typecheck

# Linting
npm run lint

# Dev mode
npm run dev
```

---

## 🎤 Hackathon Information

### Built With

- **[Vision Agents](https://visionagents.ai)** — Real-time video AI framework by GetStream
- **[YOLO 11n](https://github.com/ultralytics/ultralytics)** — Ultrafast object detection
- **[Electron](https://www.electronjs.org/)** — Cross-platform desktop apps
- **[FastAPI](https://fastapi.tiangolo.com/)** — Modern Python web framework

### Innovation

> FocusGuard.ai uses **Vision Agents framework** to bring enterprise-grade computer vision to personal productivity. Our hybrid architecture achieves sub-300ms detection latency while keeping all processing local for privacy.

### Privacy

- ✅ All AI processing on-device
- ✅ No frames stored or transmitted
- ✅ No cloud dependencies
- ✅ No user accounts or tracking
- ✅ Camera permission via macOS native prompt

---

## 📁 Project Structure

```
focusguard-ai/
├── backend/
│   ├── main.py              # Local mode backend
│   ├── main_hybrid.py       # Vision Agents hybrid backend ⭐
│   ├── main_agent.py        # Full Vision Agents mode
│   ├── processors.py        # PhoneDetectionProcessor (Vision Agents)
│   ├── yolo11n.pt          # YOLO model weights
│   └── pyproject.toml      # Python dependencies
├── src/
│   ├── main/               # Electron main process
│   │   ├── index.ts        # Main entry
│   │   ├── tray.ts         # Menu bar tray
│   │   ├── overlay.ts      # Edge glow overlay
│   │   ├── tts.ts          # Text-to-speech
│   │   └── notifications.ts # Native notifications
│   ├── renderer/           # React UI
│   │   ├── src/
│   │   │   ├── components/ # UI components
│   │   │   ├── hooks/      # React hooks
│   │   │   └── lib/        # Utilities
│   │   └── index.html
│   └── preload/            # Electron preload
├── package.json
├── electron.vite.config.ts
└── VISION_AGENTS.md        # Vision Agents integration guide
```

---

## 🆘 Troubleshooting

### "AI Offline" on startup

1. Check if backend is running: `curl http://127.0.0.1:8000/health`
2. Start backend: `npm run dev:backend:hybrid`
3. Check logs for errors

### Camera permission denied

1. Go to System Settings → Privacy & Security → Camera
2. Grant access to Electron
3. Restart app

### High CPU usage

- Normal during YOLO initialization (first 5-10 seconds)
- Should drop to <40% during steady state
- If persistently high, reduce FPS in `processors.py`

### Phone detection not working

1. Ensure good lighting
2. Hold phone clearly in frame
3. Check detection confidence in logs
4. Lower `phone_conf` threshold in `processors.py` if needed

---

## 📚 Documentation

- **[VISION_AGENTS.md](./VISION_AGENTS.md)** — Vision Agents integration guide
- **[prd.md](./prd.md)** — Product Requirements Document
- **[Vision Agents Docs](https://visionagents.ai)** — Framework documentation

---

## 🎯 Roadmap

### Post-Hackathon Features

- [ ] Session history with local storage
- [ ] Analytics dashboard
- [ ] Custom detection thresholds UI
- [ ] Website blocking integration
- [ ] Team focus challenges
- [ ] Mobile app (iOS/Android)
- [ ] Cloud sync (opt-in, encrypted)

---

## 👨‍💻 Development

### Run Tests

```bash
npm run typecheck
npm run lint
```

### Hot Reload

Backend auto-reloads on file changes in dev mode.

### Debug Mode

```bash
# Enable verbose logging
DEBUG=* npm run dev
```

---

## 📄 License

MIT License — see [LICENSE](./LICENSE) file.

---

## 🙏 Acknowledgments

- **[Vision Agents](https://visionagents.ai)** team for the amazing framework
- **[GetStream](https://getstream.io)** for supporting open-source AI
- **[Ultralytics](https://ultralytics.com)** for YOLO
- **[Electron](https://www.electronjs.org)** team

---

**Made with ❤️ for the [Hackathon Name] Hackathon**

**Built with Vision Agents — Real-time Video AI Framework**
