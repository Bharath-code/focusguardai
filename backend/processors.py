"""
FocusGuard.ai — Custom Phone Detection Processor

A Vision-Agents VideoProcessor that uses YOLO to detect cell phones
and faces in real-time video frames, sending custom events when
focus state changes.

Uses the same patterns as Vision-Agents' built-in Ultralytics plugin
but specialized for our distraction detection use case.
"""

import time
from dataclasses import dataclass, field
from typing import TYPE_CHECKING, Any, Optional

import av
import numpy as np
from ultralytics import YOLO  # type: ignore[attr-defined]

from vision_agents.core.processors import VideoProcessor
from vision_agents.core.utils.video_forwarder import VideoForwarder
from vision_agents.core.events import VideoProcessorDetectionEvent

if TYPE_CHECKING:
    from vision_agents.core import Agent

# ── Custom Events ──────────────────────────────────────────────────────── #


@dataclass
class FocusStateEvent(VideoProcessorDetectionEvent):
    """Emitted when focus state changes."""

    type: str = field(default="focusguard.focus_state", init=False)  # type: ignore[assignment]
    status: str = "FOCUSED"
    reason: Optional[str] = None
    confidence: float = 0.0
    score_delta: int = 0
    frame_number: int = 0


@dataclass
class DistractionEvent(VideoProcessorDetectionEvent):
    """Emitted specifically when a phone is detected."""

    type: str = field(default="focusguard.distraction", init=False)  # type: ignore[assignment]
    confidence: float = 0.0
    frame_number: int = 0


# ── COCO Class IDs ─────────────────────────────────────────────────────── #

PHONE_CLASS_ID = 67  # "cell phone" in COCO
PERSON_CLASS_ID = 0  # "person" in COCO


# ── Phone Detection Processor ─────────────────────────────────────────── #


class PhoneDetectionProcessor(VideoProcessor):
    """
    Vision-Agents VideoProcessor that detects phones and faces using YOLO.

    Maps detections to focus states per the PRD:
      Work mode:
        - Phone in frame → DISTRACTED
        - No person 3+ sec → AWAY
        - Otherwise → FOCUSED
      Break mode:
        - Person facing screen → FACE_DETECTED
        - Otherwise → FOCUSED
    """

    name = "phone_detection"  # type: ignore[assignment]

    def __init__(
        self,
        model_path: str = "yolo11n.pt",
        fps: int = 1,
        phone_conf: float = 0.35,
        person_conf: float = 0.40,
        away_threshold: float = 3.0,
        device: str = "cpu",
    ) -> None:
        self.model_path = model_path
        self.fps = fps
        self.phone_conf = phone_conf
        self.person_conf = person_conf
        self.away_threshold = away_threshold
        self.device = device

        self._model: Optional[YOLO] = None
        self._forwarder: Optional[VideoForwarder] = None
        self._last_person_seen: float = time.time()
        self._frame_count: int = 0
        self._mode: str = "work"
        self._events: Any = None  # EventManager, typed as Any to avoid Pyright issues

    def attach_agent(self, agent: "Agent") -> None:  # type: ignore[override]
        """Register custom events with the agent's event system."""
        self._events = agent.events
        self._events.register(FocusStateEvent, DistractionEvent)
        
        # Subscribe to mode changes via agent events
        @agent.events.subscribe("session.mode_changed")
        async def on_mode_change(event):
            if hasattr(event, 'mode'):
                self.set_mode(event.mode)

    def set_mode(self, mode: str) -> None:
        """Switch between 'work' and 'break' mode."""
        self._mode = mode

    async def process_video(
        self,
        track: Any,
        participant_id: Optional[str],
        shared_forwarder: Optional[VideoForwarder] = None,
    ) -> None:
        """Called when a participant publishes video."""
        if self._model is None:
            print(f"[PhoneDetector] Loading YOLO model: {self.model_path}")
            self._model = YOLO(self.model_path)
            dummy = np.zeros((480, 640, 3), dtype=np.uint8)
            self._model.predict(dummy, verbose=False)
            print("[PhoneDetector] YOLO model ready")

        if shared_forwarder is None:
            return

        self._forwarder = shared_forwarder
        self._forwarder.add_frame_handler(
            self._on_frame,
            fps=float(self.fps),
            name="phone_detection",
        )

    async def _on_frame(self, frame: av.VideoFrame) -> None:
        """Process each video frame for phone/face detection."""
        self._frame_count += 1
        model = self._model
        if model is None:
            return

        img = frame.to_ndarray(format="bgr24")

        if img.shape[:2] != (480, 640):
            import cv2

            img = cv2.resize(img, (640, 480))  # type: ignore[arg-type]

        results = model.predict(
            img,
            conf=0.30,
            verbose=False,
            classes=[PHONE_CLASS_ID, PERSON_CLASS_ID],
            device=self.device,
        )

        phone_detected = False
        phone_confidence = 0.0
        person_detected = False
        person_confidence = 0.0

        if results and len(results) > 0:
            boxes = results[0].boxes
            if boxes is not None:
                for box in boxes:
                    cls_id = int(box.cls[0])
                    conf = float(box.conf[0])
                    if cls_id == PHONE_CLASS_ID and conf >= self.phone_conf:
                        phone_detected = True
                        phone_confidence = max(phone_confidence, conf)
                    if cls_id == PERSON_CLASS_ID and conf >= self.person_conf:
                        person_detected = True
                        person_confidence = max(person_confidence, conf)

        now = time.time()
        if person_detected:
            self._last_person_seen = now
        time_since_person = now - self._last_person_seen

        event = self._map_state(
            phone_detected,
            phone_confidence,
            person_detected,
            person_confidence,
            time_since_person,
        )

        events = self._events
        if events is not None:
            events.send(event)
            if event.status == "DISTRACTED":
                events.send(
                    DistractionEvent(
                        confidence=phone_confidence,
                        frame_number=self._frame_count,
                    )
                )

    def _map_state(
        self,
        phone_detected: bool,
        phone_confidence: float,
        person_detected: bool,
        person_confidence: float,
        time_since_person: float,
    ) -> FocusStateEvent:
        """Map raw detections to FocusStateEvent."""

        if self._mode == "work":
            if phone_detected:
                return FocusStateEvent(
                    status="DISTRACTED",
                    reason="phone",
                    confidence=phone_confidence,
                    score_delta=-5,
                    frame_number=self._frame_count,
                )
            if time_since_person > self.away_threshold:
                return FocusStateEvent(
                    status="AWAY",
                    reason="no_face",
                    confidence=0.95,
                    score_delta=0,
                    frame_number=self._frame_count,
                )
            return FocusStateEvent(
                status="FOCUSED",
                confidence=person_confidence if person_detected else 0.9,
                score_delta=1,
                frame_number=self._frame_count,
            )
        else:
            if person_detected:
                return FocusStateEvent(
                    status="FACE_DETECTED",
                    reason="screen_staring",
                    confidence=person_confidence,
                    score_delta=-2,
                    frame_number=self._frame_count,
                )
            return FocusStateEvent(
                status="FOCUSED",
                confidence=0.9,
                score_delta=0,
                frame_number=self._frame_count,
            )

    async def stop_processing(self) -> None:
        forwarder = self._forwarder
        if forwarder is not None:
            await forwarder.remove_frame_handler(self._on_frame)
            self._forwarder = None

    async def close(self) -> None:
        await self.stop_processing()
        self._model = None
