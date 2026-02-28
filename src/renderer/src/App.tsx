import React, { useState, useEffect, useCallback } from 'react'
import { TimerDisplay } from './components/TimerDisplay'
import { FocusScoreBar } from './components/FocusScoreBar'
import { StatusIndicator } from './components/StatusIndicator'
import { SoundToggle } from './components/SoundToggle'
import { StreamIntegration } from './components/StreamIntegration'
import { SessionDebrief } from './components/SessionDebrief'
import { OnboardingScreen } from './components/OnboardingScreen'
import { ErrorOverlay } from './components/ErrorOverlay'
import { useWebSocket } from './hooks/useWebSocket'
import { useWebcam } from './hooks/useWebcam'
import { api } from './lib/api'

// Simple Web Audio API chime
const playChime = () => {
    try {
        const AudioContext = window.AudioContext || (window as any).webkitAudioContext
        const ctx = new AudioContext()
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()

        osc.type = 'sine'
        // A pleasant high-pitched bell tone (E6)
        osc.frequency.setValueAtTime(1318.51, ctx.currentTime)

        gain.gain.setValueAtTime(0, ctx.currentTime)
        gain.gain.linearRampToValueAtTime(0.3, ctx.currentTime + 0.05)
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.5)

        osc.connect(gain)
        gain.connect(ctx.destination)

        osc.start()
        osc.stop(ctx.currentTime + 1.5)
    } catch (e) {
        console.error('Audio chime failed', e)
    }
}

interface SessionState {
    mode: 'work' | 'break'
    remainingSeconds: number
    totalSeconds: number
    focusStatus: string
    focusScore: {
        current: number
        focusedFrames: number
        distractedEvents: number
        longestStreak: number
        currentStreak: number
        awayTime: number
    }
    soundEnabled: boolean
    aiStatus: 'online' | 'offline' | 'reconnecting'
}

interface DebriefData {
    score: number
    distractionCount: number
    longestStreak: number
    awayTime: number
    totalDuration: number
    events: Array<{ timestamp: number; status: string }>
}

type AppView = 'onboarding' | 'idle' | 'active' | 'debrief'

