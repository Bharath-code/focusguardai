"""
FocusGuard.ai — AI Backend

Two modes of operation:

1. AGENT MODE (with Stream API keys):
   Uses Vision-Agents SDK with getstream.Edge(), Gemini Realtime LLM,
   and our custom PhoneDetectionProcessor. Full real-time video AI.

   Requires: STREAM_API_KEY, STREAM_API_SECRET, GOOGLE_API_KEY in .env

2. LOCAL MODE (no API keys needed):
   Uses YOLO directly via our PhoneDetectionProcessor's detection logic
   through a FastAPI WebSocket. Electron sends frames, backend returns
   focus state. 100% local, no cloud.

Usage:
   # Agent mode (full Vision-Agents):
   uv run python main.py agent

   # Local mode (WebSocket + YOLO only):
   uv run python main.py local
"""

import base64
import json
import sys
import time
from contextlib import asynccontextmanager
from typing import Optional

import cv2
import numpy as np
from dotenv import load_dotenv
from ultralytics import YOLO  # type: ignore[attr-defined]

load_dotenv()


# ── Agent Mode ─────────────────────────────────────────────────────────── #


def run_agent_mode():
    """
    Full Vision-Agents mode using GetStream Edge + Gemini Realtime.

    The agent joins a Stream video call, processes video frames with
    our custom PhoneDetectionProcessor (YOLO), and uses Gemini for
    intelligent scene understanding.
    """
    from vision_agents.core import Agent, AgentLauncher, User, Runner
    from vision_agents.plugins import getstream, gemini
    from processors import PhoneDetectionProcessor

    phone_processor = PhoneDetectionProcessor(
        model_path="yolo11n.pt",
        fps=1,
        phone_conf=0.35,
        person_conf=0.40,
        away_threshold=3.0,
    )

    async def create_agent(**kwargs) -> Agent:
        return Agent(
            edge=getstream.Edge(),
            agent_user=User(name="FocusGuard AI", id="focusguard-agent"),
            instructions="""You are FocusGuard AI, a focus coaching assistant.

Your job is to monitor the user during their Pomodoro focus sessions and
provide brief, supportive coaching when they get distracted.

Behaviors:
- When you detect a phone in frame, say: "Phone detected. Put it down."
- When the user returns to focus after a distraction, say: "Nice recovery."
- After 10 minutes of unbroken focus, say: "Great focus. Keep going."
- During breaks, if the user stares at the screen, say: "Rest your eyes. Look away."
- Keep messages SHORT (under 10 words). Don't be preachy.
- Be encouraging, not judgmental.
""",
            llm=gemini.Realtime(fps=1),
            processors=[phone_processor],
        )

    async def join_call(agent: Agent, call_type: str, call_id: str, **kwargs) -> None:
        call = await agent.create_call(call_type, call_id)
        async with agent.join(call):
            # Agent stays in the call, processing video frames
            # PhoneDetectionProcessor emits FocusStateEvent on each frame
            await agent.simple_response(
                "I'm FocusGuard AI. I'll watch for distractions during your focus session."
            )
            await agent.finish()

    print("[FocusGuard] Starting in AGENT mode (Vision-Agents + GetStream + Gemini)")
    print(
        "[FocusGuard] Make sure STREAM_API_KEY, STREAM_API_SECRET, GOOGLE_API_KEY are set in .env"
    )
    Runner(
        AgentLauncher(
            create_agent=create_agent,
            join_call=join_call,
            max_concurrent_sessions=5,
            max_session_duration_seconds=3600,
        )
    ).cli()


# ── Local Mode ─────────────────────────────────────────────────────────── #


class SessionMetrics:
    """Tracks per-session detection metrics for observability."""

    def __init__(self):
        self.frames_processed: int = 0
        self.detections: dict[str, int] = {
            "FOCUSED": 0,
            "DISTRACTED": 0,
            "AWAY": 0,
            "FACE_DETECTED": 0,
        }
        self.start_time: float = time.time()
        self.avg_latency_ms: float = 0.0
        self._latency_sum: float = 0.0

    def record(self, status: str, latency_ms: float) -> None:
        self.frames_processed += 1
        if status in self.detections:
            self.detections[status] += 1
        self._latency_sum += latency_ms
        self.avg_latency_ms = self._latency_sum / self.frames_processed

    def to_dict(self) -> dict:
        return {
            "frames_processed": self.frames_processed,
            "detections": self.detections,
            "avg_latency_ms": round(self.avg_latency_ms, 2),
            "uptime_seconds": round(time.time() - self.start_time, 1),
        }


