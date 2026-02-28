/**
 * FocusGuard Stream Video Component
 * Connects to GetStream Edge for Vision Agents processing
 */

import React, { useEffect, useState, useRef } from 'react'
import {
  StreamVideo,
  StreamCall,
  StreamVideoClient,
  VideoPreview,
} from '@stream-io/video-react-sdk'
import '@stream-io/video-react-sdk/dist/css/styles.css'

interface StreamIntegrationProps {
  enabled: boolean
  apiKey: string
  userId: string
  token: string
  callType: string
  callId: string
  onConnected?: () => void
  onVideoActive?: () => void
}

export const StreamIntegration: React.FC<StreamIntegrationProps> = ({
  enabled,
  apiKey,
  userId,
  token,
  callType,
  callId,
  onConnected,
  onVideoActive,
}) => {
  const [client, setClient] = useState<StreamVideoClient | null>(null)
  const [call, setCall] = useState<any>(null)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<'disconnected' | 'connecting' | 'connected'>('disconnected')

  useEffect(() => {
    if (!enabled || !apiKey || !token) {
      return
    }

    console.log('[Stream] Initializing Stream Video Client...')
    setStatus('connecting')

    try {
      const streamClient = new StreamVideoClient({
        apiKey,
        user: {
          id: userId,
          name: 'FocusGuard User',
        },
        token,
      })

      setClient(streamClient)
      console.log('[Stream] ✅ Client initialized')

      // Create and join call
      const streamCall = streamClient.call(callType, callId)
      
      streamCall.join({ create: true })
        .then(() => {
          console.log('[Stream] ✅ Joined call:', callType, callId)
          setCall(streamCall)
          setStatus('connected')
          onConnected?.()
        })
        .catch((err) => {
          console.error('[Stream] ❌ Failed to join call:', err)
          setError(`Failed to join call: ${err.message}`)
          setStatus('disconnected')
        })

      return () => {
        console.log('[Stream] Cleaning up...')
        streamCall.leave().catch(console.error)
        streamClient.disconnectUser().catch(console.error)
      }

    } catch (err) {
      console.error('[Stream] ❌ Initialization failed:', err)
      setError(`Failed to initialize: ${err.message}`)
      setStatus('disconnected')
    }
  }, [enabled, apiKey, userId, token, callType, callId, onConnected])

  if (error) {
    return (
      <div style={{ 
        padding: '15px', 
        background: '#fef2f2',
        border: '1px solid #ef4444',
        borderRadius: '8px',
        color: '#dc2626',
        fontSize: '13px'
      }}>
        <strong>❌ Stream Connection Error</strong>
        <p style={{ margin: '8px 0 0 0' }}>{error}</p>
        <p style={{ margin: '8px 0 0 0', fontSize: '11px', color: '#666' }}>
          Check console for details
        </p>
      </div>
    )
  }

  if (status === 'connecting') {
    return (
      <div style={{ 
        padding: '15px', 
        background: '#fef3c7',
        border: '1px solid #f59e0b',
        borderRadius: '8px',
        color: '#d97706',
        fontSize: '13px',
        textAlign: 'center'
      }}>
        🔄 Connecting to GetStream Edge...
      </div>
    )
  }

  if (status === 'connected' && client && call) {
    return (
      <StreamVideo client={client}>
        <StreamCall call={call}>
          <VideoStatus onVideoActive={onVideoActive} />
        </StreamCall>
      </StreamVideo>
    )
  }

  return null
}

interface VideoStatusProps {
  onVideoActive?: () => void
}

const VideoStatus: React.FC<VideoStatusProps> = ({ onVideoActive }) => {
  const [videoActive, setVideoActive] = useState(false)
  const prevActive = useRef(false)

  // Stream SDK automatically handles camera permissions and video preview
  // The VideoPreview component will show the local video

  useEffect(() => {
    if (videoActive && !prevActive.current) {
      console.log('[VideoStatus] ✅ Video active - streaming to GetStream Edge')
      onVideoActive?.()
    }
    prevActive.current = videoActive
  }, [videoActive, onVideoActive])

  return (
    <div style={{ 
      padding: '10px',
      background: '#064e3b',
      borderRadius: '8px',
      color: '#6ee7b7',
      fontSize: '12px',
      textAlign: 'center'
    }}>
      <div style={{ fontSize: '16px', marginBottom: '5px' }}>📹</div>
      <div>Connected to GetStream Edge</div>
      <div style={{ fontSize: '11px', opacity: 0.8, marginTop: '5px' }}>
        {videoActive ? '✓ Video Active' : 'Waiting for camera...'}
      </div>
      {/* Stream SDK renders video automatically */}
      <div style={{ marginTop: '10px' }}>
        <VideoPreview />
      </div>
    </div>
  )
}

export default StreamIntegration
