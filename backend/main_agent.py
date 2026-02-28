"""
FocusGuard.ai — Vision Agents Mode (BRIDGE)

This is the proper Vision Agents integration that bridges:
- GetStream Edge (WebRTC video from Electron)
- Vision Agents + Gemini Realtime
- Custom PhoneDetectionProcessor
- WebSocket bridge to Electron for focus state

Architecture:
1. Electron joins Stream video call via WebRTC
2. Vision Agents processes video through PhoneDetectionProcessor
3. Detection events are sent via WebSocket to Electron
4. Gemini Realtime provides TTS coaching messages

Usage:
   uv run python main_agent.py

Requires: STREAM_API_KEY, STREAM_API_SECRET, GOOGLE_API_KEY in .env
"""

import asyncio
import json
import os
from dotenv import load_dotenv
from fastapi import FastAPI, WebSocket
from fastapi.middleware.cors import CORSMiddleware
import uvicorn

load_dotenv()

# Global event queue for bridging Vision Agents → WebSocket
event_queue = asyncio.Queue()


async def create_vision_agent():
    """
    Create Vision Agents instance with GetStream Edge and Gemini Realtime.
    Returns agent and the join_call coroutine for later use.
    """
    from vision_agents.core import Agent, User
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
            llm=gemini.Realtime(fps=1),
            processors=[phone_processor],
        )

        # Subscribe to custom focus state events
        @agent.events.subscribe("focusguard.focus_state")
        async def on_focus_state(event):
            """Bridge: Send focus state to Electron via WebSocket queue"""
            await event_queue.put({
                "type": "focus_state",
                "data": {
                    "status": event.status,
                    "reason": event.reason,
                    "confidence": event.confidence,
                    "score_delta": event.score_delta,
                    "frame_number": event.frame_number
                }
            })

        @agent.events.subscribe("focusguard.distraction")
        async def on_distraction(event):
            """Bridge: Send distraction event to Electron"""
            await event_queue.put({
                "type": "distraction",
                "data": {
                    "confidence": event.confidence,
                    "frame_number": event.frame_number
                }
            })

        # Subscribe to Gemini responses for TTS
        @agent.events.subscribe("response.created")
        async def on_response_created(event):
            """Bridge: Send TTS message to Electron"""
            if hasattr(event, 'response') and event.response:
                await event_queue.put({
                    "type": "tts",
                    "data": {
                        "text": event.response
                    }
                })

        return agent

    async def join_call(agent: Agent, call_type: str, call_id: str, **kwargs) -> None:
        """Join the Stream call and stay connected"""
        call = await agent.create_call(call_type, call_id)
        async with agent.join(call):
            print(f"[Agent] Joined call: {call_type}/{call_id}")
            await agent.simple_response(
                "I'm FocusGuard AI. I'll watch for distractions during your focus session."
            )
            # Stay in the call processing frames until session ends
            await agent.finish()

    return create_agent, join_call


# FastAPI app for WebSocket bridge
app = FastAPI(title="FocusGuard.ai Vision Agents Bridge")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Electron localhost
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

agent_state = {
    "agent": None,
    "call_type": None,
    "call_id": None,
    "session_active": False,
    "mode": "work"  # 'work' or 'break'
}


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "mode": "agent",
        "vision_agents": True,
        "session_active": agent_state["session_active"]
    }


@app.get("/ready")
async def ready():
    return {
        "status": "ready" if os.getenv("STREAM_API_KEY") else "not_ready"
    }


@app.post("/session/start")
async def start_session():
    """Start a new focus session"""
    if agent_state["session_active"]:
        return {"error": "Session already active"}

    # Generate unique call ID
    import uuid
    call_type = "focusguard"
    call_id = f"session-{uuid.uuid4().hex[:8]}"

    agent_state["call_type"] = call_type
    agent_state["call_id"] = call_id
    agent_state["session_active"] = True
    agent_state["mode"] = "work"

    return {
        "call_type": call_type,
        "call_id": call_id,
        "status": "session_started"
    }


@app.post("/session/stop")
async def stop_session():
    """Stop the current focus session"""
    agent_state["session_active"] = False
    agent_state["call_type"] = None
    agent_state["call_id"] = None
    return {"status": "session_stopped"}


@app.post("/session/mode")
async def set_mode(mode: str):
    """Set session mode: 'work' or 'break'"""
    if mode not in ["work", "break"]:
        return {"error": "Mode must be 'work' or 'break'"}

    agent_state["mode"] = mode
    return {"status": "mode_updated", "mode": mode}