class LocalDetector:
    """
    Standalone YOLO detector for local mode (no Stream/Gemini needed).
    Same detection logic as PhoneDetectionProcessor but runs directly.
    """

    PHONE_CLASS_ID = 67
    PERSON_CLASS_ID = 0

    def __init__(self):
        print("[LocalDetector] Loading YOLO model...")
        self.model = YOLO("yolo11n.pt")
        # Warm up
        dummy = np.zeros((480, 640, 3), dtype=np.uint8)
        self.model.predict(dummy, verbose=False)
        print("[LocalDetector] YOLO model ready")

        self.last_person_seen = time.time()
        self.frame_count = 0

    def detect(self, frame: np.ndarray, mode: str = "work") -> dict:
        self.frame_count += 1

        results = self.model.predict(
            frame,
            conf=0.30,
            verbose=False,
            classes=[self.PHONE_CLASS_ID, self.PERSON_CLASS_ID],
        )

        phone_detected = False
        phone_conf = 0.0
        person_detected = False
        person_conf = 0.0

        if results and len(results) > 0 and results[0].boxes is not None:
            for box in results[0].boxes:
                cls_id = int(box.cls[0])
                conf = float(box.conf[0])
                if cls_id == self.PHONE_CLASS_ID and conf >= 0.35:
                    phone_detected = True
                    phone_conf = max(phone_conf, conf)
                if cls_id == self.PERSON_CLASS_ID and conf >= 0.40:
                    person_detected = True
                    person_conf = max(person_conf, conf)

        now = time.time()
        if person_detected:
            self.last_person_seen = now
        time_away = now - self.last_person_seen

        if mode == "work":
            if phone_detected:
                return {
                    "status": "DISTRACTED",
                    "reason": "phone",
                    "confidence": float(f"{phone_conf:.2f}"),
                    "score_delta": -5,
                }
            if time_away > 3.0:
                return {
                    "status": "AWAY",
                    "reason": "no_face",
                    "confidence": 0.95,
                    "score_delta": 0,
                }
            return {
                "status": "FOCUSED",
                "reason": None,
                "confidence": float(f"{(person_conf if person_detected else 0.9):.2f}"),
                "score_delta": 1,
            }
        else:
            if person_detected:
                return {
                    "status": "FACE_DETECTED",
                    "reason": "screen_staring",
                    "confidence": float(f"{person_conf:.2f}"),
                    "score_delta": -2,
                }
            return {
                "status": "FOCUSED",
                "reason": None,
                "confidence": 0.9,
                "score_delta": 0,
            }


def run_local_mode():
    """
    Local-only mode: FastAPI WebSocket server with YOLO.
    No Stream API keys needed. Electron sends frames, backend returns state.
    """
    from fastapi import FastAPI, WebSocket, WebSocketDisconnect
    import uvicorn

    detector: Optional[LocalDetector] = None

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        nonlocal detector
        detector = LocalDetector()
        yield

    app = FastAPI(title="FocusGuard.ai Local Backend", lifespan=lifespan)

    metrics = SessionMetrics()

    @app.get("/health")
    async def health():
        return {"status": "ok", "mode": "local", "model_loaded": detector is not None}

    @app.get("/ready")
    async def ready():
        return {"status": "ready" if detector is not None else "not_ready"}

    @app.get("/metrics")
    async def get_metrics():
        return metrics.to_dict()

    @app.websocket("/ws")
    async def ws_endpoint(ws: WebSocket):
        await ws.accept()
        print("[Local] Electron client connected")
        try:
            while True:
                raw = await ws.receive_text()
                data = json.loads(raw)
                image_b64 = data.get("image", "")
                mode = data.get("mode", "work")

                if not image_b64:
                    continue

                try:
                    img_bytes = base64.b64decode(image_b64)
                    nparr = np.frombuffer(img_bytes, np.uint8)
                    frame = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
                    if frame is None:
                        continue
                    if frame.shape[:2] != (480, 640):
                        frame = cv2.resize(frame, (640, 480))
                except Exception as e:
                    print(f"[Local] Frame decode error: {e}")
                    continue

                if detector is None:
                    continue

                t0 = time.time()
                result = detector.detect(frame, mode)
                latency_ms = (time.time() - t0) * 1000
                metrics.record(result["status"], latency_ms)

                await ws.send_text(json.dumps(result))

        except WebSocketDisconnect:
            print("[Local] Electron client disconnected")

    print("[FocusGuard] Starting in LOCAL mode (YOLO only, no API keys needed)")
    print("[FocusGuard] WebSocket: ws://127.0.0.1:8000/ws")
    uvicorn.run(app, host="127.0.0.1", port=8000, log_level="info")


# ── Entry Point ────────────────────────────────────────────────────────── #


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "local"

    if mode == "agent":
        run_agent_mode()
    elif mode == "local":
        run_local_mode()
    else:
        print(f"Unknown mode: {mode}")
        print("Usage: python main.py [agent|local]")
        print("  agent — Full Vision-Agents SDK with Stream + Gemini")
        print("  local — YOLO-only WebSocket server (no API keys)")
        sys.exit(1)