const App: React.FC = () => {
    const [view, setView] = useState<AppView>('onboarding')
    const [state, setState] = useState<SessionState | null>(null)
    const [debrief, setDebrief] = useState<DebriefData | null>(null)
    const [streamConnected, setStreamConnected] = useState(false)
    
    // Stream config for Vision Agents (from vision_server.py)
    const streamConfig = {
        apiKey: 'de8jdfw72ts9',
        userId: 'focusguard-user',
        token: '', // Will be fetched
        callType: 'default',
        callId: 'focusguard-session'
    }

    console.log('[App] Current view:', view, 'state:', state ? 'loaded' : 'null')

    // Fetch Stream token on mount
    useEffect(() => {
        fetch('http://127.0.0.1:8000/config')
            .then(res => res.json())
            .then(data => {
                console.log('[App] ✅ Got Stream config:', data)
                streamConfig.token = data.token
                streamConfig.apiKey = data.apiKey
                streamConfig.userId = data.userId
                streamConfig.callType = data.callType
                streamConfig.callId = data.callId
            })
            .catch(err => console.error('[App] ❌ Failed to get Stream config:', err))
    }, [])

    // Listen for IPC state updates
    useEffect(() => {
        console.log('[App] Setting up IPC listeners...')
        
        const unsubState = api.onSessionState((s) => {
            console.log('[App] Received session state:', s)
            setState(s as SessionState)
            if (view === 'idle') setView('active')
        })

        const unsubDebrief = api.onSessionDebrief((d) => {
            console.log('[App] Received debrief:', d)
            setDebrief(d as DebriefData)
            setView('debrief')
        })

        return () => {
            console.log('[App] Cleaning up IPC listeners')
            unsubState()
            unsubDebrief()
        }
    }, [view])

    // WebSocket for detection server communication
    const isSessionActive = view === 'active'

    const handleDetectionResult = useCallback(
        (data: unknown) => {
            console.log('[App] 🔴 Received detection result from backend:', data)
            const result = data as { status?: string; reason?: string | null }
            if (result.status === 'DISTRACTED') {
                console.log('[App] 📱 PHONE DETECTED! Status:', result.status, 'Reason:', result.reason)
            } else if (result.status === 'FOCUSED') {
                console.log('[App] ✅ FOCUSED')
            } else if (result.status === 'AWAY') {
                console.log('[App] 👋 AWAY detected')
            }
            api.sendDetectionResult(data)
        },
        []
    )

    const { connected, send } = useWebSocket({
        url: 'ws://127.0.0.1:8000/ws',
        onMessage: handleDetectionResult,
        enabled: isSessionActive
    })

    // Webcam - only capture when WebSocket is connected
    useWebcam({
        enabled: isSessionActive && connected,
        fps: 1,
        onFrame: (base64) => {
            console.log('[App] Frame captured, WebSocket connected:', connected)
            console.log('[App] Sending frame to backend, size:', base64.length, 'bytes')

            send({
                image: base64,
                mode: state?.mode || 'work',
                session_elapsed_seconds: state
                    ? state.totalSeconds - state.remainingSeconds
                    : 0
            })
        }
    })

    const handleStart = (): void => {
        console.log('[App] ===== START SESSION CLICKED =====')
        console.log('[App] Current view:', view)
        console.log('[App] Current state:', state)
        console.log('[App] Calling api.startSession()...')
        
        if (state?.soundEnabled !== false) {
            console.log('[App] Playing chime...')
            playChime()
        }
        
        api.startSession()
        console.log('[App] api.startSession() called')
        
        setView('active')
        console.log('[App] View set to active')
        console.log('[App] Session should be starting now...')
        console.log('[App] =================================')
    }

    const handleStop = (): void => {
        api.stopSession()
    }

    const handleToggleSound = (): void => {
        api.toggleSound()
    }

    const handleDebriefDismiss = (): void => {
        if (state?.soundEnabled !== false) playChime()
        setDebrief(null)
        setView('active') // Will auto-transition when break starts
    }

    const handleOnboardingComplete = (): void => {
        setView('idle')
    }

    // HACKATHON DEMO: Keyboard shortcut to trigger distraction
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            // Cmd+D or Ctrl+D to trigger distraction
            if ((e.metaKey || e.ctrlKey) && e.key === 'd') {
                e.preventDefault()
                console.log('[App] ⌨️ DEMO: Triggering distraction via keyboard shortcut')
                api.triggerDistraction()
            }
        }

        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [])

    const aiStatus = connected ? 'online' : state?.aiStatus || 'offline'
    const showConnectionError = view === 'active' && !connected && state?.mode === 'work'
    const sessionActive = view === 'active'
    
    // Debug logging
    console.log('[App] Connection state:', { 
        connected, 
        aiStatus, 
        stateAiStatus: state?.aiStatus,
        useRealBackend: state ? 'yes' : 'no',
        sessionActive,
        view
    })

    return (
        <div className="glass w-full h-full rounded-xl overflow-hidden flex flex-col relative">
            <ErrorOverlay isVisible={showConnectionError} />

            {/* ── Header ─────────────────────────────── */}
            <div className="flex items-center gap-2 px-4 pt-4 pb-2">
                <span className="text-base">🧠</span>
                <span className="text-sm font-semibold tracking-tight text-white/90">
                    FocusGuard.ai
                </span>
            </div>

            {/* ── Content ────────────────────────────── */}
            <div className="flex-1 px-4 overflow-y-auto">
                {view === 'onboarding' && (
                    <OnboardingScreen onComplete={handleOnboardingComplete} />
                )}

                {view === 'idle' && (
                    <div className="flex flex-col items-center justify-center h-full gap-6 fade-in">
                        <div className="flex flex-col items-center gap-2">
                            <span className="text-4xl">🎯</span>
                            <p className="text-xs text-muted text-center leading-relaxed">
                                Start a 25-minute focus session.
                                <br />
                                AI will watch for distractions.
                            </p>
                        </div>
                        <button
                            onClick={handleStart}
                            className="btn-primary btn-start"
                        >
                            Start Focus
                        </button>
                    </div>
                )}

                {view === 'active' && state && (
                    <div className="flex flex-col gap-4 fade-in">
                        <TimerDisplay
                            remainingSeconds={state.remainingSeconds}
                            mode={state.mode}
                            status={state.focusStatus}
                        />
                        <FocusScoreBar score={state.focusScore.current} />
                        <button
                            onClick={handleStop}
                            className="btn-primary btn-stop"
                        >
                            Stop Session
                        </button>
                    </div>
                )}

                {view === 'debrief' && debrief && (
                    <SessionDebrief
                        score={debrief.score}
                        distractionCount={debrief.distractionCount}
                        longestStreak={debrief.longestStreak}
                        awayTime={debrief.awayTime}
                        totalDuration={debrief.totalDuration}
                        events={debrief.events}
                        onDismiss={handleDebriefDismiss}
                    />
                )}
            </div>

            {/* ── Footer ─────────────────────────────── */}
            <div className="px-4 pb-4 pt-2 flex flex-col gap-2 border-t border-white/[0.04]">
                <SoundToggle
                    enabled={state?.soundEnabled ?? true}
                    onToggle={handleToggleSound}
                />
                <div className="flex items-center justify-between">
                    <StatusIndicator status={aiStatus as 'online' | 'offline' | 'reconnecting'} />
                    {streamConfig && (
                        <div className="text-[10px] text-muted">
                            🎯 Vision Agents: {streamConnected ? '✅ Connected' : '⏳ Connecting...'}
                        </div>
                    )}
                </div>
                
                {/* Stream Video Integration for Vision Agents - DISABLED FOR NOW */}
                {/* Waiting for proper GetStream Edge connection setup */}
                {streamConfig && false && isSessionActive && (
                    <StreamIntegration
                        enabled={isSessionActive}
                        apiKey={streamConfig.apiKey}
                        userId={streamConfig.userId}
                        token={streamConfig.token}
                        callType={streamConfig.callType}
                        callId={streamConfig.callId}
                        onConnected={() => {
                            console.log('[App] ✅ Stream Video connected to GetStream Edge')
                            setStreamConnected(true)
                        }}
                        onVideoActive={() => {
                            console.log('[App] 🎥 Video active - streaming to Vision Agents')
                        }}
                    />
                )}
            </div>
        </div>
    )
}

export default App
