#!/usr/bin/env python3
"""
Token generator for GetStream Vision Agents
Generates JWT tokens for Electron client to connect to Stream calls
"""

import os
import sys
import time
from dotenv import load_dotenv

load_dotenv()

STREAM_API_KEY = os.getenv("STREAM_API_KEY")
STREAM_API_SECRET = os.getenv("STREAM_API_SECRET")

if not STREAM_API_KEY or not STREAM_API_SECRET:
    print("❌ ERROR: STREAM_API_KEY or STREAM_API_SECRET not set")
    sys.exit(1)

def generate_token(user_id: str, expiration_hours: int = 24) -> str:
    """Generate JWT token for Stream API"""
    import jwt
    
    expiration = int(time.time()) + (expiration_hours * 3600)
    
    payload = {
        'user_id': user_id,
        'sub': f'user/{user_id}',
        'api_key': STREAM_API_KEY,
        'iat': int(time.time()),
        'exp': expiration
    }
    
    token = jwt.encode(payload, STREAM_API_SECRET, algorithm='HS256')
    return token

if __name__ == "__main__":
    # Generate token for demo user
    user_id = "focusguard-user"
    token = generate_token(user_id)
    
    print("=" * 60)
    print("GetStream Token Generated")
    print("=" * 60)
    print()
    print(f"User ID: {user_id}")
    print(f"Token: {token}")
    print()
    print("Copy this token to your Electron app!")
    print("Token expires in 24 hours")
