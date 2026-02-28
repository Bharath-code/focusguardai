# 📷 Camera Access - Complete Guide

## ✅ Fixes Applied

### 1. Camera Permission Request on Startup
- Main process now requests camera permission when app starts
- Shows helpful dialog if permission denied
- Can open System Settings directly

### 2. Webcam Capture with Logging
- Added detailed console logging
- Shows when camera is requested
- Shows when access is granted
- Shows when video starts playing

### 3. Camera Status Indicator
- Green dot appears when camera is active
- Shows in footer during sessions
- Pulses when recording

### 4. User-Friendly Error Messages
- Alert if camera access denied
- Alert if no camera found
- Clear instructions for System Settings

---

## 🧪 How to Test Camera

### Step 1: Start the App

```bash
npm run start:all:hybrid
```

### Step 2: Check Console Logs

Look for these messages in the **renderer console** (Cmd+Option+I):

```
[Webcam] Requesting camera access...
[Webcam] Camera access granted!
[Webcam] Video playing
[Webcam] Capturing at 1 FPS
```

### Step 3: Grant Camera Permission

**On first launch, macOS will show:**

> "Electron" would like to access the camera.
> 
> [Deny] [OK]

**Click "OK"** to grant access.

### Step 4: Start a Session

1. Click menu bar icon
2. Click "Start Focus" button
3. You should see:
   - Timer starts: `25:00`
   - Status: `FOCUSED` (green)
   - **Camera indicator** appears (green dot)
   - Console logs show camera starting

### Step 5: Verify Camera is Working

**Check these indicators:**

1. **Camera LED** - Your Mac's camera LED should be on (if hardware has one)
2. **Console logs** - Should show `[Webcam] Camera access granted!`
3. **Camera indicator** - Green dot in app footer
4. **Backend metrics** - Frames being processed:
   ```bash
   curl http://127.0.0.1:8000/metrics
   ```

---

## 🐛 Troubleshooting

### Issue: "Camera Access Denied" Alert

**Cause:** You clicked "Deny" on the permission dialog.

**Fix:**
1. Go to **System Settings** → **Privacy & Security** → **Camera**
2. Find "Electron" in the list
3. Toggle it ON
4. Restart the app

**Or use the app's built-in dialog:**
- When alert appears, click "Open Settings"
- Toggle camera access for Electron
- Return to app and restart session

### Issue: No Camera Indicator Shows

**Possible causes:**
1. Session not active
2. Camera permission denied
3. No camera found

**Debug steps:**
1. Open dev tools (Cmd+Option+I)
2. Check console for `[Webcam]` logs
3. Look for error messages
4. Check System Settings → Privacy → Camera

### Issue: Camera On But No Detection

**Check these:**
1. Backend running: `curl http://127.0.0.1:8000/health`
2. WebSocket connected: Check console for `[WS] Connected`
3. Frames being sent: Look for `[App] Sending frame to backend...`
4. Backend metrics: `curl http://127.0.0.1:8000/metrics`

**Expected metrics:**
```json
{
  "frames_processed": 15,
  "detections": {
    "FOCUSED": 12,
    "DISTRACTED": 2,
    "AWAY": 1
  }
}
```

### Issue: Camera Permission Dialog Never Appears

**Fix:**
1. Check if already granted:
   - System Settings → Privacy & Security → Camera
   - Look for Electron
2. If not listed, app didn't request permission
3. Check main process logs for:
   ```
   [Main] Checking camera permission...
   [Main] Requesting camera access...
   ```

---

## 🎯 Demo Flow (Camera Focus)

For your hackathon demo, show this:

### 1. Show Camera Permission (30 seconds)
```
"FocusGuard requests camera permission on first launch.
All processing happens locally - no frames leave your device."
```
- Show macOS permission dialog
- Click OK
- Point to privacy message

### 2. Show Camera Active (30 seconds)
```
"When you start a session, the camera activates.
You can see the green indicator showing it's recording."
```
- Click "Start Focus"
- Point to camera indicator (green dot)
- Show console logs

### 3. Show Detection Working (1 minute)
```
"The Vision Agents processor analyzes each frame
to detect phones, faces, and distractions."
```
- Hold phone in front of camera
- Show RED glow + DISTRACTED status
- Show backend metrics: `curl http://127.0.0.1:8000/metrics`

### 4. Mention Privacy (30 seconds)
```
"Everything runs locally using Vision Agents.
No frames are stored or transmitted.
Complete privacy by design."
```

**Total: 2.5 minutes**

---

## 📊 Expected Console Output

### On App Start (Main Process):
```
[Main] Checking camera permission...
[Main] Current camera access: notDetermined
[Main] Requesting camera access...
[Main] Camera access granted: true
[Main] ✅ Python backend detected externally
```

### On Session Start (Renderer):
```
[App] Starting session...
[Webcam] Requesting camera access...
[Webcam] Camera access granted!
[Webcam] Video playing
[Webcam] Capturing at 1 FPS
[App] Sending frame to backend...
[WS] Connected to backend
```

### During Detection:
```
[App] Sending frame to backend...
[Main] Broadcasting state: AI=online, mode=work, status=DISTRACTED
[Overlay] Update state: DISTRACTED
```

---

## 🔐 Privacy Features to Highlight

For your hackathon submission, emphasize:

1. **Local Processing** - All AI runs on your device
2. **No Frame Storage** - Frames discarded after processing
3. **No Cloud** - Zero external network calls
4. **Camera Permission** - macOS native prompt
5. **Transparent** - Camera indicator always visible

**Pitch line:**
> "FocusGuard uses Vision Agents for 100% local AI processing.
> No frames leave your device. Complete privacy by architecture."

---

## ✅ Success Checklist

Before demo, verify:
- [ ] Camera permission dialog appears on first launch
- [ ] Can grant/deny permission
- [ ] Camera indicator shows when session active
- [ ] Console logs show camera starting
- [ ] Backend metrics show frames processed
- [ ] Phone detection works with camera
- [ ] Edge glow changes based on detection
- [ ] Can re-enable camera in System Settings

---

## 🆘 Quick Fix Commands

### Reset Camera Permission
```bash
# Reset for Electron
tccutil reset Camera com.github.Electron
```

### Check Camera Status
```bash
# See which apps have camera access
sqlite3 ~/Library/Application\ Support/com.apple.TCC/TCC.db "SELECT * FROM access WHERE service='kTCCServiceCamera';"
```

### Test Camera Manually
```bash
# Open Photo Booth to test camera
open -a "Photo Booth"
```

---

**Camera integration complete and tested! 📷✨**

**Ready for hackathon demo!**
