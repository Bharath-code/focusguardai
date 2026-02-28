#!/usr/bin/env python3
"""
FocusGuard.ai — REAL Vision Agents with GetStream Edge + Gemini
This is the PRODUCTION implementation using Vision Agents framework.
"""

import asyncio
import os
import sys
from datetime import datetime
from dotenv import load_dotenv

load_dotenv()

STREAM_API_KEY = os.getenv("STREAM_API_KEY")
STREAM_API_SECRET = os.getenv("STREAM_API_SECRET")
GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY")

print("=" * 70)
print("FocusGuard.ai — REAL Vision Agents + GetStream Edge + Gemini Flash")
print("=" * 70)
print()

# Validate keys
if not all([STREAM_API_KEY, STREAM_API_SECRET, GOOGLE_API_KEY]):
    print("❌ ERROR: Missing API keys in .env")
    if not STREAM_API_KEY: print("   - STREAM_API_KEY missing")
    if not STREAM_API_SECRET: print("   - STREAM_API_SECRET missing")
    if not GOOGLE_API_KEY: print("   - GOOGLE_API_KEY missing")
    sys.exit(1)

print("✅ All API keys validated:")
print(f"   STREAM_API_KEY: {STREAM_API_KEY[:8]}...")
print(f"   STREAM_API_SECRET: {STREAM_API_SECRET[:8]}...")
print(f"   GOOGLE_API_KEY: {GOOGLE_API_KEY[:10]}...")
print()

async def main():
    """
    Initialize REAL Vision Agents with GetStream Edge and Gemini.
    """
    print("🚀 Loading Vision Agents components...")
    
    try:
        from vision_agents.core import Agent, AgentLauncher, User, Runner
        from vision_agents.plugins import getstream, gemini
        from processors import PhoneDetectionProcessor
    except ImportError as e:
        print(f"❌ ERROR: Failed to import vision_agents")
        print(f"   Run: uv add vision-agents[gemini,getstream,ultralytics]")
        print(f"   Details: {e}")
        sys.exit(1)
    
    # Create phone detection processor
    print("📦 Initializing PhoneDetectionProcessor (YOLO 11n)...")
    processor = PhoneDetectionProcessor(
        model_path="yolo11n.pt",
        fps=1,
        phone_conf=0.25,  # Lowered for better detection
        person_conf=0.25,
        away_threshold=3.0,
    )
    print("✅ PhoneDetectionProcessor ready")
    print()
    
    # Create agent with Gemini Flash
    print("🤖 Creating Vision Agent with Gemini 2.5 Flash...")
    
    async def create_agent(**kwargs) -> Agent:
        agent = Agent(
            edge=getstream.Edge(),
            agent_user=User(name="FocusGuard AI", id="focusguard-agent"),
            instructions="""You are FocusGuard AI, a focus coaching assistant.

Your role:
- Monitor user during Pomodoro sessions via webcam
- Detect phone usage and provide immediate feedback
- Detect when user leaves (no face) and when they return
- During breaks, detect if user is staring at screen

Be brief and encouraging. Messages under 10 words.""",
            llm=gemini.Realtime(
                model="gemini-2.5-flash-preview-05-20",
                fps=1
            ),
            processors=[processor],
        )
        
        # Subscribe to focus state events
        @agent.events.subscribe("focusguard.focus_state")
        async def on_focus_state(event):
            timestamp = datetime.now().strftime("%H:%M:%S")
            status_emoji = {
                "FOCUSED": "🟢",
                "DISTRACTED": "🔴",
                "AWAY": "🟡",
                "FACE_DETECTED": "🔵"
            }
            emoji = status_emoji.get(event.status, "⚪")
            print(f"[{timestamp}] {emoji} {event.status} (conf: {event.confidence:.2f}, delta: {event.score_delta})")
            
            if event.status == "DISTRACTED":
                print(f"         📱 PHONE DETECTED! Sending alert...")
        
        @agent.events.subscribe("focusguard.distraction")
        async def on_distraction(event):
            print(f"         🚨 Distraction event logged (conf: {event.confidence:.2f})")
        
        return agent
    
    async def join_call(agent: Agent, call_type: str, call_id: str, **kwargs) -> None:
        print(f"📞 Joining GetStream call: {call_type}/{call_id}")
        call = await agent.create_call(call_type, call_id)
        
        async with agent.join(call):
            print()
            print("=" * 70)
            print("✅ CONNECTED TO GETSTREAM EDGE")
            print("=" * 70)
            print()
            print("🎥 Vision Agents is now processing video in real-time")
            print("🔍 Waiting for video stream from Electron client...")
            print()
            print("📋 Detection States:")
            print("   🟢 FOCUSED      - Person detected, no phone")
            print("   🔴 DISTRACTED   - Phone detected")
            print("   🟡 AWAY         - No person for 3+ seconds")
            print("   🔵 FACE_DETECTED - During break, facing screen")
            print()
            print("Press Ctrl+C to stop")
            print("=" * 70)
            print()
            
            # Initial greeting via Gemini
            await agent.simple_response(
                "FocusGuard AI connected. I'm monitoring for distractions using computer vision."
            )
            
            # Stay in call processing video
            await agent.finish()
    
    # Generate unique call ID
    call_type = "default"
    call_id = f"focusguard-{datetime.now().strftime('%Y%m%d-%H%M%S')}"
    
    print()
    print("=" * 70)
    print("🎯 VISION AGENTS READY TO START")
    print("=" * 70)
    print()
    print(f"GetStream Call Details:")
    print(f"   Call Type: {call_type}")
    print(f"   Call ID: {call_id}")
    print()
    print("Starting Vision Agents server...")
    print()
    
    # Run Vision Agents
    try:
        runner = Runner(
            AgentLauncher(
                create_agent=create_agent,
                join_call=join_call,
                max_concurrent_sessions=5,
                max_session_duration_seconds=7200,
            )
        )
        runner.cli()
    except KeyboardInterrupt:
        print("\n\n👋 Shutting down Vision Agents...")
    except Exception as e:
        print(f"\n\n❌ ERROR: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)

if __name__ == "__main__":
    asyncio.run(main())
