# FocusGuard.ai — Refined PRD (Hackathon Edition)

> **One-liner:** A macOS menu bar AI that watches your webcam to detect distractions during Pomodoro sessions—and coaches you back to focus in real-time.

---

## 1. Problem Statement

**When** knowledge workers sit down for focused work, **they want to** eliminate distractions and maintain deep focus, **so they can** ship meaningful output without losing hours to phone checking and context switching.

### Why Current Solutions Fail

| Incumbent | What They Do | What They Miss |
|---|---|---|
| Forest / Flora | Gamified timer | No awareness of actual behavior |
| Freedom / Cold Turkey | Website/app blocking | Can't detect physical distractions (phone pickup) |
| Centered | App tracking + coach | Subscription-heavy, cloud-dependent |
| Be Focused | Basic Pomodoro | No intelligence at all |

**The gap:** No tool uses **real-time computer vision** to understand physical behavior. They block URLs; we detect the moment you reach for your phone.

---

## 2. Product Vision

FocusGuard.ai is a **macOS menu bar application** that uses **GetStream Vision-Agents SDK** for real-time computer vision to:

1. **Detect physical distractions** (phone in hand, looking away) during work sessions
2. **Enforce eye wellness** (detect screen-staring during breaks)
3. **Score and visualize focus quality** per session

All processing runs **100% locally**. No frames stored, no cloud transmission, no account required.

### Architecture

```
┌─────────────────────────────────────────────┐
│           Electron (Menu Bar App)            │
│  ┌───────────┐  ┌──────────┐  ┌───────────┐ │
│  │  React UI │  │  Timer   │  │  Webcam   │ │
│  │  (Renderer)│  │  Engine  │  │  Capture  │ │
│  └─────┬─────┘  └────┬─────┘  └─────┬─────┘ │
│        │             │              │        │
│        └──────┬──────┘──────────────┘        │
│               │                              │
│        ┌──────▼──────┐                       │
│        │ Main Process │ ← Notifications/TTS  │
│        └──────┬──────┘                       │
└───────────────┼──────────────────────────────┘
                │ WebSocket (localhost:8000)
┌───────────────▼──────────────────────────────┐
│           Python FastAPI Backend              │
│  ┌──────────┐  ┌──────────────┐  ┌────────┐ │
│  │  OpenCV   │  │ Vision-Agents│  │ Status │ │
│  │  Resize   │→ │  SDK (detect)│→ │ Mapper │ │
│  └──────────┘  └──────────────┘  └────────┘ │
└──────────────────────────────────────────────┘
```

---

## 3. Target User

