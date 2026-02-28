import React from 'react'

interface StatusIndicatorProps {
    status: 'online' | 'offline' | 'reconnecting'
}

const STATUS_CONFIG: Record<string, { color: string; label: string }> = {
    online: { color: '#22c55e', label: 'AI Online' },
    offline: { color: '#ef4444', label: 'AI Offline' },
    reconnecting: { color: '#eab308', label: 'Reconnecting...' }
}

export const StatusIndicator: React.FC<StatusIndicatorProps> = ({ status }) => {
    const config = STATUS_CONFIG[status] || STATUS_CONFIG.offline

    return (
        <div className="flex items-center gap-2 px-1">
            <span className="text-sm">🤖</span>
            <span
                className="w-1.5 h-1.5 rounded-full"
                style={{
                    backgroundColor: config.color,
                    boxShadow: `0 0 6px ${config.color}66`
                }}
            />
            <span className="text-xs text-muted">{config.label}</span>
        </div>
    )
}
