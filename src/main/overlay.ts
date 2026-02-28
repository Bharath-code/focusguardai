import { BrowserWindow, screen } from 'electron'
import { join } from 'path'
import type { FocusStatus, SessionMode } from '../shared/types'

/**
 * Creates a transparent, always-on-top, click-through overlay window
 * that displays an animated edge glow around the screen.
 */
export class OverlayManager {
    private window: BrowserWindow | null = null

    create(): BrowserWindow {
        const display = screen.getPrimaryDisplay()
        const { width, height } = display.workAreaSize

        this.window = new BrowserWindow({
            x: 0,
            y: 0,
            width: display.size.width,
            height: display.size.height,
            transparent: true,
            frame: false,
            alwaysOnTop: true,
            hasShadow: false,
            resizable: false,
            movable: false,
            focusable: false,
            skipTaskbar: true,
            type: 'panel',
            webPreferences: {
                preload: join(__dirname, '../preload/index.js')
            }
        })

        // Click-through
        this.window.setIgnoreMouseEvents(true, { forward: true })

        // Prevent showing in mission control
        this.window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })

        // Load overlay HTML
        if (process.env['ELECTRON_RENDERER_URL']) {
            this.window.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/overlay.html`)
        } else {
            this.window.loadFile(join(__dirname, '../renderer/overlay.html'))
        }

        this.window.setAlwaysOnTop(true, 'screen-saver')

        return this.window
    }

    updateState(status: FocusStatus | 'idle', mode?: SessionMode): void {
        if (!this.window || this.window.isDestroyed()) return

        this.window.webContents.send('overlay:update', { status, mode })
    }

    show(): void {
        if (this.window && !this.window.isDestroyed()) {
            this.window.show()
        }
    }

    hide(): void {
        if (this.window && !this.window.isDestroyed()) {
            this.window.hide()
        }
    }

    destroy(): void {
        if (this.window && !this.window.isDestroyed()) {
            this.window.close()
            this.window = null
        }
    }
}
