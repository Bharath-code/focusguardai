/* ── Shared Types ─────────────────────────────────────── */

export type FocusStatus = 'FOCUSED' | 'DISTRACTED' | 'AWAY' | 'FACE_DETECTED'
export type SessionMode = 'work' | 'break'
export type AppView = 'idle' | 'active' | 'debrief'
export type AIStatus = 'online' | 'offline' | 'reconnecting'

export interface DetectionResponse {
    status: FocusStatus
    reason: 'phone' | 'no_face' | 'screen_staring' | null
    confidence: number
    score_delta: number
}

export interface DetectionEvent {
    timestamp: number
    status: FocusStatus
    reason: string | null
    confidence: number
}

export interface FocusScore {
    current: number
    focusedFrames: number
    distractedEvents: number
    longestStreak: number
    currentStreak: number
    awayTime: number
}

export interface SessionState {
    mode: SessionMode
    remainingSeconds: number
    totalSeconds: number
    focusStatus: FocusStatus
    focusScore: FocusScore
    soundEnabled: boolean
    aiStatus: AIStatus
    events: DetectionEvent[]
}

export interface SessionDebrief {
    score: number
    distractionCount: number
    longestStreak: number
    awayTime: number
    totalDuration: number
    events: DetectionEvent[]
}

/* ── IPC Channel Names ───────────────────────────────── */

export const IPC = {
    START_SESSION: 'session:start',
    STOP_SESSION: 'session:stop',
    SESSION_STATE: 'session:state',
    SESSION_DEBRIEF: 'session:debrief',
    TOGGLE_SOUND: 'session:toggle-sound',
    SEND_FRAME: 'session:send-frame',
    UPDATE_OVERLAY: 'overlay:update',
    AI_STATUS: 'ai:status'
} as const
