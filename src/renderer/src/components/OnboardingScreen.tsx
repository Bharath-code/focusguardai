import React, { useState, useEffect } from 'react'

interface OnboardingScreenProps {
    onComplete: () => void
}

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({ onComplete }) => {
    const [permissionStatus, setPermissionStatus] = useState<PermissionState | 'unknown'>('unknown')
    const [isRequesting, setIsRequesting] = useState(false)

    useEffect(() => {
        console.log('[Onboarding] Checking camera permission...')
        // Check current status if possible (Chrome/Edge/Electron)
        if (navigator.permissions && navigator.permissions.query) {
            navigator.permissions.query({ name: 'camera' as PermissionName })
                .then((result) => {
                    console.log('[Onboarding] Camera permission:', result.state)
                    setPermissionStatus(result.state)
                    result.onchange = () => setPermissionStatus(result.state)
                    
                    // Auto-complete if already granted
                    if (result.state === 'granted') {
                        console.log('[Onboarding] Camera already granted, auto-completing...')
                        setTimeout(() => onComplete(), 500)
                    }
                })
                .catch((err) => {
                    console.error('[Onboarding] Permission check failed:', err)
                    // On error, just show the button
                })
        } else {
            console.log('[Onboarding] Permissions API not available')
        }
    }, [])

    const handleRequestAccess = async () => {
        console.log('[Onboarding] Requesting camera access...')
        setIsRequesting(true)
        try {
            // Explicitly request video
            const stream = await navigator.mediaDevices.getUserMedia({ video: true })
            console.log('[Onboarding] Camera access granted!')
            // Success! Immediately stop the stream since we just wanted permission
            stream.getTracks().forEach(track => track.stop())
            setPermissionStatus('granted')

            // Artificial delay for smooth transition
            setTimeout(() => {
                console.log('[Onboarding] Calling onComplete...')
                onComplete()
            }, 500)
        } catch (err) {
            console.error('[Onboarding] Camera access denied', err)
            setPermissionStatus('denied')
        } finally {
            setIsRequesting(false)
        }
    }

    return (
        <div className="flex flex-col items-center justify-center h-full gap-5 fade-in px-4 text-center">

            <div className="flex items-center justify-center w-16 h-16 rounded-full bg-white/5 border border-white/10 mb-2">
                <span className="text-2xl">📸</span>
            </div>

            <div className="space-y-2 w-full">
                <h2 className="text-lg font-semibold tracking-tight text-white/90">
                    Camera Access Required
                </h2>
                <p className="text-xs text-muted/80 leading-relaxed balance-text">
                    FocusGuard uses your webcam to detect distractions completely locally. No video is ever recorded or sent to the cloud.
                </p>
            </div>

            <div className="w-full mt-4 space-y-2">
                {permissionStatus === 'denied' ? (
                    <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-400">
                        Camera access was denied. Please enable it in your system preferences to use FocusGuard.
                    </div>
                ) : (
                    <button
                        onClick={handleRequestAccess}
                        disabled={isRequesting || permissionStatus === 'granted'}
                        className={`btn-primary w-full flex items-center justify-center gap-2 ${permissionStatus === 'granted' ? 'bg-green-500 hover:bg-green-500' : ''
                            }`}
                        style={{ height: '40px' }}
                    >
                        {isRequesting ? (
                            'Requesting...'
                        ) : permissionStatus === 'granted' ? (
                            <>
                                <span>Granted</span>
                                <span>✓</span>
                            </>
                        ) : (
                            'Grant Access'
                        )}
                    </button>
                )}
                
                {/* Skip button for testing */}
                <button
                    onClick={() => {
                        console.log('[Onboarding] Skip clicked')
                        onComplete()
                    }}
                    className="text-xs text-muted hover:text-white transition-colors w-full py-2"
                    style={{ marginTop: '8px' }}
                >
                    Skip for now
                </button>
            </div>
        </div>
    )
}