**Primary:** Software developers, students, and remote workers on macOS who:
- Already use or know about the Pomodoro technique
- Recognize they have a phone-checking habit
- Care about privacy (won't use cloud-based monitoring)

**Hackathon persona:** "Dev with a phone addiction who wants self-accountability without surveillance."

---

## 4. Hackathon MVP Scope

### ✅ IN (Must Ship)

| # | Feature | Why It's In |
|---|---|---|
| 1 | **Pomodoro Timer** (25m work / 5m break, auto-loop) | Core loop. Without it, no context for detection. |
| 2 | **Phone Detection** via Vision-Agents SDK | The hero feature. This IS the demo. |
| 3 | **Face Presence Detection** (AWAY during work, FACE_DETECTED during break) | Shows multi-modal intelligence. |
| 4 | **Native macOS Notifications** | Immediate, non-intrusive feedback loop. |
| 5 | **TTS Voice Coaching** | "Put your phone down." / "Great focus, 15 minutes strong." / "Look away from the screen, rest your eyes." — makes it feel alive. |
| 6 | **Focus Score** (0–100 per session) | Quantifies the session. Makes it shareable. Demo gold. |
| 7 | **Session Debrief Screen** | Post-session summary: score, distraction count, timeline. Visual climax of the demo. |
| 8 | **Ambient Edge Glow** (green → yellow → red) | Screen-edge color shift based on focus state. Visually stunning in demo. |
| 9 | **Menu Bar Status Icon** (🟢 focused / 🔴 distracted / 🟡 break) | Persistent system tray presence. |
| 10 | **Sound Toggle** | Respect user context (meetings, libraries). |

### ❌ OUT (Do Not Build)

| Feature | Why It's Out |
|---|---|
| Authentication / accounts | Zero value for hackathon; adds complexity |
| Analytics dashboard / history | Requires persistence; post-hackathon work |
| Cloud sync | Contradicts privacy angle |
| Website blocking | Different feature entirely; scope creep |
| Multi-platform (Windows/Linux) | macOS-only for Electron + native integration |
| Team/social features | Post-hackathon differentiation layer |
| Settings/preferences UI | Hardcode sensible defaults |

---

## 5. User Stories (Gherkin)

### Core Loop

```gherkin
Feature: Pomodoro Focus Session

  Scenario: Start a focus session
    Given the app is installed and in the menu bar
    When the user clicks "Start Focus"
    Then a 25-minute work timer begins
    And the webcam activates
    And the menu bar icon turns green (FOCUSED)
    And the ambient edge glow turns green

  Scenario: Detect phone distraction
    Given a work session is active
    When Vision-Agents detects a cell phone in frame
    Then status changes to DISTRACTED
    And the ambient glow shifts to red
    And a native notification appears: "Phone detected — stay focused"
    And TTS plays a coaching message
    And the focus score decreases

  Scenario: Detect user away from desk
    Given a work session is active
    When no face is detected for 3+ seconds
    Then status changes to AWAY
    And the ambient glow shifts to yellow
    And focus score pauses (no penalty, no gain)

  Scenario: Return to focused state
    Given status was DISTRACTED or AWAY
    When face is present AND no phone detected
    Then status returns to FOCUSED
    And ambient glow transitions back to green
    And TTS plays encouragement after 60s sustained focus

  Scenario: Work timer completes
    Given 25 minutes have elapsed
    When the work timer ends
    Then a 5-minute break begins
    And the menu bar icon changes to break indicator
    And TTS says "Time for a break. Look away from the screen."

  Scenario: Break eye protection
    Given a break session is active
    When Vision-Agents detects face oriented toward screen
    Then status changes to FACE_DETECTED
    And notification: "Rest your eyes — look at something 20ft away"

  Scenario: Session debrief
    Given a work session has completed (or user clicks Stop)
    When the session ends
    Then the debrief screen appears with:
      | Focus Score (0-100)           |
      | Total distraction events      |
      | Longest unbroken focus streak  |
      | Timeline visualization         |
```

### Edge Cases

```gherkin
  Scenario: AI engine offline
    Given the Python backend fails to start
    When the user opens the app
    Then the UI shows "AI Offline" with retry button
    And the timer still works (degraded mode)

  Scenario: Camera permission denied
    Given macOS camera access is denied
    When the user starts a session
    Then a prompt guides them to System Settings > Privacy

  Scenario: WebSocket disconnects mid-session
    Given a session is active
    When the WebSocket drops
    Then Electron retries connection every 2 seconds
    And status shows "Reconnecting..."
    And the timer continues
```

---

## 6. User Flows

### Flow 1: First Launch
```
Menu bar icon appears → Click → Dropdown opens →
"Start Focus" button → macOS camera permission prompt →
Permission granted → Timer starts → Webcam activates →
Edge glow appears green → AI processing begins
```

### Flow 2: Distraction Event
```
Frame sent via WebSocket (1 FPS) →
Vision-Agents detects "cell phone" →
Backend returns {status: DISTRACTED, reason: "phone"} →
Focus score decreases by penalty →
Edge glow transitions green → red →
Native notification fires →
TTS: "Put your phone down, you've got 12 minutes left" →
Phone removed from frame →
Backend returns {status: FOCUSED} →
Edge glow transitions red → green
```

### Flow 3: Session Complete
```
25 minutes elapsed → Work ends →
Debrief screen slides in →
Shows: Score 82/100, 2 distractions, 18min longest streak →
"Start Break" auto-triggers after 5s →
Break mode: detects screen staring →
Break ends → New work session auto-starts
```

---

## 7. UI/UX Specification

### 7.1 Menu Bar Dropdown (Primary Interface)

```
┌──────────────────────────────┐
│  🧠 FocusGuard.ai           │
│                              │
│     ┌──────────────┐         │
│     │   22:47      │         │
│     │   FOCUSED    │         │
│     └──────────────┘         │
│                              │
│  Score: ████████░░ 82        │
│                              │
│  ┌────────────────────────┐  │
│  │     Stop Session       │  │
│  └────────────────────────┘  │
│                              │
│  🔊 Sound  ●                 │
│  🤖 AI Online                │
│                              │
└──────────────────────────────┘
```

**Design tokens:**
- Background: `#0a0a0a` (near-black)
- Accent focused: `#22c55e` (green-500)
- Accent distracted: `#ef4444` (red-500)
- Accent break: `#3b82f6` (blue-500)
- Accent away: `#eab308` (yellow-500)
- Font: Inter / SF Pro (system)
- Border radius: 12px
- Subtle glassmorphism blur on dropdown

### 7.2 Ambient Edge Glow

A 2-4px glow along the screen edges (all 4 sides) that reflects focus state:
- **Green pulse**: Focused — slow, calming pulse
- **Red pulse**: Distracted — faster, urgent pulse
- **Yellow static**: Away — dim, static
- **Blue breathe**: Break — slow breathing animation

Implementation: Transparent, always-on-top, click-through Electron BrowserWindow covering screen edges.

### 7.3 Session Debrief Screen

```
┌──────────────────────────────────────┐
│         Session Complete             │
│                                      │
│            🏆 82                     │
│         Focus Score                  │
│                                      │
│  ┌──────────────────────────────┐    │
│  │  ▓▓▓▓▓░▓▓▓▓▓▓▓▓▓░▓▓▓▓▓▓▓▓  │    │
│  │  0    5    10   15   20  25  │    │
│  └──────────────────────────────┘    │
│         ▲ distractions               │
│                                      │
│  Distractions:  2                    │
│  Longest Streak: 18m 23s             │
│  Away Time:      1m 12s              │
│                                      │
│  ┌────────────────────────────────┐  │
│  │       Start Break (5:00)       │  │
│  └────────────────────────────────┘  │
└──────────────────────────────────────┘
```

---

## 8. Technical Architecture

### Frontend Stack
| Component | Technology |
|---|---|
| Runtime | Electron (Main + Renderer) |
| UI | React 18+ |
| Styling | TailwindCSS |
| Notifications | node-notifier (native macOS) |
| TTS | macOS `say` command via child_process |
| Edge glow | Transparent BrowserWindow overlay |

### Backend Stack
| Component | Technology |
|---|---|
| Runtime | Python 3.10+ |
| Framework | FastAPI + Uvicorn |
| AI | Vision-Agents SDK (GetStream) |
| Image processing | OpenCV (resize only) |
| Communication | WebSocket (ws://127.0.0.1:8000/ws) |

### Processing Pipeline

```
1. Renderer captures webcam frame (HTMLMediaDevices)
2. Resize client-side to 640×480
3. Encode as Base64 JPEG
4. Send via WebSocket with mode context: {image, mode}
5. FastAPI receives → decode → cv2.resize (safety)
6. Pass to Vision-Agents SDK
7. Parse detection output:
   - Work mode: phone detected → DISTRACTED
   - Work mode: no face 3s+ → AWAY
   - Break mode: face toward screen → FACE_DETECTED
   - Otherwise → FOCUSED
8. Return JSON: {status, reason, score_delta}
9. Electron updates UI + triggers notification/TTS
```

---

## 9. API Specification

### WebSocket Endpoint: `ws://127.0.0.1:8000/ws`

**Client → Server**
```json
{
  "image": "<base64_jpeg>",
  "mode": "work" | "break",
  "session_elapsed_seconds": 742
}
```

**Server → Client**
```json
{
  "status": "FOCUSED" | "DISTRACTED" | "AWAY" | "FACE_DETECTED",
  "reason": "phone" | "no_face" | "screen_staring" | null,
  "confidence": 0.87,
  "score_delta": -5
}
```

`score_delta` rules:
- FOCUSED frame: `+1`
- DISTRACTED frame: `-5`
- AWAY frame: `0` (no penalty)
- FACE_DETECTED (break): `-2`

Final score = `clamp(0, 100, accumulated_deltas / max_possible * 100)`

---

## 10. Focus Score Algorithm

```python
class FocusScorer:
    def __init__(self, session_duration_seconds=1500):
        self.total_frames = session_duration_seconds  # 1 FPS
        self.focused_frames = 0
        self.distracted_events = 0  # unique events, not frames
        self.longest_streak = 0
        self.current_streak = 0

    def record(self, status):
        if status == "FOCUSED":
            self.focused_frames += 1
            self.current_streak += 1
            self.longest_streak = max(self.longest_streak, self.current_streak)
        elif status == "DISTRACTED":
            self.distracted_events += 1
            self.current_streak = 0
        # AWAY: streak pauses but doesn't reset

    @property
    def score(self):
        base = (self.focused_frames / max(self.total_frames, 1)) * 100
        penalty = self.distracted_events * 3
        return int(max(0, min(100, base - penalty)))
```

---

## 11. TTS Coaching Messages

### Work Mode
| Trigger | Message |
|---|---|
| Phone detected | "Phone detected. Put it down, you've got {remaining} minutes left." |
| Phone detected (repeat) | "That's your phone again. You can do this." |
| 60s sustained focus after distraction | "Nice recovery. Stay in the zone." |
| 10 min unbroken focus | "Ten minutes of solid focus. Keep going." |
| 5 min remaining | "Five minutes left. Strong finish." |

### Break Mode
| Trigger | Message |
|---|---|
| Break starts | "Break time. Step away from the screen." |
| Screen staring during break | "Your eyes need rest. Look at something twenty feet away." |
| Break ending | "Break's almost over. Ready to focus?" |

---

## 12. Data Model (In-Memory Only)

```typescript
interface Session {
  id: string;
  startTime: Date;
  mode: 'work' | 'break';
  remainingSeconds: number;
  soundEnabled: boolean;
  focusScore: FocusScore;
  events: DetectionEvent[];
}

interface FocusScore {
  current: number;          // 0-100
  focusedFrames: number;
  distractedEvents: number;
  longestStreak: number;    // seconds
  currentStreak: number;    // seconds
}

interface DetectionEvent {
  timestamp: Date;
  status: 'FOCUSED' | 'DISTRACTED' | 'AWAY' | 'FACE_DETECTED';
  reason: string | null;
  confidence: number;
}
```

All data cleared on app quit. No persistence. No database.

---

## 13. Security & Privacy

- ✅ All AI processing local (localhost WebSocket only)
- ✅ No frame storage — frames discarded after processing
- ✅ No cloud transmission — zero external network calls
- ✅ CORS locked to localhost origins
- ✅ Frame payload validation (max 500KB per frame)
- ✅ Rate limiting: 1 FPS max
- ✅ Camera permission via macOS native prompt
- ❌ No user accounts, no cookies, no tracking

---

## 14. Performance Targets

| Metric | Target |
|---|---|
| Frame processing latency | ≤ 800ms |
| End-to-end detection | ≤ 1.2s |
| Frame rate | 1 FPS |
| CPU usage (M1/M2) | < 40% |
| Memory (total app) | < 500MB |
| Electron cold start | < 3s |
| Python backend ready | < 5s |

---

## 15. Demo Script (3-Minute Hackathon Pitch)

```
0:00 — "Every knowledge worker fights the same enemy: their phone."
0:15 — Show menu bar → click → Start Focus Session
0:25 — Green glow appears. Timer running. "AI is watching."
0:35 — Pick up phone → RED glow → notification → TTS: "Phone detected"
0:50 — Put phone down → GREEN returns → "Nice recovery"
1:05 — Show Focus Score climbing in real-time
1:15 — "During breaks, it flips — detects if you're still staring at your screen"
1:30 — Break mode demo → screen stare → "Rest your eyes" notification
1:45 — Session ends → Debrief screen: Score 82, 2 distractions, 18min streak
2:00 — "100% local. No frames stored. No cloud. Privacy by architecture."
2:15 — "Built with GetStream Vision-Agents SDK for real-time CV"
2:30 — Architecture slide (if time)
2:45 — "FocusGuard.ai — your AI focus coach that runs on your machine."
```

---

## 16. Development Plan (Hackathon Sprint)

### Phase 1: Foundation (Hours 1–3)
- [ ] Scaffold Electron + React app
- [ ] Scaffold FastAPI backend
- [ ] WebSocket handshake between Electron ↔ FastAPI
- [ ] Basic webcam capture in renderer

### Phase 2: Core AI (Hours 3–6)
- [ ] Vision-Agents SDK integration
- [ ] Phone detection pipeline
- [ ] Face presence detection
- [ ] Status mapping logic (FOCUSED/DISTRACTED/AWAY/FACE_DETECTED)

### Phase 3: Timer + UI (Hours 6–9)
- [ ] Pomodoro timer engine (work/break auto-loop)
- [ ] Menu bar dropdown UI (dark, minimal, TailwindCSS)
- [ ] Menu bar icon status changes
- [ ] Native notifications (node-notifier)

### Phase 4: Differentiators (Hours 9–12)
- [ ] Focus Score algorithm
- [ ] Session debrief screen
- [ ] TTS coaching messages
- [ ] Ambient edge glow overlay

### Phase 5: Polish + Demo (Hours 12–14)
- [ ] Edge case handling (AI offline, camera denied, WebSocket reconnect)
- [ ] Demo script rehearsal
- [ ] README with architecture diagram + demo GIF

---

## 17. Risk Register

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Vision-Agents SDK setup issues | Medium | Critical | Pre-test SDK locally before hackathon. Have fallback to raw YOLO/OpenCV. |
| Phone detection accuracy | Medium | High | Test with multiple phone models, angles. Tune confidence threshold. |
| High CPU usage | Medium | Medium | Reduce to 0.5 FPS if needed. Resize frames smaller (320×240). |
| Electron + Python bundling | High | Medium | Run Python separately during demo. Bundle is post-hackathon. |
| Demo failure | Low | Critical | Pre-record backup demo video. |

---

## Final Scope Lock

✅ Pomodoro timer (25/5 auto-loop)
✅ Vision-Agents SDK phone + face detection
✅ Focus Score (0–100)
✅ Session debrief screen
✅ Ambient edge glow (green/yellow/red)
✅ TTS voice coaching
✅ Native macOS notifications
✅ 100% local processing

**No cloud. No auth. No analytics. No persistence.**
**Ship it. Demo it. Win it.**
