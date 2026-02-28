import {
    app,
    BrowserWindow,
    ipcMain,
    systemPreferences,
    dialog,
    shell
} from 'electron'
import { join } from 'path'
import { spawn, type ChildProcess } from 'child_process'
import { TrayManager } from './tray'
import { OverlayManager } from './overlay'
import { DetectionServer } from './detection-server'
import {
    sendNotification,
    sendDistractionNotification
} from './notifications'
import {
    speakDistraction,
    speakRecovery,
    speakMilestone,
    speakFiveMinWarning,
    speakBreakStart,
    speakBreakStaring,
    speakBreakEnding,
    setTTSEnabled
} from './tts'
import type {
    FocusStatus,
    SessionMode,
    SessionState,
    FocusScore,
    DetectionEvent,
    DetectionResponse
} from '../shared/types'

/* ── State ─────────────────────────────────────────── */

let mainWindow: BrowserWindow | null = null
const trayManager = new TrayManager()
const overlayManager = new OverlayManager()
const detectionServer = new DetectionServer()

let sessionActive = false
let sessionMode: SessionMode = 'work'
let remainingSeconds = 25 * 60
let totalSeconds = 25 * 60
let timerInterval: NodeJS.Timeout | null = null
let soundEnabled = true
let currentStatus: FocusStatus = 'FOCUSED'
let distractionCount = 0
let lastDistractionTime = 0

const focusScore: FocusScore = {
    current: 100,
    focusedFrames: 0,
    distractedEvents: 0,
    longestStreak: 0,
    currentStreak: 0,
    awayTime: 0
}

const events: DetectionEvent[] = []

/* ── Window Creation ───────────────────────────────── */

function createMainWindow(): BrowserWindow {
    mainWindow = new BrowserWindow({
        width: 340,
        height: 480,
        show: false,
        frame: false,
        resizable: false,
        transparent: true,
        hasShadow: true,
        skipTaskbar: true,
        alwaysOnTop: true,
        vibrancy: 'under-window',
        visualEffectState: 'active',
        webPreferences: {
            preload: join(__dirname, '../preload/index.js'),
            contextIsolation: true,
            nodeIntegration: false
        }
    })

    if (process.env['ELECTRON_RENDERER_URL']) {
        mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
    } else {
        mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
    }

    mainWindow.on('blur', () => {
        // Don't hide on blur - this causes issues when switching spaces
        // Only hide when explicitly clicked or app is quitting
        // if (mainWindow && !mainWindow.isDestroyed()) {
        //     mainWindow.hide()
        // }
    })

    return mainWindow
}

function toggleWindow(): void {
    if (!mainWindow || mainWindow.isDestroyed()) {
        mainWindow = createMainWindow()
    }

    if (mainWindow.isVisible()) {
        mainWindow.hide()
    } else {
        // Position below tray icon
        const tray = trayManager['tray']
        if (tray) {
            const trayBounds = tray.getBounds()
            const windowBounds = mainWindow.getBounds()

            const x = Math.round(
                trayBounds.x + trayBounds.width / 2 - windowBounds.width / 2
            )
            const y = Math.round(trayBounds.y + trayBounds.height + 4)

            mainWindow.setPosition(x, y)
        }

        mainWindow.show()
        mainWindow.focus()
    }
}

/* ── Session Management ────────────────────────────── */

function resetScore(): void {
    focusScore.current = 100
    focusScore.focusedFrames = 0
    focusScore.distractedEvents = 0
    focusScore.longestStreak = 0
    focusScore.currentStreak = 0
    focusScore.awayTime = 0
    events.length = 0
    distractionCount = 0
    lastDistractionTime = 0
}

function startSession(): void {
    if (sessionActive) return

    console.log('[Main] Starting session...')
    sessionActive = true
    sessionMode = 'work'
    remainingSeconds = 25 * 60
    totalSeconds = 25 * 60
    currentStatus = 'FOCUSED'

    resetScore()
    trayManager.updateStatus('FOCUSED', 'work')
    overlayManager.show()
    overlayManager.updateState('FOCUSED', 'work')

    startTimer()
    broadcastState()
    
    // Keep window visible during session
    if (mainWindow && !mainWindow.isVisible()) {
        mainWindow.show()
    }
    
    console.log('[Main] Session started')
}

function stopSession(): void {
    sessionActive = false
    stopTimer()

    const debrief = {
        score: computeScore(),
        distractionCount: focusScore.distractedEvents,
        longestStreak: focusScore.longestStreak,
        awayTime: focusScore.awayTime,
        totalDuration: totalSeconds - remainingSeconds,
        events: [...events]
    }

    trayManager.updateStatus('idle')
    overlayManager.hide()

    mainWindow?.webContents.send('session:debrief', debrief)
    sendNotification('session_end')
}

