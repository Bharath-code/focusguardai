#!/usr/bin/env python3
"""
FocusGuard.ai — REAL Vision Agents (Direct Mode)
Runs Vision Agents with GetStream Edge directly, no CLI runner.
"""

import asyncio
import os
import sys
from dotenv import load_dotenv

load_dotenv()

STREAM_API_KEY = os.getenv("STREAM_API_KEY")
STREAM_API_SECRET = os.getenv("STREAM_API_SECRET")

print("=" * 60)
print("FocusGuard.ai — REAL Vision Agents Mode")
print("=" * 60)
print()

if not STREAM_API_KEY:
    print("❌ ERROR: STREAM_API_KEY not set")
    sys.exit(1)

print(f"✅ STREAM_API_KEY: {STREAM_API_KEY[:8]}...")
print()

async def main():
    from vision_agents.core import Agent, User
    from vision_agents.plugins import getstream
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
    print("🤖 Creating Vision Agent...")
    agent = Agent(
        edge=getstream.Edge(),
        agent_user=User(name="FocusGuard AI", id="focusguard-agent"),
        instructions="You are FocusGuard AI. Monitor for distractions.",
        processors=[processor],
    )
    
    # Subscribe to events
    @agent.events.subscribe("focusguard.focus_state")
    async def on_focus_state(event):
        print(f"📊 EVENT: {event.status} (confidence: {event.confidence:.2f})")
        if event.status == "DISTRACTED":
            print(f"   📱📱📱 PHONE DETECTED! 📱📱📱")
    
    print("✅ Agent created")
    print()
    
    # Create call
    call_type = "default"
    call_id = "focusguard-session"
    
    print("=" * 60)
    print("🎯 VISION AGENTS READY")
    print("=" * 60)
    print()
    print(f"Call Type: {call_type}")
    print(f"Call ID: {call_id}")
    print()
    print("Joining GetStream Edge call...")
    
    # Join call
    call = await agent.create_call(call_type, call_id)
    async with agent.join(call):
        print("✅ CONNECTED to GetStream Edge!")
        print("🎥 Waiting for video stream...")
        print()
        print("Press Ctrl+C to stop")
        print()
        
        # Stay in call
        try:
            while True:
                await asyncio.sleep(1)
        except asyncio.CancelledError:
            pass
    
    print("\n👋 Disconnected")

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
