# 🐛 Debugging Guide - Camera & Session Issues

## ✅ Comprehensive Logging Added

All components now have detailed console logging to trace exactly what's happening.

---

## 🔍 How to Debug

### Step 1: Open Dev Tools

1. Start the app
2. Click menu bar icon to open window
3. Press **Cmd+Option+I** to open Dev Tools
4. Go to **Console** tab

### Step 2: Watch the Logs

You should see this sequence:

```
[App] Current view: onboarding
[App] Setting up IPC listeners...
[Preload] Setting up session:state listener
[Preload] Setting up session:debrief listener
[Preload] Setting up overlay:update listener
```

### Step 3: Click "Start Focus"

When you click the button, you should see:

```
[App] ===== START SESSION CLICKED =====
[App] Current view: idle
[App] Current state: [object Object]
[App] Calling api.startSession()...
[App] Playing chime...
[Preload] startSession called
[App] api.startSession() called
[App] View set to active
[App] Session should be starting now...
[App] =================================
```

### Step 4: Check Main Process Logs

In your **terminal** where you ran `npm run start:all:hybrid`:

```
[Main] IPC: session:start received
[Main] Starting session...
[Main] Broadcasting state: AI=online, useRealBackend=true, mode=work
[Main] Session started
```

### Step 5: Check Camera Logs

If camera is working:

```
[Webcam] Requesting camera access...
[Webcam] Camera access granted!
[Webcam] Video playing
[Webcam] Capturing at 1 FPS
```

If camera fails:

```
[Webcam] Failed to start: NotAllowedError
[App] Camera permission DENIED
```

---

## 📊 Debug Panel

A debug panel is now shown at the bottom of the app window:

```
┌─────────────────────────┐
│ View: idle              │
│ AI: online              │
│ Camera: granted         │
│ Session: inactive       │
└─────────────────────────┘
```

**What to look for:**

- **View:** Should change from `idle` → `active` when you click Start
- **AI:** Should show `online` (green) if backend connected
- **Camera:** Should show `granted` after permission given
- **Session:** Should show `ACTIVE` during session

---

## 🐛 Common Issues & Solutions

### Issue 1: "Start Focus" Button Does Nothing

**Check logs for:**
```
[App] ===== START SESSION CLICKED =====
[Preload] startSession called
[Main] IPC: session:start received
```

**If you DON'T see these:**
- IPC communication broken
- Check preload script loaded
- Check contextBridge working

**Solution:**
1. Check Dev Tools Console for errors
2. Look for `[Preload]` logs
3. If no preload logs, preload not loaded

### Issue 2: Camera Permission Not Requested

**Check logs for:**
```
[Webcam] Requesting camera access...
```

**If you DON'T see this:**
- Session not active (view not changing to 'active')
- useWebcam hook not being called

**Solution:**
1. Check debug panel - is Session: ACTIVE?
2. If not, session didn't start properly
3. Check main process logs for `session:start received`

### Issue 3: Camera Shows "Denied"

**Check debug panel:**
```
Camera: denied
```

**Solution:**
1. Go to System Settings → Privacy & Security → Camera
2. Find Electron
3. Toggle ON
4. Restart app

**Or reset permission:**
```bash
tccutil reset Camera com.github.Electron
```

### Issue 4: AI Shows "Offline" (Red)

**Check debug panel:**
```
AI: offline
```

**Check terminal for:**
```
[Main] ✅ Python backend detected externally
```

**If backend NOT detected:**
- Backend not running on port 8000
- Health check failing

**Solution:**
```bash
# Check backend
curl http://127.0.0.1:8000/health

# If not responding, restart
npm run dev:backend:hybrid
```

### Issue 5: View Doesn't Change to "active"

**Check debug panel:**
```
View: idle  (should be "active")
```

**Cause:** Session state not being received from main process

**Check logs for:**
```
[Preload] Received session:state: [object Object]
```

**If NOT received:**
- Main process not broadcasting state
- IPC listener not set up

**Solution:**
1. Check main process logs for `Broadcasting state`
2. Check preload logs for listener setup
3. Restart app

---

## 🔬 Advanced Debugging

### Trace Full Session Start Flow

**Expected sequence:**

1. **User clicks "Start Focus"**
   ```
   [App] ===== START SESSION CLICKED =====
   [Preload] startSession called
   ```

2. **IPC message to main process**
   ```
   [Main] IPC: session:start received
   ```

3. **Main process starts session**
   ```
   [Main] Starting session...
   [Main] Broadcasting state: AI=online...
   ```

4. **Renderer receives state**
   ```
   [Preload] Received session:state: {...}
   [App] Received session state: {...}
   ```

5. **View updates**
   ```
   [App] View set to active (in useEffect)
   ```

6. **Webcam starts**
   ```
   [Webcam] Requesting camera access...
   [Webcam] Camera access granted!
   ```

**If flow breaks at any point, check that step's logs.**

---

### Check WebSocket Connection

**In Dev Tools Console:**
```javascript
// Check if WebSocket is connected
console.log('WebSocket state:', window.focusGuard)
```

**Expected logs:**
```
[WS] Connected
[WS] Sending frame...
```

**If NOT connected:**
- Backend not running
- WebSocket URL wrong
- Connection refused

**Test manually:**
```bash
# Check backend
curl http://127.0.0.1:8000/health

# Test WebSocket (need wscat or similar)
wscat -c ws://127.0.0.1:8000/ws
```

---

## 📝 Log Reference

### Renderer Console (Dev Tools)

| Log | Meaning |
|-----|---------|
| `[App]` | React app logs |
| `[Preload]` | IPC bridge logs |
| `[Webcam]` | Camera capture logs |
| `[WS]` | WebSocket logs |

### Main Process (Terminal)

| Log | Meaning |
|-----|---------|
| `[Main]` | Electron main process |
| `[Python]` | Python backend output |
| `[Tray]` | Menu bar tray logs |
| `[Overlay]` | Edge glow overlay logs |

### Backend (Separate Terminal)

| Log | Meaning |
|-----|---------|
| `[VisionAgentsDetector]` | Vision Agents init |
| `[Hybrid]` | WebSocket server logs |
| `INFO:` | Uvicorn server logs |

---

## 🆘 Emergency Reset

If nothing works, full reset:

```bash
# Kill everything
pkill -9 -f "electron-vite"
pkill -9 -f "main_hybrid.py"
lsof -ti:8000 | xargs kill -9

# Reset camera permission
tccutil reset Camera com.github.Electron

# Clear Electron cache
rm -rf ~/Library/Application\ Support/focusguard-ai

# Start fresh
npm run start:all:hybrid
```

---

## ✅ Success Indicators

**Everything working when you see:**

### Dev Tools Console:
```
[App] Current view: active
[Preload] Received session:state: {mode: "work", remainingSeconds: 1500, ...}
[Webcam] Camera access granted!
[Webcam] Capturing at 1 FPS
[WS] Connected
```

### Debug Panel:
```
View: active
AI: online
Camera: granted
Session: ACTIVE
```

### Terminal:
```
[Main] IPC: session:start received
[Main] Session started
[Main] Broadcasting state: AI=online, useRealBackend=true
```

### Backend:
```
[Hybrid] Electron client connected
[Hybrid] Frame processed successfully
```

---

**Use this guide to trace exactly what's happening! 🔍**

**The debug panel + console logs will show you where the issue is.**