function startTimer(): void {
    stopTimer()

    timerInterval = setInterval(() => {
        if (remainingSeconds <= 0) {
            handleTimerEnd()
            return
        }

        remainingSeconds--

        // Milestone: 5 min warning in work mode
        if (sessionMode === 'work' && remainingSeconds === 5 * 60) {
            speakFiveMinWarning()
        }

        // Milestone: 10 min focus (if streak is 600 seconds)
        if (
            sessionMode === 'work' &&
            focusScore.currentStreak === 600
        ) {
            speakMilestone(10)
            sendNotification('milestone')
        }

        // Break ending warning (30s left)
        if (sessionMode === 'break' && remainingSeconds === 30) {
            speakBreakEnding()
        }

        broadcastState()
    }, 1000)
}

function stopTimer(): void {
    if (timerInterval) {
        clearInterval(timerInterval)
        timerInterval = null
    }
}

function handleTimerEnd(): void {
    stopTimer()

    if (sessionMode === 'work') {
        // Show debrief, then start break
        const debrief = {
            score: computeScore(),
            distractionCount: focusScore.distractedEvents,
            longestStreak: focusScore.longestStreak,
            awayTime: focusScore.awayTime,
            totalDuration: totalSeconds,
            events: [...events]
        }

        mainWindow?.webContents.send('session:debrief', debrief)
        sendNotification('session_end')

        // Auto-start break after 5 seconds
        setTimeout(() => {
            sessionMode = 'break'
            remainingSeconds = 5 * 60
            totalSeconds = 5 * 60
            currentStatus = 'FOCUSED'
            trayManager.updateStatus('FOCUSED', 'break')
            overlayManager.updateState('FOCUSED', 'break')
            speakBreakStart()
            sendNotification('break_start')
            startTimer()
            broadcastState()
        }, 5000)
    } else {
        // Break ended, start new work session
        sessionMode = 'work'
        remainingSeconds = 25 * 60
        totalSeconds = 25 * 60
        currentStatus = 'FOCUSED'
        resetScore()
        trayManager.updateStatus('FOCUSED', 'work')
        overlayManager.updateState('FOCUSED', 'work')
        startTimer()
        broadcastState()
    }
}

function computeScore(): number {
    const totalFrames = Math.max(totalSeconds - remainingSeconds, 1)
    const base = (focusScore.focusedFrames / totalFrames) * 100
    const penalty = focusScore.distractedEvents * 3
    return Math.max(0, Math.min(100, Math.round(base - penalty)))
}

/* ── Detection Handling ────────────────────────────── */

function handleDetection(response: DetectionResponse): void {
    if (!sessionActive) return

    console.log('[Main] 🔴 Detection result:', response.status, response.reason)
    const prevStatus = currentStatus
    currentStatus = response.status

    // Record event
    events.push({
        timestamp: Date.now(),
        status: response.status,
        reason: response.reason,
        confidence: response.confidence
    })

    // Update focus score
    if (response.status === 'FOCUSED') {
        focusScore.focusedFrames++
        focusScore.currentStreak++
        focusScore.longestStreak = Math.max(
            focusScore.longestStreak,
            focusScore.currentStreak
        )

        // Recovery after distraction
        if (prevStatus === 'DISTRACTED' && focusScore.currentStreak >= 60) {
            console.log('[Main] ✅ Recovery after distraction')
            speakRecovery()
            sendNotification('recovery')
        }
    } else if (response.status === 'DISTRACTED') {
        console.log('[Main] 📱📱📱 DISTRACTED! Phone detected!')
        focusScore.distractedEvents++
        focusScore.currentStreak = 0
        distractionCount++

        const remainMin = Math.ceil(remainingSeconds / 60)
        const isRepeat = Date.now() - lastDistractionTime < 120000
        lastDistractionTime = Date.now()

        console.log('[Main] 🔴 Triggering notification and TTS...')
        speakDistraction(remainMin, isRepeat)
        sendDistractionNotification(remainMin)
    } else if (response.status === 'AWAY') {
        console.log('[Main] 👋 AWAY - user left camera')
        focusScore.awayTime++
        // Streak pauses but doesn't reset
    } else if (response.status === 'FACE_DETECTED' && sessionMode === 'break') {
        console.log('[Main] 🔵 BREAK - Face detected (screen staring)')
        speakBreakStaring()
        sendNotification('break_staring')
    }

    focusScore.current = computeScore()

    // Update visuals - THIS TRIGGERS THE RED GLOW!
    console.log('[Main] 🎨 Updating tray and overlay to:', currentStatus, sessionMode)
    trayManager.updateStatus(currentStatus, sessionMode)
    overlayManager.updateState(currentStatus, sessionMode)
    broadcastState()
}

