import React, { useState, useEffect } from 'react'
import { api } from './lib/api'

const COLORS: Record<string, string> = {
    FOCUSED: '#22c55e',
    DISTRACTED: '#ef4444',
    AWAY: '#eab308',
    FACE_DETECTED: '#3b82f6',
    idle: 'transparent'
}

const ANIMATIONS: Record<string, string> = {
    FOCUSED: 'pulse 3s ease-in-out infinite',
    DISTRACTED: 'pulse 1s ease-in-out infinite',
    AWAY: 'none',
    FACE_DETECTED: 'breathe 4s ease-in-out infinite',
    idle: 'none'
}

interface OverlayState {
    status: string
    mode?: string
}

const Overlay: React.FC = () => {
    const [state, setState] = useState<OverlayState>({ status: 'idle' })

    useEffect(() => {
        const unsub = api.onOverlayUpdate((data) => {
            setState(data as OverlayState)
        })
        return unsub
    }, [])

    const status = state.mode === 'break' ? 'FACE_DETECTED' : state.status
    const color = COLORS[status] || 'transparent'
    const animation = ANIMATIONS[status] || 'none'
    const opacity = status === 'idle' ? 0 : status === 'AWAY' ? 0.15 : 0.35

    if (status === 'idle') return null

    return (
        <div
            style={{
                position: 'fixed',
                inset: 0,
                pointerEvents: 'none',
                zIndex: 9999
            }}
        >
            {/* Top edge */}
            <div
                style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    height: '3px',
                    background: color,
                    opacity,
                    animation,
                    boxShadow: `0 0 20px 4px ${color}`
                }}
            />
            {/* Bottom edge */}
            <div
                style={{
                    position: 'absolute',
                    bottom: 0,
                    left: 0,
                    right: 0,
                    height: '3px',
                    background: color,
                    opacity,
                    animation,
                    boxShadow: `0 0 20px 4px ${color}`
                }}
            />
            {/* Left edge */}
            <div
                style={{
                    position: 'absolute',
                    top: 0,
                    bottom: 0,
                    left: 0,
                    width: '3px',
                    background: color,
                    opacity,
                    animation,
                    boxShadow: `0 0 20px 4px ${color}`
                }}
            />
            {/* Right edge */}
            <div
                style={{
                    position: 'absolute',
                    top: 0,
                    bottom: 0,
                    right: 0,
                    width: '3px',
                    background: color,
                    opacity,
                    animation,
                    boxShadow: `0 0 20px 4px ${color}`
                }}
            />
        </div>
    )
}

export default Overlay
