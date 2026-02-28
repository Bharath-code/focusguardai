/**
 * Safe wrapper around the preload-exposed focusGuard API.
 * Falls back to no-ops if the preload hasn't loaded yet (e.g., in browser dev mode).
 */

type Callback = (data: unknown) => void
type Unsub = () => void

const noop = (): void => { }
const noopUnsub = (): Unsub => noop

function getApi() {
    return (window as any).focusGuard
}

export const api = {
    startSession: (): void => getApi()?.startSession?.(),

    stopSession: (): void => getApi()?.stopSession?.(),

    toggleSound: (): void => getApi()?.toggleSound?.(),

    sendDetectionResult: (result: unknown): void =>
        getApi()?.sendDetectionResult?.(result),

    onSessionState: (cb: Callback): Unsub =>
        getApi()?.onSessionState?.(cb) ?? noop,

    onSessionDebrief: (cb: Callback): Unsub =>
        getApi()?.onSessionDebrief?.(cb) ?? noop,

    onOverlayUpdate: (cb: Callback): Unsub =>
        getApi()?.onOverlayUpdate?.(cb) ?? noop,

    get isAvailable(): boolean {
        return !!getApi()
    }
}
