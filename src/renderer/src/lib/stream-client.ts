/**
 * GetStream WebRTC Client for FocusGuard.ai
 * 
 * This module handles WebRTC video publishing to GetStream Edge,
 * which is then processed by Vision Agents + PhoneDetectionProcessor.
 */

import type { FocusStatus, DetectionResponse } from '../shared/types'

interface StreamClientConfig {
    apiKey: string
    callType: string
    callId: string
    token: string
}

export class StreamWebRTCClient {
    private peerConnection: RTCPeerConnection | null = null
    private dataChannel: RTCDataChannel | null = null
    private stream: MediaStream | null = null
    private config: StreamClientConfig | null = null
    private eventHandlers: Map<string, Set<(data: any) => void>> = new Map()

    constructor() {}

    /**
     * Initialize WebRTC connection to GetStream Edge
     */
    async connect(config: StreamClientConfig): Promise<void> {
        this.config = config

        // Create peer connection
        this.peerConnection = new RTCPeerConnection({
            iceServers: [
                { urls: 'stun:stun.l.google.com:19302' },
                { urls: 'stun:stun1.l.google.com:19302' }
            ]
        })

        // Get webcam stream
        this.stream = await navigator.mediaDevices.getUserMedia({
            video: {
                width: { ideal: 640 },
                height: { ideal: 480 },
                frameRate: { ideal: 1, max: 5 }
            },
            audio: false
        })

        // Add video track to peer connection
        this.stream.getTracks().forEach(track => {
            if (this.peerConnection) {
                this.peerConnection.addTrack(track, this.stream!)
            }
        })

        // Set up data channel for receiving events
        this.dataChannel = this.peerConnection.createDataChannel('events')
        this.setupDataChannel()

        // Create offer
        const offer = await this.peerConnection.createOffer()
        await this.peerConnection.setLocalDescription(offer)

        // Send offer to GetStream and get answer
        const answer = await this.exchangeSignal(offer)
        await this.peerConnection.setRemoteDescription(
            new RTCSessionDescription(answer)
        )

        // Handle ICE candidates
        this.peerConnection.onicecandidate = (event) => {
            if (event.candidate) {
                this.sendIceCandidate(event.candidate)
            }
        }

        console.log('[StreamClient] Connected to GetStream Edge')
    }

