/** @type {import('tailwindcss').Config} */
module.exports = {
    content: ['./src/renderer/src/**/*.{js,ts,jsx,tsx,html}'],
    theme: {
        extend: {
            colors: {
                surface: '#0a0a0a',
                'surface-elevated': '#141414',
                'surface-border': '#1e1e1e',
                focused: '#22c55e',
                distracted: '#ef4444',
                away: '#eab308',
                'on-break': '#3b82f6',
                muted: '#6b7280'
            },
            fontFamily: {
                sans: [
                    'Inter',
                    '-apple-system',
                    'BlinkMacSystemFont',
                    'SF Pro Display',
                    'system-ui',
                    'sans-serif'
                ],
                mono: ['SF Mono', 'JetBrains Mono', 'monospace']
            },
            borderRadius: {
                xl: '12px',
                '2xl': '16px'
            },
            animation: {
                'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
                'pulse-fast': 'pulse 1s cubic-bezier(0.4, 0, 0.6, 1) infinite',
                'breathe': 'breathe 4s ease-in-out infinite',
                'score-fill': 'scoreFill 1s ease-out forwards'
            },
            keyframes: {
                breathe: {
                    '0%, 100%': { opacity: '0.4' },
                    '50%': { opacity: '0.8' }
                },
                scoreFill: {
                    '0%': { width: '0%' },
                    '100%': { width: 'var(--score-width)' }
                }
            }
        }
    },
    plugins: []
}
