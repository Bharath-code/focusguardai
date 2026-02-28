import { contextBridge, ipcRenderer } from 'electron'

export type SessionStateCallback = (state: unknown) => void
export type DebriefCallback = (debrief: unknown) => void
export type OverlayCallback = (data: unknown) => void

const api = {
    /** Start a new focus session */
    startSession: (): void => {
        console.log('[Preload] startSession called')
        ipcRenderer.send('session:start')
    },

    /** Stop the current session */
    stopSession: (): void => {
        console.log('[Preload] stopSession called')
        ipcRenderer.send('session:stop')
    },

    /** Toggle sound on/off */
    toggleSound: (): void => {
        console.log('[Preload] toggleSound called')
        ipcRenderer.send('session:toggle-sound')
    },

    /** Send detection result from renderer WebSocket */
    sendDetectionResult: (result: unknown): void =>
        ipcRenderer.send('detection:result', result),

    /** Trigger demo distraction (hackathon) */
    triggerDistraction: (): void => {
        console.log('[Preload] triggerDistraction called')
        ipcRenderer.send('demo:trigger-distraction')
    },

    /** Listen for session state updates */
    onSessionState: (callback: SessionStateCallback): (() => void) => {
        console.log('[Preload] Setting up session:state listener')
        const handler = (_event: Electron.IpcRendererEvent, state: unknown): void => {
            console.log('[Preload] Received session:state:', state)
            callback(state)
        }
        ipcRenderer.on('session:state', handler)
        return () => ipcRenderer.removeListener('session:state', handler)
    },

    /** Listen for session debrief */
    onSessionDebrief: (callback: DebriefCallback): (() => void) => {
        console.log('[Preload] Setting up session:debrief listener')
        const handler = (_event: Electron.IpcRendererEvent, debrief: unknown): void => {
            console.log('[Preload] Received session:debrief:', debrief)
            callback(debrief)
        }
        ipcRenderer.on('session:debrief', handler)
        return () => ipcRenderer.removeListener('session:debrief', handler)
    },

    /** Listen for overlay state updates */
    onOverlayUpdate: (callback: OverlayCallback): (() => void) => {
        console.log('[Preload] Setting up overlay:update listener')
        const handler = (_event: Electron.IpcRendererEvent, data: unknown): void => {
            callback(data)
        }
        ipcRenderer.on('overlay:update', handler)
        return () => ipcRenderer.removeListener('overlay:update', handler)
    },

    /** Listen for Stream config */
    onStreamConfig: (callback: (config: unknown) => void): (() => void) => {
        console.log('[Preload] Setting up stream:config listener')
        const handler = (_event: Electron.IpcRendererEvent, config: unknown): void => {
            callback(config)
        }
        ipcRenderer.on('stream:config', handler)
        return () => ipcRenderer.removeListener('stream:config', handler)
    }
}

contextBridge.exposeInMainWorld('focusGuard', api)

export type FocusGuardAPI = typeof api
