import React from 'react'

interface FocusScoreBarProps {
    score: number
}

function getScoreColor(score: number): string {
    if (score >= 80) return '#22c55e'
    if (score >= 60) return '#eab308'
    if (score >= 40) return '#f97316'
    return '#ef4444'
}

export const FocusScoreBar: React.FC<FocusScoreBarProps> = ({ score }) => {
    const color = getScoreColor(score)
    const clampedScore = Math.max(0, Math.min(100, score))

    return (
        <div className="flex items-center gap-3 px-1">
            <span className="text-xs text-muted font-medium tracking-wide uppercase">
                Score
            </span>
            <div className="score-bar-track flex-1">
                <div
                    className="score-bar-fill"
                    style={{
                        width: `${clampedScore}%`,
                        backgroundColor: color
                    }}
                />
            </div>
            <span
                className="text-sm font-bold tabular-nums min-w-[28px] text-right"
                style={{ color }}
            >
                {clampedScore}
            </span>
        </div>
    )
}
