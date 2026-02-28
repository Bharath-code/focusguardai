import React from 'react'

interface CameraIndicatorProps {
    active: boolean
}

export const CameraIndicator: React.FC<CameraIndicatorProps> = ({ active }) => {
    if (!active) return null

    return (
        <div className="flex items-center gap-2 px-1 py-1">
            <span className="text-xs text-muted">Camera</span>
            <span
                className="w-2 h-2 rounded-full"
                style={{
                    backgroundColor: active ? '#22c55e' : '#ef4444',
                    boxShadow: active ? '0 0 6px #22c55e66' : 'none',
                    animation: active ? 'pulse 2s ease-in-out infinite' : 'none'
                }}
            />
        </div>
    )
}
