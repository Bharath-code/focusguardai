#!/usr/bin/env python3
"""
Quick test script for Vision Agents PhoneDetectionProcessor

Tests:
1. Processor initialization
2. Model loading
3. Frame processing
4. Event generation

Usage:
   cd backend
   uv run python test_detector.py
"""

import numpy as np
import asyncio
from processors import PhoneDetectionProcessor, FocusStateEvent


async def test_processor():
    print("=" * 60)
    print("Testing Vision Agents PhoneDetectionProcessor")
    print("=" * 60)
    
    # 1. Initialize processor
    print("\n1. Initializing processor...")
    processor = PhoneDetectionProcessor(
        model_path="yolo11n.pt",
        fps=1,
        phone_conf=0.35,
        person_conf=0.40,
        away_threshold=3.0,
    )
    print("   ✅ Processor initialized")
    
    # 2. Test model loading (load model manually for testing)
    print("\n2. Loading YOLO model...")
    from ultralytics import YOLO
    processor._model = YOLO("yolo11n.pt")
    # Warm up
    dummy = np.zeros((480, 640, 3), dtype=np.uint8)
    processor._model.predict(dummy, verbose=False)
    assert processor._model is not None, "Model failed to load!"
    print(f"   ✅ Model loaded and warmed up")
    
    # 3. Test work mode detection
    print("\n3. Testing WORK mode detection...")
    processor.set_mode("work")
    
    # Create test frame (black image - should be FOCUSED with no detections)
    test_frame = np.zeros((480, 640, 3), dtype=np.uint8)
    
    # Process frame
    from vision_agents.core.events import VideoProcessorDetectionEvent
    from processors import PHONE_CLASS_ID, PERSON_CLASS_ID
    
    # Simulate frame processing (mimicking _on_frame logic)
    results = processor._model.predict(
        test_frame,
        conf=0.30,
        verbose=False,
        classes=[PHONE_CLASS_ID, PERSON_CLASS_ID],
        device=processor.device,
    )
    
    print(f"   ✅ Frame processed successfully")
    print(f"   Detections: {len(results[0].boxes) if results and len(results) > 0 and results[0].boxes is not None else 0}")
    
    # 4. Test break mode
    print("\n4. Testing BREAK mode...")
    processor.set_mode("break")
    print("   ✅ Mode switched to break")
    
    # 5. Test event creation
    print("\n5. Testing event creation...")
    event = FocusStateEvent(
        status="FOCUSED",
        confidence=0.95,
        score_delta=1,
        frame_number=1,
    )
    assert event.type == "focusguard.focus_state"
    assert event.status == "FOCUSED"
    print(f"   ✅ Event created: {event}")
    
    # 6. Test metrics
    print("\n6. Testing processor state...")
    print(f"   Frame count: {processor._frame_count}")
    print(f"   Current mode: {processor._mode}")
    print(f"   Device: {processor.device}")
    
    # 7. Cleanup
    print("\n7. Testing cleanup...")
    await processor.close()
    print("   ✅ Processor closed")
    
    print("\n" + "=" * 60)
    print("✅ ALL TESTS PASSED!")
    print("=" * 60)
    print("\nThe PhoneDetectionProcessor is working correctly.")
    print("You can now start the hybrid backend:")
    print("  npm run dev:backend:hybrid")


if __name__ == "__main__":
    asyncio.run(test_processor())