    /**
     * Exchange SDP offer/answer with GetStream
     */
    private async exchangeSignal(offer: RTCSessionDescription): Promise<RTCSessionDescriptionInit> {
        if (!this.config) {
            throw new Error('Config not set')
        }

        // Call GetStream signaling API
        const response = await fetch(
            `https://chat.stream-io-api.com/v1/webrtc/offer`,
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'stream-auth-type': 'jwt',
                    'X-Stream-Client': 'vision-agents-electron',
                    'Authorization': this.config.token
                },
                body: JSON.stringify({
                    call_type: this.config.callType,
                    call_id: this.config.callId,
                    sdp_offer: offer.sdp
                })
            }
        )

        if (!response.ok) {
            const error = await response.text()
            throw new Error(`GetStream signaling failed: ${error}`)
        }

        const data = await response.json()
        return {
            type: 'answer',
            sdp: data.sdp_answer
        }
    }

    /**
     * Send ICE candidate to GetStream
     */
    private async sendIceCandidate(candidate: RTCIceCandidate): Promise<void> {
        if (!this.config || !this.peerConnection) {
            return
        }

        try {
            await fetch(
                `https://chat.stream-io-api.com/v1/webrtc/ice`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'stream-auth-type': 'jwt',
                        'X-Stream-Client': 'vision-agents-electron',
                        'Authorization': this.config.token
                    },
                    body: JSON.stringify({
                        call_type: this.config.callType,
                        call_id: this.config.callId,
                        candidate: candidate.candidate,
                        sdp_mline_index: candidate.sdpMLineIndex,
                        sdp_mid: candidate.sdpMid
                    })
                }
            )
        } catch (error) {
            console.error('[StreamClient] Failed to send ICE candidate:', error)
        }
    }

    /**
     * Set up data channel event handlers
     */
    private setupDataChannel(): void {
        if (!this.dataChannel) return

        this.dataChannel.onopen = () => {
            console.log('[StreamClient] Data channel opened')
            this.emit('channel:open', {})
        }

        this.dataChannel.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data)
                this.emit('message', data)
            } catch (error) {
                console.error('[StreamClient] Failed to parse message:', error)
            }
        }

        this.dataChannel.onclose = () => {
            console.log('[StreamClient] Data channel closed')
            this.emit('channel:close', {})
        }

        this.dataChannel.onerror = (error) => {
            console.error('[StreamClient] Data channel error:', error)
            this.emit('channel:error', error)
        }
    }

    /**
     * Subscribe to events from Vision Agents
     */
    on(event: string, handler: (data: any) => void): () => void {
        if (!this.eventHandlers.has(event)) {
            this.eventHandlers.set(event, new Set())
        }
        this.eventHandlers.get(event)!.add(handler)

        return () => {
            this.eventHandlers.get(event)?.delete(handler)
        }
    }

    /**
     * Emit event to all handlers
     */
    private emit(event: string, data: any): void {
        const handlers = this.eventHandlers.get(event)
        if (handlers) {
            handlers.forEach(handler => handler(data))
        }
    }

    /**
     * Send control message to Vision Agents
     */
    sendControl(command: string, data?: any): void {
        if (this.dataChannel && this.dataChannel.readyState === 'open') {
            this.dataChannel.send(JSON.stringify({
                type: 'control',
                command,
                data
            }))
        }
    }

    /**
     * Set session mode (work/break)
     */
    setMode(mode: 'work' | 'break'): void {
        this.sendControl('set_mode', { mode })
    }

    /**
     * Disconnect and clean up
     */
    disconnect(): void {
        // Stop webcam
        if (this.stream) {
            this.stream.getTracks().forEach(track => track.stop())
            this.stream = null
        }

        // Close data channel
        if (this.dataChannel) {
            this.dataChannel.close()
            this.dataChannel = null
        }

        // Close peer connection
        if (this.peerConnection) {
            this.peerConnection.close()
            this.peerConnection = null
        }

        this.eventHandlers.clear()
        console.log('[StreamClient] Disconnected')
    }

    /**
     * Check if connected
     */
    isConnected(): boolean {
        return (
            this.peerConnection !== null &&
            this.dataChannel !== null &&
            this.dataChannel.readyState === 'open'
        )
    }
}

/**
 * FocusGuard Stream Client - wraps StreamWebRTCClient with FocusGuard-specific logic
 */
export class FocusGuardStreamClient {
    private client: StreamWebRTCClient
    private eventHandlers: Map<string, Set<(data: DetectionResponse) => void>> = new Map()

    constructor() {
        this.client = new StreamWebRTCClient()
    }

    /**
     * Connect to Vision Agents via GetStream
     */
    async connect(apiKey: string, callType: string, callId: string, token: string): Promise<void> {
        await this.client.connect({ apiKey, callType, callId, token })

        // Listen for focus state events
        this.client.on('message', (data) => {
            if (data.type === 'focus_state') {
                this.emit('focus_state', data.data as DetectionResponse)
            }
        })
    }

    /**
     * Subscribe to focus state changes
     */
    onFocusState(handler: (data: DetectionResponse) => void): () => void {
        return this.on('focus_state', handler)
    }

    /**
     * Subscribe to internal events
     */
    on(event: string, handler: (data: DetectionResponse) => void): () => void {
        if (!this.eventHandlers.has(event)) {
            this.eventHandlers.set(event, new Set())
        }
        this.eventHandlers.get(event)!.add(handler)

        return () => {
            this.eventHandlers.get(event)?.delete(handler)
        }
    }

    /**
     * Emit event to handlers
     */
    private emit(event: string, data: DetectionResponse): void {
        const handlers = this.eventHandlers.get(event)
        if (handlers) {
            handlers.forEach(handler => handler(data))
        }
    }

    /**
     * Set session mode
     */
    setMode(mode: 'work' | 'break'): void {
        this.client.setMode(mode)
    }

    /**
     * Disconnect
     */
    disconnect(): void {
        this.client.disconnect()
    }

    /**
     * Check connection status
     */
    isConnected(): boolean {
        return this.client.isConnected()
    }
}
