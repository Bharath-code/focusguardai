"""
FocusGuard.ai — Vision Agents Mode (HYBRID BRIDGE)

Simpler approach: Keep Electron's existing WebSocket frame sending,
but use Vision Agents + PhoneDetectionProcessor for actual detection.

Architecture:
1. Electron sends frames via WebSocket (existing code)
2. This bridge receives frames and passes to PhoneDetectionProcessor
3. PhoneDetectionProcessor uses Vision Agents event system
4. Events are forwarded back to Electron via WebSocket

This avoids WebRTC complexity while still using Vision Agents framework.

Usage:
   uv run python main_hybrid.py

Requires: STREAM_API_KEY, STREAM_API_SECRET, GOOGLE_API_KEY in .env
(But only for Vision Agents initialization, not for video transport)
"""

import asyncio
import base64
import json
import os
import time
from contextlib import asynccontextmanager
from typing import Optional

import cv2
import numpy as np
from dotenv import load_dotenv
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
import uvicorn

load_dotenv()


class SessionMetrics:
    """Tracks per-session detection metrics."""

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


class VisionAgentsDetector:
    """
    Vision Agents-powered detector using PhoneDetectionProcessor.
    Receives frames via WebSocket, processes through Vision Agents pipeline.
    """

    def __init__(self):
        print("[VisionAgentsDetector] Initializing PhoneDetectionProcessor...")
        from processors import PhoneDetectionProcessor, FocusStateEvent
        
        self.processor = PhoneDetectionProcessor(
            model_path="yolo11n.pt",
            fps=1,
            phone_conf=0.25,  # Lowered from 0.35 for better detection
            person_conf=0.25,  # Lowered from 0.40 for better detection
            away_threshold=3.0,
        )
        
        self.mode = "work"
        self.metrics = SessionMetrics()
        self.last_event: Optional[FocusStateEvent] = None
        self.event_queue = asyncio.Queue()
        
        # Warm up model
        print("[VisionAgentsDetector] Warming up YOLO model...")
        dummy = np.zeros((480, 640, 3), dtype=np.uint8)
        self._process_frame(dummy)
        print("[VisionAgentsDetector] Ready")

    def set_mode(self, mode: str) -> None:
        """Switch between work and break mode."""
        self.mode = mode
        self.processor.set_mode(mode)
        print(f"[VisionAgentsDetector] Mode changed to: {mode}")

    def _process_frame(self, frame: np.ndarray) -> dict:
        """Process a single frame through the processor."""
        from processors import FocusStateEvent
        
        # Use processor's internal detection logic
        if frame.shape[:2] != (480, 640):
            frame = cv2.resize(frame, (640, 480))

        # Run YOLO detection (mimicking processor's _on_frame logic)
        if self.processor._model is None:
            return {
                "status": "FOCUSED",
                "reason": None,
                "confidence": 0.9,
                "score_delta": 1
            }

        results = self.processor._model.predict(
            frame,
            conf=0.30,
            verbose=False,
            classes=[self.processor.PHONE_CLASS_ID, self.processor.PERSON_CLASS_ID],
            device=self.processor.device,
        )

        phone_detected = False
        phone_confidence = 0.0
        person_detected = False
        person_confidence = 0.0

        print(f"[VisionAgents] 🔍 Frame processed, mode={self.mode}")
        if results and len(results) > 0:
            boxes = results[0].boxes
            if boxes is not None:
                print(f"[VisionAgents] 📦 Found {len(boxes)} object(s)")
                for box in boxes:
                    cls_id = int(box.cls[0])
                    conf = float(box.conf[0])
                    print(f"[VisionAgents]   - Class {cls_id}, Conf: {conf:.2f}")
                    if cls_id == self.processor.PHONE_CLASS_ID and conf >= self.processor.phone_conf:
                        phone_detected = True
                        phone_confidence = max(phone_confidence, conf)
                        print(f"[VisionAgents]   📱 PHONE! conf={conf:.2f}")
                    if cls_id == self.processor.PERSON_CLASS_ID and conf >= self.processor.person_conf:
                        person_detected = True
                        person_confidence = max(person_confidence, conf)
                        print(f"[VisionAgents]   👤 PERSON! conf={conf:.2f}")
            else:
                print("[VisionAgents] ⚠️ No boxes")
        else:
            print("[VisionAgents] ⚠️ No results")

        now = time.time()
        if person_detected:
            self.processor._last_person_seen = now
        time_since_person = now - self.processor._last_person_seen

        # Map to focus state (same logic as processor's _map_state)
        if self.mode == "work":
            if phone_detected:
                event = FocusStateEvent(
                    status="DISTRACTED",
                    reason="phone",
                    confidence=phone_confidence,
                    score_delta=-5,
                    frame_number=self.processor._frame_count,
                )
            elif time_since_person > self.processor.away_threshold:
                event = FocusStateEvent(
                    status="AWAY",
                    reason="no_face",
                    confidence=0.95,
                    score_delta=0,
                    frame_number=self.processor._frame_count,
                )
            else:
                event = FocusStateEvent(
                    status="FOCUSED",
                    confidence=person_confidence if person_detected else 0.9,
                    score_delta=1,
                    frame_number=self.processor._frame_count,
                )
        else:  # break mode
            if person_detected:
                event = FocusStateEvent(
                    status="FACE_DETECTED",
                    reason="screen_staring",
                    confidence=person_confidence,
                    score_delta=-2,
                    frame_number=self.processor._frame_count,
                )
            else:
                event = FocusStateEvent(
                    status="FOCUSED",
                    confidence=0.9,
                    score_delta=0,
                    frame_number=self.processor._frame_count,
                )

        self.last_event = event
        self.processor._frame_count += 1

        # Send event through Vision Agents event system (if available)
        if hasattr(self.processor, '_events') and self.processor._events is not None:
            try:
                self.processor._events.send(event)
                print(f"[VisionAgents] ✅ Event sent to VA: {event.status}")
            except Exception as e:
                print(f"[VisionAgents] ❌ Event send error: {e}")

        print(f"[VisionAgents] 🎯 STATUS: {event.status}, delta={event.score_delta}")
        return {
            "status": event.status,
            "reason": event.reason,
            "confidence": event.confidence,
            "score_delta": event.score_delta
        }

    async def process_frame_async(self, frame: np.ndarray) -> dict:
        """Process frame asynchronously with metrics."""
        t0 = time.time()
        
        # Run in thread pool to avoid blocking
        loop = asyncio.get_event_loop()
        result = await loop.run_in_executor(
            None,
            self._process_frame,
            frame
        )
        
        latency_ms = (time.time() - t0) * 1000
        self.metrics.record(result["status"], latency_ms)
        
        return result


