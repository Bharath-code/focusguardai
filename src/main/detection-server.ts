import { WebSocketServer, WebSocket } from 'ws'
import type { DetectionResponse, SessionMode } from '../shared/types'

/**
 * Mock detection server — simulates Vision-Agents SDK responses.
 * Runs a local WebSocket server on port 8000.
 *
 * Detection logic:
 *   - Randomly toggles between states to simulate real behavior
 *   - In 'work' mode: mostly FOCUSED, occasional DISTRACTED/AWAY
 *   - In 'break' mode: mostly no detection, occasional FACE_DETECTED
 */
export class DetectionServer {
    private wss: WebSocketServer | null = null
    private _isRunning = false
    private frameCount = 0
    private lastDistractedFrame = -999

    get isRunning(): boolean {
        return this._isRunning
    }

    start(): Promise<void> {
        return new Promise((resolve, reject) => {
            try {
                this.wss = new WebSocketServer({ port: 8000, host: '127.0.0.1' })

                this.wss.on('listening', () => {
                    this._isRunning = true
                    console.log('[DetectionServer] Listening on ws://127.0.0.1:8000')
                    resolve()
                })

                this.wss.on('connection', (ws: WebSocket) => {
                    console.log('[DetectionServer] Client connected')

                    ws.on('message', (data: Buffer) => {
                        try {
                            const msg = JSON.parse(data.toString())
                            const response = this.processFrame(msg.mode || 'work')
                            ws.send(JSON.stringify(response))
                        } catch (err) {
                            console.error('[DetectionServer] Frame processing error:', err)
                        }
                    })

                    ws.on('close', () => {
                        console.log('[DetectionServer] Client disconnected')
                    })
                })

                this.wss.on('error', (err) => {
                    console.error('[DetectionServer] Server error:', err)
                    this._isRunning = false
                    reject(err)
                })
            } catch (err) {
                reject(err)
            }
        })
    }

    stop(): void {
        if (this.wss) {
            this.wss.close()
            this.wss = null
            this._isRunning = false
            this.frameCount = 0
            console.log('[DetectionServer] Stopped')
        }
    }

    /**
     * Simulate detection based on mode.
     * Uses probabilistic state transitions for realistic demo behavior.
     */
    private processFrame(mode: SessionMode): DetectionResponse {
        this.frameCount++
        const sinceLastDistraction = this.frameCount - this.lastDistractedFrame

        if (mode === 'work') {
            return this.processWorkFrame(sinceLastDistraction)
        }
        return this.processBreakFrame()
    }

    private processWorkFrame(sinceLastDistraction: number): DetectionResponse {
        const rand = Math.random()

        // Every ~45–90 seconds, simulate a phone distraction
        if (sinceLastDistraction > 45 && rand < 0.025) {
            this.lastDistractedFrame = this.frameCount
            return {
                status: 'DISTRACTED',
                reason: 'phone',
                confidence: 0.82 + Math.random() * 0.15,
                score_delta: -5
            }
        }

        // Rare AWAY detection (~2% chance)
        if (rand < 0.02) {
            return {
                status: 'AWAY',
                reason: 'no_face',
                confidence: 0.9 + Math.random() * 0.1,
                score_delta: 0
            }
        }

        // Default: FOCUSED
        return {
            status: 'FOCUSED',
            reason: null,
            confidence: 0.95 + Math.random() * 0.05,
            score_delta: 1
        }
    }

    private processBreakFrame(): DetectionResponse {
        const rand = Math.random()

        // During break, ~15% chance of detecting screen staring
        if (rand < 0.15) {
            return {
                status: 'FACE_DETECTED',
                reason: 'screen_staring',
                confidence: 0.85 + Math.random() * 0.1,
                score_delta: -2
            }
        }

        return {
            status: 'FOCUSED',
            reason: null,
            confidence: 0.9,
            score_delta: 0
        }
    }
}
