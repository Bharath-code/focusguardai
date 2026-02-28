"""
FocusGuard.ai — REAL Vision Agents Mode

This uses the ACTUAL Vision Agents SDK with GetStream Edge.
The Electron app will join a Stream video call, and Vision Agents
will process the video in real-time.

Usage:
   uv run python main_vision_agents.py

Requires:
   - STREAM_API_KEY in .env
   - STREAM_API_SECRET in .env
   - GOOGLE_API_KEY in .env (for Gemini LLM)
"""

import asyncio
import os
import sys
from datetime import datetime, timedelta
from dotenv import load_dotenv

load_dotenv()

# Check required keys
STREAM_API_KEY = os.getenv("STREAM_API_KEY")
STREAM_API_SECRET = os.getenv("STREAM_API_SECRET")
GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY")

print("=" * 60)
print("FocusGuard.ai — REAL Vision Agents Mode")
print("=" * 60)
print()

# Validate keys
if not STREAM_API_KEY or STREAM_API_KEY == "your_key_here":
    print("❌ ERROR: STREAM_API_KEY not set in .env")
    print("   Get your keys at: https://getstream.io/dashboard")
    sys.exit(1)

if not STREAM_API_SECRET or STREAM_API_SECRET == "your_secret_here":
    print("❌ ERROR: STREAM_API_SECRET not set in .env")
    sys.exit(1)

if not GOOGLE_API_KEY or GOOGLE_API_KEY == "your_google_api_key_here":
    print("⚠️  WARNING: GOOGLE_API_KEY not set")
    print("   Vision Agents will work but Gemini LLM features won't")
    print("   Get key at: https://aistudio.google.com/apikey")
    print()

print("✅ API Keys validated:")
print(f"   STREAM_API_KEY: {STREAM_API_KEY[:8]}...")
print(f"   STREAM_API_SECRET: {STREAM_API_SECRET[:8]}...")
if GOOGLE_API_KEY:
    print(f"   GOOGLE_API_KEY: {GOOGLE_API_KEY[:8]}...")
print()

async def main():
    """
    Initialize Vision Agents with GetStream Edge.
    """
    print("🚀 Initializing Vision Agents...")
    print()
    
    try:
        from vision_agents.core import Agent, AgentLauncher, User, Runner
        from vision_agents.plugins import getstream, gemini
        from processors import PhoneDetectionProcessor
    except ImportError as e:
        print(f"❌ ERROR: Failed to import vision_agents")
        print(f"   Make sure it's installed: uv add vision-agents")
        print(f"   Details: {e}")
        sys.exit(1)
    
    # Create phone detection processor
    print("📦 Loading PhoneDetectionProcessor...")
    phone_processor = PhoneDetectionProcessor(
        model_path="yolo11n.pt",
        fps=1,
        phone_conf=0.25,
        person_conf=0.25,
        away_threshold=3.0,
    )
    print("✅ PhoneDetectionProcessor ready")
    print()
    
    # Create agent
    print("🤖 Creating Vision Agent...")
    
    async def create_agent(**kwargs) -> Agent:
        agent = Agent(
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
            llm=gemini.Realtime(fps=1) if GOOGLE_API_KEY else None,
            processors=[phone_processor],
        )
        
        # Subscribe to focus state events
        @agent.events.subscribe("focusguard.focus_state")
        async def on_focus_state(event):
            print(f"📊 Focus State: {event.status} (confidence: {event.confidence:.2f}, delta: {event.score_delta})")
            if event.status == "DISTRACTED":
                print(f"   📱 PHONE DETECTED!")
            elif event.status == "AWAY":
                print(f"   👋 User away from camera")
        
        @agent.events.subscribe("focusguard.distraction")
        async def on_distraction(event):
            print(f"   🚨 Distraction event! Confidence: {event.confidence:.2f}")
        
        return agent
    
    async def join_call(agent: Agent, call_type: str, call_id: str, **kwargs) -> None:
        print(f"📞 Joining call: {call_type}/{call_id}")
        call = await agent.create_call(call_type, call_id)
        
        async with agent.join(call):
            print(f"✅ Successfully joined GetStream call!")
            print(f"🎥 Video processing active")
            print(f"🔍 Waiting for video stream...")
            print()
            
            # Stay in call processing video
            await agent.simple_response(
                "FocusGuard AI ready. I'll monitor for distractions during your focus session."
            )
            await agent.finish()
    
    print("✅ Agent created")
    print()
    
    # Generate call ID
    call_type = "focusguard"
    call_id = f"session-{datetime.now().strftime('%Y%m%d-%H%M%S')}"
    
    print("=" * 60)
    print("🎯 VISION AGENTS READY")
    print("=" * 60)
    print()
    print("Call Details:")
    print(f"   Call Type: {call_type}")
    print(f"   Call ID: {call_id}")
    print()
    print("Next Steps:")
    print("1. Electron app should connect to this call")
    print("2. Video will be sent via GetStream Edge")
    print("3. PhoneDetectionProcessor will analyze frames")
    print("4. Events will be emitted for distractions")
    print()
    print("Waiting for Electron client to connect...")
    print()
    
    # Run the agent
    try:
        runner = Runner(
            AgentLauncher(
                create_agent=create_agent,
                join_call=join_call,
                max_concurrent_sessions=5,
                max_session_duration_seconds=3600,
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
