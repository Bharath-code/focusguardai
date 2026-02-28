import React from 'react'

interface SoundToggleProps {
    enabled: boolean
    onToggle: () => void
}

export const SoundToggle: React.FC<SoundToggleProps> = ({
    enabled,
    onToggle
}) => {
    return (
        <button
            onClick={onToggle}
            className="flex items-center gap-2 px-1 py-1 rounded-md
                 hover:bg-white/[0.03] transition-colors w-full text-left"
        >
            <span className="text-sm">{enabled ? '🔊' : '🔇'}</span>
            <span className="text-xs text-muted">Sound</span>
            <div className="ml-auto relative">
                <div
                    className="w-8 h-[18px] rounded-full transition-colors duration-200"
                    style={{
                        backgroundColor: enabled
                            ? 'rgba(34, 197, 94, 0.3)'
                            : 'rgba(255, 255, 255, 0.06)'
                    }}
                >
                    <div
                        className="absolute top-[3px] w-3 h-3 rounded-full transition-all duration-200"
                        style={{
                            backgroundColor: enabled ? '#22c55e' : '#6b7280',
                            left: enabled ? '18px' : '3px'
                        }}
                    />
                </div>
            </div>
        </button>
    )
}
