import { Tray, nativeImage } from 'electron'
import { join } from 'path'
import type { FocusStatus, SessionMode } from '../shared/types'

/**
 * Manages the macOS menu bar tray icon.
 * Swaps icon based on focus state.
 */
export class TrayManager {
    private tray: Tray | null = null
    private onClick: (() => void) | null = null

    create(onClick: () => void): Tray {
        this.onClick = onClick

        this.tray = new Tray(nativeImage.createEmpty())
        this.tray.setTitle(' ⚪️ ')
        this.tray.setToolTip('FocusGuard.ai')

        this.tray.on('click', () => {
            this.onClick?.()
        })

        return this.tray
    }

    updateStatus(status: FocusStatus | 'idle', mode?: SessionMode): void {
        if (!this.tray) return

        let iconState: string

        if (status === 'idle') {
            iconState = 'idle'
        } else if (mode === 'break') {
            iconState = 'break'
        } else {
            switch (status) {
                case 'FOCUSED':
                    iconState = 'focused'
                    break
                case 'DISTRACTED':
                    iconState = 'distracted'
                    break
                case 'AWAY':
                case 'FACE_DETECTED':
                    iconState = 'break'
                    break
                default:
                    iconState = 'idle'
            }
        }

        const emojis: Record<string, string> = {
            idle: '⚪️',
            focused: '🟢',
            distracted: '🔴',
            break: '🔵'
        }

        const emoji = emojis[iconState] || emojis.idle
        this.tray.setTitle(` ${emoji} `)
        this.tray.setImage(nativeImage.createEmpty()) // Ensure no broken icon is shown
    }

    destroy(): void {
        if (this.tray) {
            this.tray.destroy()
            this.tray = null
        }
    }
}
