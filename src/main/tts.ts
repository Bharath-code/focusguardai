import { execFile } from 'child_process'
import type { SessionMode } from '../shared/types'

/**
 * TTS engine using macOS `say` command.
 * Queues messages to avoid overlapping speech.
 */
class TTSEngine {
    private queue: string[] = []
    private speaking = false
    private _enabled = true
    private lastMessageTime = 0
    private readonly COOLDOWN_MS = 8000 // Min gap between messages

    get enabled(): boolean {
        return this._enabled
    }

    set enabled(val: boolean) {
        this._enabled = val
    }

    speak(message: string): void {
        if (!this._enabled) return

        const now = Date.now()
        if (now - this.lastMessageTime < this.COOLDOWN_MS) return

        this.queue.push(message)
        this.processQueue()
    }

    private processQueue(): void {
        if (this.speaking || this.queue.length === 0) return

        const message = this.queue.shift()!
        this.speaking = true
        this.lastMessageTime = Date.now()

        execFile('say', ['-v', 'Samantha', '-r', '185', message], (err) => {
            if (err) console.error('[TTS] Error:', err)
            this.speaking = false
            this.processQueue()
        })
    }
}

const engine = new TTSEngine()

/* ── Work Mode Messages ────────────────────────────── */

export function speakDistraction(remaining: number, isRepeat: boolean): void {
    if (isRepeat) {
        engine.speak("That's your phone again. You can do this.")
    } else {
        engine.speak(
            `Phone detected. Put it down, you've got ${remaining} minutes left.`
        )
    }
}

export function speakRecovery(): void {
    engine.speak('Nice recovery. Stay in the zone.')
}

export function speakMilestone(minutes: number): void {
    engine.speak(`${minutes} minutes of solid focus. Keep going.`)
}

export function speakFiveMinWarning(): void {
    engine.speak('Five minutes left. Strong finish.')
}

/* ── Break Mode Messages ───────────────────────────── */

export function speakBreakStart(): void {
    engine.speak('Break time. Step away from the screen.')
}

export function speakBreakStaring(): void {
    engine.speak(
        'Your eyes need rest. Look at something twenty feet away.'
    )
}

export function speakBreakEnding(): void {
    engine.speak("Break's almost over. Ready to focus?")
}

/* ── Controls ──────────────────────────────────────── */

export function setTTSEnabled(enabled: boolean): void {
    engine.enabled = enabled
}

export function isTTSEnabled(): boolean {
    return engine.enabled
}
