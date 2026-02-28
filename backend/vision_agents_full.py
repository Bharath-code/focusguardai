#!/usr/bin/env python3
"""
FocusGuard.ai — REAL Vision Agents with GetStream Edge

This runs Vision Agents AND provides token endpoint for Electron.
"""

import asyncio
import os
import sys
import time
import jwt
from dotenv import load_dotenv

load_dotenv()

STREAM_API_KEY = os.getenv("STREAM_API_KEY")
STREAM_API_SECRET = os.getenv("STREAM_API_SECRET")
GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY")

print("=" * 70)
print("FocusGuard.ai — REAL Vision Agents + GetStream Edge + Gemini")
print("=" * 70)
print()

if not all([STREAM_API_KEY, STREAM_API_SECRET, GOOGLE_API_KEY]):
    print("❌ ERROR: Missing API keys in .env")
    sys.exit(1)

print("✅ API Keys validated")
print(f"   STREAM_API_KEY: {STREAM_API_KEY[:8]}...")
print(f"   GOOGLE_API_KEY: {GOOGLE_API_KEY[:10]}...")
print()

async def main():
    from vision_agents.core import Agent, AgentLauncher, User, Runner
    from vision_agents.plugins import getstream, gemini
    from processors import PhoneDetectionProcessor
    from fastapi import FastAPI
    from fastapi.middleware.cors import CORSMiddleware
    import uvicorn
    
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
    
    # Create agent factory
    print("🤖 Creating Vision Agent factory...")
    
    async def create_agent(**kwargs) -> Agent:
        agent = Agent(
            edge=getstream.Edge(),
            agent_user=User(name="FocusGuard AI", id="focusguard-agent"),
            instructions="Monitor for distractions during focus sessions.",
            llm=gemini.Realtime(model="gemini-2.5-flash-preview-05-20", fps=1),
            processors=[processor],
        )
        
        @agent.events.subscribe("focusguard.focus_state")
        async def on_focus_state(event):
            ts = time.strftime("%H:%M:%S")
            emoji = {"FOCUSED": "🟢", "DISTRACTED": "🔴", "AWAY": "🟡", "FACE_DETECTED": "🔵"}
            print(f"[{ts}] {emoji.get(event.status, '⚪')} {event.status} (conf: {event.confidence:.2f})")
            if event.status == "DISTRACTED":
                print(f"         📱 PHONE DETECTED!")
        
        return agent
    
    async def join_call(agent: Agent, call_type: str, call_id: str, **kwargs) -> None:
        print(f"📞 Joining call: {call_type}/{call_id}")
        call = await agent.create_call(call_type, call_id)
        async with agent.join(call):
            print("✅ CONNECTED TO GETSTREAM EDGE")
            print("🎥 Waiting for video stream...")
            await agent.simple_response("FocusGuard AI ready.")
            await agent.finish()
    
    print("✅ Agent factory ready")
    print()
    
    # Create FastAPI for token generation
    app = FastAPI()
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    
    @app.get("/health")
    async def health():
        return {"status": "ok", "vision_agents": True}
    
    @app.get("/config")
    async def get_config():
        """Generate token for Electron"""
        expiration = int(time.time()) + (24 * 3600)
        payload = {
            'user_id': 'focusguard-user',
            'sub': 'user/focusguard-user',
            'api_key': STREAM_API_KEY,
            'iat': int(time.time()),
            'exp': expiration
        }
        token = jwt.encode(payload, STREAM_API_SECRET, algorithm='HS256')
        return {
            "apiKey": STREAM_API_KEY,
            "userId": "focusguard-user",
            "token": token,
            "callType": "default",
            "callId": "focusguard-session"
        }
    
    # Start FastAPI in background
    print("🌐 Starting token server on port 8000...")
    config = uvicorn.Config(app, host="127.0.0.1", port=8000, log_level="warning")
    server = uvicorn.Server(config)
    await server.startup()
    print("✅ Token server ready: http://127.0.0.1:8000/config")
    print()
    
    # Run Vision Agents
    print("=" * 70)
    print("🎯 VISION AGENTS READY")
    print("=" * 70)
    print()
    print("GetStream Call: default/focusguard-session")
    print("Token Endpoint: http://127.0.0.1:8000/config")
    print()
    print("Starting Vision Agents...")
    print()
    
    runner = Runner(
        AgentLauncher(
            create_agent=create_agent,
            join_call=join_call,
            max_concurrent_sessions=5,
            max_session_duration_seconds=7200,
        )
    )
    
    try:
        runner.cli()
    except KeyboardInterrupt:
        print("\n\n👋 Shutting down...")
    finally:
        await server.shutdown()

if __name__ == "__main__":
    try:
        asyncio.run(main())
    except Exception as e:
        print(f"\n\n❌ ERROR: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
