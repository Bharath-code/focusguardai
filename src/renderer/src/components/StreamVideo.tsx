/**
 * Stream Video Component for Vision Agents Integration
 * 
 * This component connects to GetStream Edge and sends video
 * for Vision Agents to process in real-time.
 */

import React, { useEffect, useState } from 'react'
import {
  StreamVideo,
  StreamCall,
  StreamVideoClient,
  Camera,
  useCallState,
} from '@stream-io/video-react-sdk'
import '@stream-io/video-react-sdk/dist/css/styles.css'

interface StreamVideoComponentProps {
  apiKey: string
  userId: string
  token: string
  callType: string
  callId: string
  onConnected?: () => void
  onDisconnected?: () => void
}

export const StreamVideoComponent: React.FC<StreamVideoComponentProps> = ({
  apiKey,
  userId,
  token,
  callType,
  callId,
  onConnected,
  onDisconnected,
}) => {
  const [client, setClient] = useState<StreamVideoClient | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    console.log('[StreamVideo] Initializing Stream client...')
    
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
      console.log('[StreamVideo] Client initialized successfully')
    } catch (err) {
      console.error('[StreamVideo] Failed to initialize client:', err)
      setError('Failed to initialize Stream client')
    }

    return () => {
      if (client) {
        client.disconnectUser()
        console.log('[StreamVideo] Client disconnected')
      }
    }
  }, [apiKey, userId, token])

  if (error) {
    return (
      <div style={{ 
        padding: '20px', 
        color: '#ef4444', 
        textAlign: 'center',
        fontSize: '14px'
      }}>
        <p>❌ {error}</p>
        <p style={{ fontSize: '12px', color: '#999' }}>
          Check console for details
        </p>
      </div>
    )
  }

  if (!client) {
    return (
      <div style={{ 
        padding: '20px', 
        color: '#666', 
        textAlign: 'center',
        fontSize: '14px'
      }}>
        <p>🔄 Connecting to Stream...</p>
      </div>
    )
  }

  return (
    <StreamVideo client={client}>
      <StreamCallWrapper
        client={client}
        callType={callType}
        callId={callId}
        onConnected={onConnected}
        onDisconnected={onDisconnected}
      />
    </StreamVideo>
  )
}

interface StreamCallWrapperProps {
  client: StreamVideoClient
  callType: string
  callId: string
  onConnected?: () => void
  onDisconnected?: () => void
}

const StreamCallWrapper: React.FC<StreamCallWrapperProps> = ({
  client,
  callType,
  callId,
  onConnected,
  onDisconnected,
}) => {
  const call = client.call(callType, callId)

  useEffect(() => {
    console.log('[StreamCall] Joining call:', callType, callId)
    
    call.join({ create: true })
      .then(() => {
        console.log('[StreamCall] ✅ Successfully joined call')
        onConnected?.()
      })
      .catch((err) => {
        console.error('[StreamCall] ❌ Failed to join call:', err)
        setError('Failed to join call')
      })

    return () => {
      console.log('[StreamCall] Leaving call...')
      call.leave()
        .then(() => {
          console.log('[StreamCall] Left call successfully')
          onDisconnected?.()
        })
        .catch((err) => {
          console.error('[StreamCall] Error leaving call:', err)
        })
    }
  }, [call, callType, callId])

  const [error, setError] = useState<string | null>(null)

  if (error) {
    return (
      <div style={{ 
        padding: '20px', 
        color: '#ef4444', 
        textAlign: 'center',
        fontSize: '14px'
      }}>
        <p>❌ {error}</p>
      </div>
    )
  }

  return (
    <StreamCall call={call}>
      <VideoPreview />
    </StreamCall>
  )
}

const VideoPreview: React.FC = () => {
  const { cameraState, localVideoTracks } = useCallState()
  const [hasPermission, setHasPermission] = useState(false)

  useEffect(() => {
    console.log('[VideoPreview] Camera state:', cameraState)
    console.log('[VideoPreview] Local video tracks:', localVideoTracks.length)
    
    if (localVideoTracks.length > 0) {
      setHasPermission(true)
      console.log('[VideoPreview] ✅ Camera permission granted, video active')
    }
  }, [cameraState, localVideoTracks])

  if (!hasPermission) {
    return (
      <div style={{ 
        padding: '20px', 
        color: '#666', 
        textAlign: 'center',
        fontSize: '14px'
      }}>
        <p>📷 Requesting camera access...</p>
        <p style={{ fontSize: '12px' }}>
          Please allow camera access when prompted
        </p>
      </div>
    )
  }

  return (
    <div style={{ 
      width: '100%', 
      height: '200px',
      background: '#000',
      borderRadius: '8px',
      overflow: 'hidden',
      position: 'relative'
    }}>
      {/* Stream SDK will render video here automatically */}
      <div style={{
        position: 'absolute',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        color: '#fff',
        fontSize: '14px'
      }}>
        📹 Video Active
      </div>
    </div>
  )
}

export default StreamVideoComponent
