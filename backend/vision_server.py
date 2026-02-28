"""
FocusGuard.ai — Vision Agents Server with Token Generation

This creates GetStream tokens for Electron clients to connect.
"""

import asyncio
import os
import sys
import time
import jwt
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import uvicorn

load_dotenv()

STREAM_API_KEY = os.getenv("STREAM_API_KEY")
STREAM_API_SECRET = os.getenv("STREAM_API_SECRET")
GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY")

print("=" * 70)
print("FocusGuard.ai — Vision Agents Server")
print("=" * 70)
print()

if not all([STREAM_API_KEY, STREAM_API_SECRET, GOOGLE_API_KEY]):
    print("❌ ERROR: Missing API keys in .env")
    sys.exit(1)

print("✅ API Keys validated:")
print(f"   STREAM_API_KEY: {STREAM_API_KEY[:8]}...")
print(f"   GOOGLE_API_KEY: {GOOGLE_API_KEY[:10]}...")
print()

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

@app.get("/token")
async def generate_token(user_id: str = "focusguard-user"):
    """Generate JWT token for GetStream"""
    expiration = int(time.time()) + (24 * 3600)  # 24 hours
    
    payload = {
        'user_id': user_id,
        'sub': f'user/{user_id}',
        'api_key': STREAM_API_KEY,
        'iat': int(time.time()),
        'exp': expiration
    }
    
    token = jwt.encode(payload, STREAM_API_SECRET, algorithm='HS256')
    
    return {
        "api_key": STREAM_API_KEY,
        "user_id": user_id,
        "token": token,
        "call_type": "default",
        "call_id": "focusguard-session"
    }

@app.get("/config")
async def get_config():
    """Get Stream configuration for Electron"""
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

if __name__ == "__main__":
    print("🌐 Starting Vision Agents Server...")
    print("   URL: http://127.0.0.1:8000")
    print("   Token Endpoint: /token")
    print("   Config Endpoint: /config")
    print()
    print("Starting Vision Agents agent...")
    print()
    
    # Start server
    uvicorn.run(app, host="127.0.0.1", port=8000, log_level="info")
