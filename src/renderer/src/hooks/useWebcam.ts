import { useRef, useCallback, useEffect } from 'react'

interface UseWebcamOptions {
    enabled: boolean
    onFrame: (base64: string) => void
    fps?: number
}

/**
 * Webcam capture hook using requestAnimationFrame for reliable frame capture.
 */
export function useWebcam({ enabled, onFrame, fps = 1 }: UseWebcamOptions): void {
    const videoRef = useRef<HTMLVideoElement | null>(null)
    const canvasRef = useRef<HTMLCanvasElement | null>(null)
    const streamRef = useRef<MediaStream | null>(null)
    const animationFrameRef = useRef<number | null>(null)
    const lastFrameTimeRef = useRef<number>(0)
    const onFrameRef = useRef(onFrame)
    const enabledRef = useRef(enabled)
    const fpsRef = useRef(fps)
    
    // Keep refs updated
    useEffect(() => {
        onFrameRef.current = onFrame
    }, [onFrame])
    
    useEffect(() => {
        enabledRef.current = enabled
    }, [enabled])
    
    useEffect(() => {
        fpsRef.current = fps
    }, [fps])

    const captureFrame = useCallback((timestamp: number) => {
        if (!enabledRef.current || !videoRef.current || !canvasRef.current) {
            animationFrameRef.current = null
            return
        }
        
        // Check if enough time has passed for target FPS
        const frameInterval = 1000 / fpsRef.current
        if (timestamp - lastFrameTimeRef.current < frameInterval) {
            animationFrameRef.current = requestAnimationFrame(captureFrame)
            return
        }
        
        lastFrameTimeRef.current = timestamp
        
        try {
            const ctx = canvasRef.current.getContext('2d')
            if (!ctx) {
                animationFrameRef.current = requestAnimationFrame(captureFrame)
                return
            }

            ctx.drawImage(videoRef.current, 0, 0, 640, 480)
            const base64 = canvasRef.current.toDataURL('image/jpeg', 0.6)
            const stripped = base64.replace(/^data:image\/jpeg;base64,/, '')
            
            console.log('[Webcam] Frame captured via RAF, calling onFrame...')
            onFrameRef.current(stripped)
        } catch (err) {
            console.error('[Webcam] Frame capture error:', err)
        }
        
        animationFrameRef.current = requestAnimationFrame(captureFrame)
    }, [])

    const startCapture = useCallback(async () => {
        try {
            console.log('[Webcam] Requesting camera access...')
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { 
                    width: { ideal: 640 }, 
                    height: { ideal: 480 }, 
                    frameRate: { ideal: 30, max: 60 } 
                }
            })

            console.log('[Webcam] Camera access granted!')
            streamRef.current = stream

            if (!videoRef.current) {
                videoRef.current = document.createElement('video')
                videoRef.current.setAttribute('playsinline', '')
                videoRef.current.muted = true
            }

            videoRef.current.srcObject = stream
            await videoRef.current.play()
            console.log('[Webcam] Video playing, starting RAF capture loop...')

            if (!canvasRef.current) {
                canvasRef.current = document.createElement('canvas')
                canvasRef.current.width = 640
                canvasRef.current.height = 480
            }
            
            // Start RAF capture loop
            lastFrameTimeRef.current = 0
            animationFrameRef.current = requestAnimationFrame(captureFrame)
            
        } catch (err) {
            console.error('[Webcam] Failed to start:', err)
            if (err instanceof Error) {
                if (err.name === 'NotAllowedError') {
                    alert('Camera access denied. Please allow camera access in System Settings.')
                } else if (err.name === 'NotFoundError') {
                    alert('No camera found. Please connect a webcam.')
                }
            }
        }
    }, [captureFrame])

    const stopCapture = useCallback(() => {
        // Cancel animation frame
        if (animationFrameRef.current) {
            cancelAnimationFrame(animationFrameRef.current)
            animationFrameRef.current = null
        }

        if (streamRef.current) {
            streamRef.current.getTracks().forEach((t) => t.stop())
            streamRef.current = null
        }

        if (videoRef.current) {
            videoRef.current.srcObject = null
        }
    }, [])

    useEffect(() => {
        if (enabled) {
            startCapture()
        } else {
            stopCapture()
        }

        return () => {
            stopCapture()
        }
    }, [enabled, startCapture, stopCapture])
}
