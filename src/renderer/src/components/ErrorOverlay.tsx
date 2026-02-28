import React from 'react'

interface ErrorOverlayProps {
    isVisible: boolean
}

export const ErrorOverlay: React.FC<ErrorOverlayProps> = ({ isVisible }) => {
    if (!isVisible) return null

    return (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center p-6 bg-black/80 backdrop-blur-md fade-in text-center">

            <div className="relative mb-4">
                <div className="absolute inset-0 bg-red-500/20 rounded-full animate-ping"></div>
                <div className="relative flex items-center justify-center w-16 h-16 rounded-full bg-red-500/10 border border-red-500/30">
                    <span className="text-2xl">⚠️</span>
                </div>
            </div>

            <h2 className="text-lg font-semibold tracking-tight text-white mb-2">
                AI Engine Disconnected
            </h2>

            <p className="text-sm text-red-200/80 leading-relaxed balance-text mb-6">
                FocusGuard lost connection to the local detection server.
                <br /><br />
                Attempting to reconnect...
            </p>

            <div className="flex gap-2 items-center text-xs font-mono text-white/50">
                <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span>
                <span>STATUS: OFFLINE</span>
            </div>

        </div>
    )
}