/* ── State Broadcasting ────────────────────────────── */

function broadcastState(): void {
    if (!mainWindow || mainWindow.isDestroyed()) return

    const state: SessionState = {
        mode: sessionMode,
        remainingSeconds,
        totalSeconds,
        focusStatus: currentStatus,
        focusScore: { ...focusScore },
        soundEnabled,
        aiStatus: useRealBackend ? 'online' : (detectionServer.isRunning ? 'online' : 'offline'),
        events: []
    }

    console.log(`[Main] Broadcasting state: AI=${state.aiStatus}, useRealBackend=${useRealBackend}, mode=${sessionMode}`)
    mainWindow.webContents.send('session:state', state)
}

/* ── IPC Handlers ──────────────────────────────────── */

function registerIPC(): void {
    console.log('[Main] Registering IPC handlers...')
    
    ipcMain.on('session:start', () => {
        console.log('[Main] IPC: session:start received')
        startSession()
    })
    
    ipcMain.on('session:stop', () => {
        console.log('[Main] IPC: session:stop received')
        stopSession()
    })

    ipcMain.on('session:toggle-sound', () => {
        console.log('[Main] IPC: session:toggle-sound received')
        soundEnabled = !soundEnabled
        setTTSEnabled(soundEnabled)
        broadcastState()
    })

    ipcMain.on('session:send-frame', (_event, frameData: string) => {
        if (!sessionActive || !detectionServer.isRunning) return

        try {
            const response = JSON.parse(frameData) as DetectionResponse
            handleDetection(response)
        } catch {
            // Frame processing error — silent fail
        }
    })

    // Direct detection result from renderer WebSocket
    ipcMain.on('detection:result', (_event, response: DetectionResponse) => {
        console.log('[Main] IPC: detection:result received', response)
        handleDetection(response)
    })
    
    // HACKATHON DEMO: Simulate phone detection with keyboard shortcut
    ipcMain.on('demo:trigger-distraction', () => {
        console.log('[Main] 🎭 DEMO: Simulating phone detection...')
        handleDetection({
            status: 'DISTRACTED',
            reason: 'phone',
            confidence: 0.85,
            score_delta: -5
        })
    })
    
    console.log('[Main] IPC handlers registered')
}

/* ── App Lifecycle ─────────────────────────────────── */

let useRealBackend = false
let pythonProcess: ChildProcess | null = null
let streamConfig: { apiKey: string; userId: string; token: string; callType: string; callId: string } | null = null

async function getStreamConfig(): Promise<boolean> {
    try {
        const http = await import('http')
        return new Promise((resolve) => {
            http.get('http://127.0.0.1:8000/config', (res) => {
                let data = ''
                res.on('data', (chunk) => { data += chunk })
                res.on('end', () => {
                    try {
                        streamConfig = JSON.parse(data)
                        console.log('[Main] ✅ Got Stream config:', streamConfig.callType + '/' + streamConfig.callId)
                        resolve(true)
                    } catch {
                        resolve(false)
                    }
                })
            }).on('error', () => resolve(false))
            setTimeout(() => resolve(false), 3000)
        })
    } catch {
        return false
    }
}

function spawnPythonBackend(): Promise<boolean> {
    return new Promise((resolve) => {
        const binaryName = process.platform === 'win32' ? 'focusguard-backend.exe' : 'focusguard-backend'

        // Find the packaged binary (in production it will be inside the resources folder)
        const binaryPath = app.isPackaged
            ? join(process.resourcesPath, binaryName)
            : join(__dirname, '../../backend/dist', binaryName)

        console.log(`[Main] Attempting to spawn Python backend at: ${binaryPath}`)

        try {
            pythonProcess = spawn(binaryPath, ['local'], {
                detached: false,
                stdio: 'pipe'
            })

            pythonProcess.stdout?.on('data', (data) => {
                const output = data.toString()
                console.log(`[Python] ${output.trim()}`)
                if (output.includes('Uvicorn running on')) {
                    resolve(true)
                }
            })

            pythonProcess.stderr?.on('data', (data) => {
                console.error(`[Python API Error] ${data.toString().trim()}`)
            })

            pythonProcess.on('error', (err) => {
                console.error('[Main] Failed to spawn Python binary:', err)
                resolve(false)
            })

            pythonProcess.on('exit', (code) => {
                console.log(`[Main] Python backend exited with code ${code}`)
                pythonProcess = null
                resolve(false)
            })

            // Timeout after 10s if it doesn't print the success message
            setTimeout(() => {
                if (pythonProcess) resolve(false)
            }, 10000)

        } catch (err) {
            console.error('[Main] Exception spawning Python binary:', err)
            resolve(false)
        }
    })
}

