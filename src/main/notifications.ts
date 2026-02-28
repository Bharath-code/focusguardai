import { Notification } from 'electron'

type NotificationType = 'distraction' | 'away' | 'recovery' | 'break_start' | 'break_staring' | 'session_end' | 'milestone'

interface NotificationConfig {
    title: string
    body: string
}

const NOTIFICATIONS: Record<NotificationType, NotificationConfig> = {
    distraction: {
        title: '📱 Phone Detected',
        body: 'Put it down — stay focused.'
    },
    away: {
        title: '👋 You Left',
        body: 'Come back when you\'re ready.'
    },
    recovery: {
        title: '💪 Nice Recovery',
        body: 'You\'re back in the zone.'
    },
    break_start: {
        title: '☕ Break Time',
        body: 'Step away from the screen. Rest your eyes.'
    },
    break_staring: {
        title: '👀 Rest Your Eyes',
        body: 'Look at something 20 feet away.'
    },
    session_end: {
        title: '🏆 Session Complete',
        body: 'Check your focus score!'
    },
    milestone: {
        title: '🔥 Focus Streak',
        body: '10 minutes of solid focus. Keep going.'
    }
}

/** Fire a native macOS notification */
export function sendNotification(type: NotificationType, customBody?: string): void {
    const config = NOTIFICATIONS[type]
    if (!config) return

    const notification = new Notification({
        title: config.title,
        body: customBody || config.body,
        silent: true // We handle sound via TTS
    })

    notification.show()
}

/** Get notification with remaining time interpolated */
export function sendDistractionNotification(remainingMinutes: number): void {
    sendNotification(
        'distraction',
        `Phone detected. Put it down, you've got ${remainingMinutes} minutes left.`
    )
}
