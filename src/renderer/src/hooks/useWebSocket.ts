import { useEffect, useRef, useCallback, useState } from 'react'

interface UseWebSocketOptions {
    url: string
    onMessage: (data: unknown) => void
    enabled: boolean
}

interface UseWebSocketReturn {
    connected: boolean
    send: (data: unknown) => void
}

/**
 * WebSocket hook with auto-reconnect.
 * Retries every 2 seconds on disconnect.
 */
export function useWebSocket({
    url,
    onMessage,
    enabled
}: UseWebSocketOptions): UseWebSocketReturn {
    const wsRef = useRef<WebSocket | null>(null)
    const reconnectRef = useRef<NodeJS.Timeout | null>(null)
    const [connected, setConnected] = useState(false)

    const connect = useCallback(() => {
        if (wsRef.current?.readyState === WebSocket.OPEN) return

        try {
            const ws = new WebSocket(url)

            ws.onopen = () => {
                setConnected(true)
                console.log('[WS] Connected')
            }

            ws.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data)
                    onMessage(data)
                } catch {
                    // Parse error — ignore
                }
            }

            ws.onclose = () => {
                setConnected(false)
                wsRef.current = null

                // Auto-reconnect
                if (enabled) {
                    reconnectRef.current = setTimeout(connect, 2000)
                }
            }

            ws.onerror = () => {
                ws.close()
            }

            wsRef.current = ws
        } catch {
            // Connection error — retry
            if (enabled) {
                reconnectRef.current = setTimeout(connect, 2000)
            }
        }
    }, [url, onMessage, enabled])

    useEffect(() => {
        if (enabled) {
            connect()
        }

        return () => {
            if (reconnectRef.current) clearTimeout(reconnectRef.current)
            if (wsRef.current) wsRef.current.close()
        }
    }, [enabled, connect])

    const send = useCallback((data: unknown) => {
        const ws = wsRef.current
        if (ws?.readyState === WebSocket.OPEN) {
            const message = JSON.stringify(data)
            ws.send(message)
            console.log('[WS] Sent frame, size:', Math.round(message.length / 1024), 'KB')
        } else {
            console.warn('[WS] Cannot send - WebSocket not open, state:', ws?.readyState)
        }
    }, [])

    return { connected, send }
}
