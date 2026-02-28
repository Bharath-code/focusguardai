# 🚀 FocusGuard.ai - Quick Start Commands

## Start the App (Vision Agents Mode)

### **One Command to Start Everything:**

```bash
npm run start:all:vision
```

This starts:
1. ✅ Vision Agents Server (GetStream Edge + Gemini Flash)
2. ✅ Electron App (React UI)

---

## Other Start Commands

| Command | Description |
|---------|-------------|
| `npm run start:all:vision` | **⭐ Recommended** - Vision Agents with GetStream Edge |
| `npm run start:all:hybrid` | Hybrid mode (WebSocket + Vision Agents Processor) |
| `npm run start:all` | Local mode (YOLO only, no Vision Agents) |

---

## Development Commands

```bash
# Start Vision Agents server only
npm run dev:backend:vision

# Start Electron app only
npm run dev

# Clean up stuck processes
npm run start:clean
```

---

## Build Commands

```bash
# Build Python backend
npm run build:python

# Build Electron app
npm run build

# Create distributable package
npm run package
```

---

## Testing

```bash
# Check Vision Agents server
curl http://127.0.0.1:8000/config

# Check health
curl http://127.0.0.1:8000/health
```

---

## Troubleshooting

### Port 8000 Already in Use
```bash
npm run start:clean
```

### Check What's Running
```bash
ps aux | grep -E "electron|python|vision"
```

### Kill All Processes Manually
```bash
pkill -9 -f electron
pkill -9 -f python
```

---

## What Each Mode Does

### Vision Agents Mode (`start:all:vision`)
- ✅ Uses GetStream Edge for video transport
- ✅ Gemini 2.5 Flash for AI coaching
- ✅ PhoneDetectionProcessor for computer vision
- ✅ Real-time event system
- **Best for:** Production, hackathon demo

### Hybrid Mode (`start:all:hybrid`)
- ✅ Uses WebSocket for video transport
- ✅ PhoneDetectionProcessor (Vision Agents)
- ✅ Local YOLO detection
- **Best for:** Development, testing

### Local Mode (`start:all`)
- ✅ Uses WebSocket for video transport
- ✅ YOLO-only detection (no Vision Agents)
- **Best for:** Offline testing

---

**For your hackathon demo, use:** `npm run start:all:vision` 🏆
