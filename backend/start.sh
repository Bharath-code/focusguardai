#!/bin/bash
# FocusGuard.ai - Start Vision Agents Backend
# This script ensures port 8000 is free before starting

set -e

echo "============================================================"
echo "FocusGuard.ai — Vision Agents Backend Starter"
echo "============================================================"
echo ""

# Check if port 8000 is in use
if lsof -i:8000 >/dev/null 2>&1; then
    echo "⚠️  Port 8000 is already in use. Cleaning up..."
    lsof -ti:8000 | xargs kill -9 2>/dev/null || true
    sleep 2
    echo "✅ Port 8000 freed"
fi

echo ""
echo "🚀 Starting Vision Agents backend..."
echo ""

# Start the backend
cd "$(dirname "$0")"
uv run python main_hybrid.py
