import React, { useMemo } from 'react'

interface SessionDebriefProps {
    score: number
    distractionCount: number
    longestStreak: number
    awayTime: number
    totalDuration: number
    events: Array<{
        timestamp: number
        status: string
    }>
    onDismiss: () => void
}

function formatDuration(seconds: number): string {
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    if (m === 0) return `${s}s`
    return `${m}m ${s}s`
}

export const SessionDebrief: React.FC<SessionDebriefProps> = ({
    score,
    distractionCount,
    longestStreak,
    awayTime,
    totalDuration,
    events,
    onDismiss
}) => {
    // Build timeline segments
    const timeline = useMemo(() => {
        if (events.length === 0) return []

        const segmentCount = Math.min(events.length, 60)
        const chunkSize = Math.max(1, Math.floor(events.length / segmentCount))

        const segments: string[] = []
        for (let i = 0; i < events.length; i += chunkSize) {
            const chunk = events.slice(i, i + chunkSize)
            const hasDist = chunk.some((e) => e.status === 'DISTRACTED')
            const hasAway = chunk.some((e) => e.status === 'AWAY')

            if (hasDist) segments.push('#ef4444')
            else if (hasAway) segments.push('#eab308')
            else segments.push('#22c55e')
        }
        return segments
    }, [events])

    const emoji = score >= 90 ? '🏆' : score >= 70 ? '💪' : score >= 50 ? '👍' : '📱'

    return (
        <div className="flex flex-col items-center gap-4 p-5 fade-in">
            {/* Header */}
            <div className="text-xs font-semibold uppercase tracking-widest text-muted">
                Session Complete
            </div>

            {/* Score */}
            <div className="flex flex-col items-center gap-0 mt-1">
                <span className="text-2xl">{emoji}</span>
                <span className="debrief-score">{score}</span>
                <span className="text-xs text-muted mt-1">Focus Score</span>
            </div>

            {/* Timeline */}
            {timeline.length > 0 && (
                <div className="w-full px-1">
                    <div className="timeline-bar">
                        {timeline.map((color, i) => (
                            <div
                                key={i}
                                className="timeline-segment"
                                style={{ backgroundColor: color }}
                            />
                        ))}
                    </div>
                    <div className="flex justify-between mt-1">
                        <span className="text-[10px] text-muted/50">0:00</span>
                        <span className="text-[10px] text-muted/50">
                            {formatDuration(totalDuration)}
                        </span>
                    </div>
                </div>
            )}

            {/* Stats Grid */}
            <div className="grid grid-cols-2 gap-2 w-full mb-2">
                <div className="stat-card bg-white/5">
                    <div className="stat-value text-blue-400">{totalDuration}</div>
                    <div className="stat-label">AI Frames Analyzed</div>
                </div>
                <div className="stat-card bg-white/5">
                    <div className="stat-value text-red-400">{distractionCount}</div>
                    <div className="stat-label">Distractions</div>
                </div>
            </div>

            <div className="grid grid-cols-2 gap-2 w-full">
                <div className="stat-card">
                    <div className="stat-value">{formatDuration(longestStreak)}</div>
                    <div className="stat-label">Best Streak</div>
                </div>
                <div className="stat-card">
                    <div className="stat-value">{formatDuration(awayTime)}</div>
                    <div className="stat-label">Time Away</div>
                </div>
            </div>

            {/* Action */}
            <button
                onClick={onDismiss}
                className="btn-primary btn-start mt-2"
            >
                Start Break (5:00)
            </button>
        </div>
    )
}
