#!/usr/bin/env python3
"""
FocusGuard.ai — Vision Agents Bridge Server

This bridges Vision Agents with the existing Electron WebSocket setup.
Vision Agents processes video from GetStream Edge, and we forward results to Electron via WebSocket.
"""

import asyncio
import json
import os
import sys
from datetime import datetime
from dotenv import load_dotenv
from fastapi import FastAPI, WebSocket
from fastapi.middleware.cors import CORSMiddleware
import uvicorn

load_dotenv()

STREAM_API_KEY = os.getenv("STREAM_API_KEY")
STREAM_API_SECRET = os.getenv("STREAM_API_SECRET")
GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY")

print("=" * 70)
print("FocusGuard.ai — Vision Agents Bridge Server")
print("=" * 70)
print()

if not all([STREAM_API_KEY, STREAM_API_SECRET, GOOGLE_API_KEY]):
    print("❌ ERROR: Missing API keys")
    sys.exit(1)

print("✅ API Keys validated")
print(f"   STREAM_API_KEY: {STREAM_API_KEY[:8]}...")
print(f"   GOOGLE_API_KEY: {GOOGLE_API_KEY[:10]}...")
print()

# Global queue for detection events
detection_queue = asyncio.Queue()
electron_ws = None

async def main():
    global electron_ws
    
    print("🚀 Loading Vision Agents...")
    from vision_agents.core import Agent, User
    from vision_agents.plugins import getstream, gemini
    from processors import PhoneDetectionProcessor
    
    # Create processor
    print("📦 Loading PhoneDetectionProcessor...")
    processor = PhoneDetectionProcessor(
        model_path="yolo11n.pt",
        fps=1,
        phone_conf=0.25,
        person_conf=0.25,
        away_threshold=3.0,
    )
    print("✅ Processor ready")
    print()
    
    # Create agent
    print("🤖 Creating Vision Agent with Gemini...")
    agent = Agent(
        edge=getstream.Edge(),
        agent_user=User(name="FocusGuard AI", id="focusguard-agent"),
        instructions="Monitor for distractions during focus sessions.",
        llm=gemini.Realtime(model="gemini-2.5-flash-preview-05-20", fps=1),
        processors=[processor],
    )
    
    # Subscribe to events and forward to Electron
    @agent.events.subscribe("focusguard.focus_state")
    async def on_focus_state(event):
        timestamp = datetime.now().strftime("%H:%M:%S")
        print(f"[{timestamp}] {event.status} (conf: {event.confidence:.2f})")
        
        # Forward to Electron via WebSocket
        if electron_ws:
            try:
                await electron_ws.send_json({
                    "status": event.status,
                    "reason": event.reason,
                    "confidence": event.confidence,
                    "score_delta": event.score_delta
                })
            except Exception as e:
                print(f"⚠️  Failed to send to Electron: {e}")
    
    print("✅ Agent ready")
    print()
    
    # Create FastAPI app for Electron connection
    app = FastAPI()
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    
    @app.websocket("/ws/electron")
    async def electron_endpoint(ws: WebSocket):
        global electron_ws
        await ws.accept()
        electron_ws = ws
        print("✅ Electron connected")
        
        try:
            while True:
                await ws.receive_text()  # Keep connection alive
        except:
            electron_ws = None
            print("❌ Electron disconnected")
    
    # Start FastAPI in background
    print("🌐 Starting WebSocket bridge for Electron...")
    config = uvicorn.Config(app, host="127.0.0.1", port=8001, log_level="warning")
    server = uvicorn.Server(config)
    asyncio.create_task(server.serve())
    await asyncio.sleep(1)  # Wait for server to start
    print("✅ Bridge ready on ws://127.0.0.1:8001/ws/electron")
    print()
    
    # Join GetStream call
    call_type = "default"
    call_id = "focusguard-session"
    
    print("=" * 70)
    print("🎯 VISION AGENTS READY")
    print("=" * 70)
    print()
    print(f"GetStream Call: {call_type}/{call_id}")
    print("Electron WebSocket: ws://127.0.0.1:8001/ws/electron")
    print()
    print("Joining GetStream Edge...")
    
    call = await agent.create_call(call_type, call_id)
    async with agent.join(call):
        print("✅ CONNECTED TO GETSTREAM EDGE")
        print("🎥 Waiting for video...")
        print()
        print("Press Ctrl+C to stop")
        print("=" * 70)
        
        await agent.simple_response("FocusGuard AI ready.")
        await agent.finish()

if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        print("\n\n👋 Shutting down...")
    except Exception as e:
        print(f"\n\n❌ ERROR: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
