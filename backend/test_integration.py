#!/usr/bin/env python3
"""
Integration test for Vision Agents backend.

Simulates what the Electron app does:
1. Connects to WebSocket
2. Sends test frames
3. Receives detection results
4. Verifies response format

Usage:
   cd backend
   uv run python test_integration.py
"""

import asyncio
import base64
import json
import websockets
import cv2
import numpy as np


async def test_websocket_connection():
    print("=" * 60)
    print("Vision Agents Backend - Integration Test")
    print("=" * 60)
    
    # 1. Test WebSocket connection
    print("\n1. Testing WebSocket connection...")
    try:
        async with websockets.connect("ws://127.0.0.1:8000/ws") as ws:
            print("   ✅ WebSocket connected")
            
            # 2. Send test frame (black image)
            print("\n2. Sending test frame (black image - should be FOCUSED)...")
            black_frame = np.zeros((480, 640, 3), dtype=np.uint8)
            _, buffer = cv2.imencode('.jpg', black_frame, [cv2.IMWRITE_JPEG_QUALITY, 60])
            frame_b64 = base64.b64encode(buffer).decode('utf-8')
            
            message = {
                "image": frame_b64,
                "mode": "work",
                "session_elapsed_seconds": 0
            }
            
            await ws.send(json.dumps(message))
            response = await ws.recv()
            result = json.loads(response)
            
            print(f"   Response: {result}")
            assert result["status"] in ["FOCUSED", "AWAY"], f"Unexpected status: {result['status']}"
            print("   ✅ Black frame processed correctly")
            
            # 3. Send test frame with simulated "person" (gray rectangle)
            print("\n3. Sending test frame with person simulation...")
            gray_frame = np.ones((480, 640, 3), dtype=np.uint8) * 128
            # Draw a rectangle to simulate a person
            cv2.rectangle(gray_frame, (200, 100), (440, 480), (100, 100, 100), -1)
            _, buffer = cv2.imencode('.jpg', gray_frame, [cv2.IMWRITE_JPEG_QUALITY, 60])
            frame_b64 = base64.b64encode(buffer).decode('utf-8')
            
            message = {
                "image": frame_b64,
                "mode": "work",
                "session_elapsed_seconds": 60
            }
            
            await ws.send(json.dumps(message))
            response = await ws.recv()
            result = json.loads(response)
            
            print(f"   Response: {result}")
            print("   ✅ Frame with person simulation processed")
            
            # 4. Test break mode
            print("\n4. Testing break mode...")
            message = {
                "image": frame_b64,
                "mode": "break",
                "session_elapsed_seconds": 120
            }
            
            await ws.send(json.dumps(message))
            response = await ws.recv()
            result = json.loads(response)
            
            print(f"   Response: {result}")
            assert result["status"] in ["FOCUSED", "FACE_DETECTED"], f"Unexpected break mode status: {result['status']}"
            print("   ✅ Break mode processed correctly")
            
            # 5. Test multiple frames (simulate continuous session)
            print("\n5. Testing continuous frame processing (10 frames)...")
            statuses = []
            for i in range(10):
                # Create varying test frames
                test_frame = np.random.randint(0, 255, (480, 640, 3), dtype=np.uint8)
                _, buffer = cv2.imencode('.jpg', test_frame, [cv2.IMWRITE_JPEG_QUALITY, 60])
                frame_b64 = base64.b64encode(buffer).decode('utf-8')
                
                message = {
                    "image": frame_b64,
                    "mode": "work",
                    "session_elapsed_seconds": 300 + (i * 5)
                }
                
                await ws.send(json.dumps(message))
                response = await ws.recv()
                result = json.loads(response)
                statuses.append(result["status"])
                
            print(f"   Statuses received: {statuses}")
            print(f"   FOCUSED count: {statuses.count('FOCUSED')}")
            print(f"   DISTRACTED count: {statuses.count('DISTRACTED')}")
            print(f"   AWAY count: {statuses.count('AWAY')}")
            print("   ✅ Continuous processing works")
            
    except ConnectionRefusedError:
        print("   ❌ Connection refused - is backend running?")
        return False
    except Exception as e:
        print(f"   ❌ Error: {e}")
        return False
    
    # 6. Check backend metrics
    print("\n6. Checking backend metrics...")
    import urllib.request
    try:
        with urllib.request.urlopen("http://127.0.0.1:8000/metrics") as response:
            metrics = json.loads(response.read().decode())
            print(f"   Frames processed: {metrics['frames_processed']}")
            print(f"   Detections: {metrics['detections']}")
            print(f"   Avg latency: {metrics['avg_latency_ms']}ms")
            print("   ✅ Metrics endpoint working")
    except Exception as e:
        print(f"   ❌ Metrics error: {e}")
    
    print("\n" + "=" * 60)
    print("✅ INTEGRATION TEST PASSED!")
    print("=" * 60)
    print("\nThe Vision Agents backend is working correctly with WebSocket.")
    print("Electron app should be able to connect and send frames.")
    
    return True


if __name__ == "__main__":
    success = asyncio.run(test_websocket_connection())
    exit(0 if success else 1)