app.whenReady().then(async () => {
    // macOS: hide dock icon (menu bar app only)
    app.dock?.hide()

    // Check and request camera permission on macOS
    console.log('[Main] Checking camera permission...')
    const cameraAccess = systemPreferences.getMediaAccessStatus('camera')
    console.log(`[Main] Current camera access: ${cameraAccess}`)
    
    if (cameraAccess !== 'granted') {
        console.log('[Main] Requesting camera access...')
        const granted = await systemPreferences.askForMediaAccess('camera')
        console.log(`[Main] Camera access granted: ${granted}`)
        if (!granted) {
            console.error('[Main] Camera access denied by user')
            // Show dialog to guide user
            dialog.showMessageBox({
                type: 'warning',
                title: 'Camera Access Required',
                message: 'FocusGuard needs camera access to detect distractions.',
                detail: 'Please go to System Settings → Privacy & Security → Camera and grant access to Electron.',
                buttons: ['Open Settings', 'OK']
            }).then((result) => {
                if (result.response === 0) {
                    // Open System Settings
                    shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Camera')
                }
            })
        }
    } else {
        console.log('[Main] Camera access already granted')
    }

    // Try connecting to Python backend first (maybe user ran `npm run dev:backend`)
    try {
        const http = await import('http')

        const checkHealth = () => new Promise<boolean>((resolve) => {
            const req = http.get('http://127.0.0.1:8000/health', (res) => {
                if (res.statusCode !== 200) {
                    resolve(false)
                    return
                }
                
                let data = ''
                res.on('data', (chunk) => { data += chunk })
                res.on('end', () => {
                    try {
                        const health = JSON.parse(data)
                        // Check if it's a real backend (not mock)
                        const isRealBackend = health.mode === 'local' || 
                                           health.mode === 'vision_agents_hybrid' ||
                                           health.mode === 'agent'
                        resolve(isRealBackend)
                    } catch {
                        resolve(false)
                    }
                })
            })
            req.on('error', () => resolve(false))
            req.setTimeout(1000, () => {
                req.destroy()
                resolve(false)
            })
        })

        let backendAlive = false
        const isDev = !!process.env['ELECTRON_RENDERER_URL']
        const maxRetries = isDev ? 15 : 1
        for (let i = 0; i < maxRetries; i++) {
            backendAlive = await checkHealth()
            if (backendAlive) break
            if (i < maxRetries - 1) {
                console.log(`[Main] Waiting for external Python backend... (${i + 1}/${maxRetries})`)
                await new Promise(r => setTimeout(r, 1000))
            }
        }

        if (backendAlive) {
            useRealBackend = true
            console.log('[Main] ✅ Python backend detected externally — using real YOLO detection')
        } else {
            console.log('[Main] No external Python backend detected. Attempting to spawn bundled binary...')
            const spawned = await spawnPythonBackend()
            if (spawned) {
                useRealBackend = true
                console.log('[Main] ✅ Bundled Python backend running.')
            } else {
                throw new Error('Python backend not running and failed to spawn')
            }
        }
    } catch {
        // Fall back to mock detection server
        console.log('[Main] Python backend not found — starting mock detection server')
        try {
            await detectionServer.start()
            console.log('[Main] ✅ Mock detection server started on :8000')
        } catch (err) {
            console.error('[Main] ⚠ Detection server failed to start:', err)
        }
    }

    // Create windows
    createMainWindow()
    overlayManager.create()
    overlayManager.hide()

    // Create tray
    trayManager.create(toggleWindow)

    // Register IPC
    registerIPC()
    
    // Get Stream configuration for Vision Agents
    const gotStreamConfig = await getStreamConfig()
    if (gotStreamConfig && streamConfig) {
        console.log('[Main] 🎯 Vision Agents Stream config ready')
        // Pass config to renderer
        mainWindow?.webContents.send('stream:config', streamConfig)
    }
    
    // Send initial state to renderer
    setTimeout(() => {
        console.log('[Main] Sending initial state to renderer...')
        broadcastState()
    }, 500)

    // Show the window right after app starts so user knows it's running
    toggleWindow()

    console.log('[Main] FocusGuard.ai ready')
})

app.on('window-all-closed', () => {
    // Don't quit — it's a menu bar app
})

app.on('before-quit', () => {
    if (pythonProcess) {
        pythonProcess.kill()
    }
    detectionServer.stop()
    trayManager.destroy()
    overlayManager.destroy()
})
