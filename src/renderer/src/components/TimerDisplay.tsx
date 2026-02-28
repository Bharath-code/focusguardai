import React from 'react'

interface TimerDisplayProps {
    remainingSeconds: number
    mode: 'work' | 'break'
    status: string
}

function formatTime(seconds: number): string {
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
}

const STATUS_LABELS: Record<string, string> = {
    FOCUSED: 'FOCUSED',
    DISTRACTED: 'DISTRACTED',
    AWAY: 'AWAY',
    FACE_DETECTED: 'LOOK AWAY'
}

const STATUS_COLORS: Record<string, string> = {
    FOCUSED: '#22c55e',
    DISTRACTED: '#ef4444',
    AWAY: '#eab308',
    FACE_DETECTED: '#3b82f6'
}

export const TimerDisplay: React.FC<TimerDisplayProps> = ({
    remainingSeconds,
    mode,
    status
}) => {
    const color = STATUS_COLORS[status] || '#22c55e'
    const label = mode === 'break' ? 'BREAK' : (STATUS_LABELS[status] || 'FOCUSED')

    return (
        <div className="flex flex-col items-center gap-1 py-4">
            {/* Timer */}
            <div
                className="text-[48px] font-bold tracking-tighter leading-none font-mono"
                style={{ color }}
            >
                {formatTime(remainingSeconds)}
            </div>

            {/* Status Label */}
            <div className="flex items-center gap-2 mt-1">
                <span
                    className={`status-dot ${mode === 'break'
                            ? 'break'
                            : status.toLowerCase()
                        }`}
                />
                <span
                    className="text-xs font-semibold uppercase tracking-widest"
                    style={{ color }}
                >
                    {label}
                </span>
            </div>
        </div>
    )
}
