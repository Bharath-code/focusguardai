/**
 * FocusGuard Stream Video Integration
 * Connects Electron app to GetStream Edge for Vision Agents
 */

import { ipcRenderer } from 'electron'

let streamClient: any = null
let call: any = null
let localStream: MediaStream | null = null

interface StreamConfig {
    apiKey: string
    userId: string
    token: string
    callType: string
    callId: string
}

/**
 * Initialize Stream Video and join call
 */
export async function connectToStream(config: StreamConfig): Promise<boolean> {
    console.log('[Stream] Connecting to GetStream Edge...')
    console.log('[Stream] Config:', { 
        apiKey: config.apiKey.substring(0, 8) + '...', 
        callType: config.callType,
        callId: config.callId 
    })

    try {
        // Dynamically import Stream SDK
        const { StreamVideoClient, Call } = await import('@stream-io/video-react-sdk')

        // Create client
        streamClient = new StreamVideoClient({
            apiKey: config.apiKey,
            user: {
                id: config.userId,
                name: 'FocusGuard User',
            },
            token: config.token,
        })

        console.log('[Stream] ✅ Client created')

        // Join call
        call = streamClient.call(config.callType, config.callId)
        await call.join({ create: true })

        console.log('[Stream] ✅ Joined call successfully')

        // Get camera stream
        localStream = await navigator.mediaDevices.getUserMedia({
            video: {
                width: { ideal: 640 },
                height: { ideal: 480 },
                frameRate: { ideal: 1, max: 5 }
            },
            audio: false
        })

        console.log('[Stream] ✅ Camera stream obtained')

        // Publish camera to Stream
        const cameraTrack = localStream.getVideoTracks()[0]
        if (cameraTrack) {
            await call.camera.enable()
            console.log('[Stream] ✅ Camera published to GetStream Edge')
        }

        // Listen for vision agents events
        call.on('call:custom_event', (event: any) => {
            console.log('[Stream] Received event from Vision Agents:', event)
            if (event.type === 'focus_state') {
                // Forward to main process
                ipcRenderer.send('detection:result', event.data)
            }
        })

        return true

    } catch (error) {
        console.error('[Stream] ❌ Connection failed:', error)
        return false
    }
}

/**
 * Disconnect from Stream
 */
export async function disconnectFromStream(): Promise<void> {
    console.log('[Stream] Disconnecting...')

    if (localStream) {
        localStream.getTracks().forEach(track => track.stop())
        localStream = null
    }

    if (call) {
        await call.leave()
        call = null
    }

    if (streamClient) {
        await streamClient.disconnectUser()
        streamClient = null
    }

    console.log('[Stream] ✅ Disconnected')
}

/**
 * Check if connected
 */
export function isConnected(): boolean {
    return call !== null && localStream !== null
}