@app.websocket("/ws/events")
async def websocket_endpoint(ws: WebSocket):
    """
    WebSocket endpoint for Electron to receive focus state events.
    Bridges Vision Agents events → Electron.
    """
    await ws.accept()
    print("[Bridge] Electron client connected to event stream")

    try:
        while True:
            # Wait for events from Vision Agents
            event = await event_queue.get()

            # Filter by current mode
            if event["type"] == "focus_state":
                data = event["data"]
                # In break mode, only send FACE_DETECTED or FOCUSED
                if agent_state["mode"] == "break":
                    if data["status"] not in ["FACE_DETECTED", "FOCUSED"]:
                        continue
                # In work mode, send all states
                else:
                    if data["status"] == "FACE_DETECTED":
                        continue

            await ws.send_json(event)

    except Exception as e:
        print(f"[Bridge] WebSocket error: {e}")


@app.websocket("/ws/control")
async def control_endpoint(ws: WebSocket):
    """
    WebSocket endpoint for Electron to send control commands.
    Commands: start_session, stop_session, set_mode
    """
    await ws.accept()
    print("[Bridge] Electron client connected to control stream")

    try:
        while True:
            data = await ws.receive_json()
            command = data.get("command")

            if command == "start_session":
                result = await start_session()
                await ws.send_json(result)

            elif command == "stop_session":
                result = await stop_session()
                await ws.send_json(result)

            elif command == "set_mode":
                mode = data.get("mode", "work")
                result = await set_mode(mode)
                await ws.send_json(result)

    except Exception as e:
        print(f"[Bridge] Control WebSocket error: {e}")


async def run_vision_agents_server():
    """
    Run Vision Agents in a separate task.
    This creates the agent and keeps it running.
    """
    print("[Agent] Starting Vision Agents server...")

    create_agent, join_call = await create_vision_agent()
    agent = await create_agent()

    # Wait for session to start
    while True:
        if agent_state["session_active"] and agent_state["call_id"]:
            try:
                await join_call(
                    agent,
                    agent_state["call_type"],
                    agent_state["call_id"]
                )
            except Exception as e:
                print(f"[Agent] Error in call: {e}")
                await asyncio.sleep(2)
        else:
            await asyncio.sleep(1)


def main():
    """
    Run both Vision Agents and FastAPI bridge concurrently.
    """
    print("=" * 60)
    print("FocusGuard.ai — Vision Agents Mode")
    print("=" * 60)
    print()
    print("Architecture:")
    print("  Electron → GetStream Edge → Vision Agents → Gemini Realtime")
    print("  Vision Agents → Event Queue → FastAPI WebSocket → Electron")
    print()
    print("API Endpoints:")
    print("  GET  /health          — Health check")
    print("  GET  /ready           — Readiness check")
    print("  POST /session/start   — Start focus session")
    print("  POST /session/stop    — Stop focus session")
    print("  POST /session/mode    — Set work/break mode")
    print("  WS   /ws/events       — Receive focus state events")
    print("  WS   /ws/control      — Send control commands")
    print()
    print("Make sure .env has:")
    print("  STREAM_API_KEY=...")
    print("  STREAM_API_SECRET=...")
    print("  GOOGLE_API_KEY=...")
    print("=" * 60)

    # Check API keys
    if not os.getenv("STREAM_API_KEY"):
        print("\n❌ ERROR: STREAM_API_KEY not found in .env")
        print("   Get your keys at: https://getstream.io")
        return 1

    if not os.getenv("GOOGLE_API_KEY"):
        print("\n❌ ERROR: GOOGLE_API_KEY not found in .env")
        print("   Get your key at: https://aistudio.google.com/apikey")
        return 1

    print("\n✅ API keys found. Starting server...\n")

    # Run FastAPI + Vision Agents concurrently
    async def run_all():
        # Start Vision Agents task
        va_task = asyncio.create_task(run_vision_agents_server())

        # Start FastAPI server
        config = uvicorn.Config(
            app,
            host="127.0.0.1",
            port=8000,
            log_level="info"
        )
        server = uvicorn.Server(config)
        await server.serve()

        # Cancel Vision Agents when FastAPI stops
        va_task.cancel()

    try:
        asyncio.run(run_all())
    except KeyboardInterrupt:
        print("\n[Agent] Shutting down...")

    return 0


if __name__ == "__main__":
    exit(main())
