export { }

interface FocusGuardAPI {
    startSession: () => void
    stopSession: () => void
    toggleSound: () => void
    sendDetectionResult: (result: unknown) => void
    onSessionState: (callback: (state: unknown) => void) => () => void
    onSessionDebrief: (callback: (debrief: unknown) => void) => () => void
    onOverlayUpdate: (callback: (data: unknown) => void) => () => void
}

declare global {
    interface Window {
        focusGuard: FocusGuardAPI
    }
}