# FastAPI app
app = FastAPI(
    title="FocusGuard.ai Vision Agents (Hybrid)",
    description="Vision Agents-powered detection with WebSocket frame transport"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

detector: Optional[VisionAgentsDetector] = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initialize detector on startup."""
    global detector
    detector = VisionAgentsDetector()
    yield
    # Cleanup on shutdown
    if detector:
        del detector


app.router.lifespan_context = lifespan


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "mode": "vision_agents_hybrid",
        "model_loaded": detector is not None,
        "vision_agents": True
    }


@app.get("/ready")
async def ready():
    return {
        "status": "ready" if detector is not None else "not_ready"
    }


@app.get("/metrics")
async def get_metrics():
    if detector is None:
        return {"error": "Detector not initialized"}
    return detector.metrics.to_dict()


@app.post("/session/mode")
async def set_mode(mode: str):
    """Set session mode: 'work' or 'break'"""
    if detector is None:
        return {"error": "Detector not ready"}
    
    if mode not in ["work", "break"]:
        return {"error": "Mode must be 'work' or 'break'"}
    
    detector.set_mode(mode)
    return {"status": "mode_updated", "mode": mode}


@app.websocket("/ws")
async def websocket_endpoint(ws: WebSocket):
    """
    Main WebSocket endpoint for frame processing.
    Electron sends frames, receives focus state responses.
    """
    await ws.accept()
    print("[Hybrid] ✅ Electron client connected")
    client_id = id(ws)

    try:
        while True:
            raw = await ws.receive_text()
            data = json.loads(raw)
            
            image_b64 = data.get("image", "")
            mode = data.get("mode", "work")
            
            if not image_b64:
                continue

            # Update mode if changed
            if detector and mode != detector.mode:
                detector.set_mode(mode)

            # Decode frame
            try:
                img_bytes = base64.b64decode(image_b64)
                nparr = np.frombuffer(img_bytes, np.uint8)
                frame = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
                if frame is None:
                    print(f"[Hybrid] ⚠️  Frame decode failed")
                    continue
                if frame.shape[:2] != (480, 640):
                    frame = cv2.resize(frame, (640, 480))
            except Exception as e:
                print(f"[Hybrid] ❌ Frame decode error: {e}")
                continue

            if detector is None:
                continue

            # Process frame through Vision Agents detector
            result = await detector.process_frame_async(frame)

            # Log detection results for every frame initially, then every 10th
            if detector.metrics.frames_processed <= 5 or detector.metrics.frames_processed % 10 == 0:
                print(f"[Hybrid] 📊 Frame #{detector.metrics.frames_processed}: {result['status']} (total: {detector.metrics.detections})")
            else:
                print(f"[Hybrid] ↩️  Sending result: {result['status']}")

            await ws.send_text(json.dumps(result))

    except WebSocketDisconnect:
        print(f"[Hybrid] ❌ Electron client {client_id} disconnected")
    except Exception as e:
        print(f"[Hybrid] ❌ WebSocket error: {e}")


def main():
    """
    Run Vision Agents Hybrid server.
    """
    print("=" * 60)
    print("FocusGuard.ai — Vision Agents Mode (HYBRID)")
    print("=" * 60)
    print()
    print("Architecture:")
    print("  Electron → WebSocket → Vision Agents Processor → Events")
    print()
    print("This uses Vision Agents framework with PhoneDetectionProcessor,")
    print("but keeps your existing WebSocket frame transport (no WebRTC).")
    print()
    print("API Endpoints:")
    print("  GET  /health     — Health check")
    print("  GET  /ready      — Readiness check")
    print("  GET  /metrics    — Session metrics")
    print("  POST /session/mode — Set work/break mode")
    print("  WS   /ws         — Frame processing WebSocket")
    print()
    print("Note: Uses Vision Agents PhoneDetectionProcessor internally")
    print("      Events are sent through Vision Agents event system")
    print("=" * 60)

    # Check API keys (optional for hybrid mode)
    if os.getenv("STREAM_API_KEY"):
        print("\n✅ Stream API key found — full Vision Agents available")
    else:
        print("\n⚠️  No Stream API key — running in local Vision Agents mode")
        print("   (PhoneDetectionProcessor works without Stream for detection)")

    print("\n🚀 Starting server on ws://127.0.0.1:8000/ws\n")

    uvicorn.run(app, host="127.0.0.1", port=8000, log_level="info")


if __name__ == "__main__":
    main()
