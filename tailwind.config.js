/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        surface: '#0d131f',
        'surface-lowest': '#080e19',
        'surface-low': '#141b28',
        'surface-mid': '#1a2232',
        'surface-high': '#242d3f',
        'surface-bright': '#313c52',
        'on-surface': '#dde4f4',
        'on-surface-muted': '#94a6be',
        'hud-cyan': '#00e5ff',
        'hud-cyan-soft': '#38bdf8',
        'hud-cyan-light': '#c3f5ff',
        'hud-amber': '#f59e0b',
        'hud-amber-bright': '#ffb95f',
        'hud-emerald': '#34d399',
        'hud-emerald-bright': '#6ffbbe',
        'hud-danger': '#ef4444',
        'hud-border': 'rgba(56, 189, 248, 0.22)',
      },
      fontFamily: {
        sans: ['"Space Grotesk"', '"Noto Sans TC"', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        'hud-panel': '0 10px 30px rgba(4, 8, 16, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.06)',
        'hud-cyan': '0 0 18px rgba(0, 229, 255, 0.28)',
        'hud-amber': '0 0 20px rgba(245, 158, 11, 0.42)',
      },
    },
  },
  plugins: [],
};
