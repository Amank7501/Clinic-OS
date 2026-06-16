/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-geist-sans)', 'Inter', '-apple-system', 'sans-serif'],
        mono: ['var(--font-geist-mono)', 'JetBrains Mono', 'monospace'],
      },
      colors: {
        surface: {
          0: '#08090c',
          1: '#0e1016',
          2: '#141720',
          3: '#1c2030',
        },
        accent: {
          DEFAULT: '#3b82f6',
          soft: '#1d4ed8',
          muted: 'rgba(59,130,246,0.15)',
        },
        border: {
          DEFAULT: 'rgba(255,255,255,0.07)',
          strong: 'rgba(255,255,255,0.12)',
          accent: 'rgba(59,130,246,0.3)',
        },
        text: {
          primary: '#f1f5f9',
          secondary: '#94a3b8',
          muted: '#475569',
          disabled: '#334155',
        },
        status: {
          success: '#10b981',
          'success-bg': 'rgba(16,185,129,0.1)',
          warning: '#f59e0b',
          'warning-bg': 'rgba(245,158,11,0.1)',
          danger: '#ef4444',
          'danger-bg': 'rgba(239,68,68,0.1)',
          info: '#3b82f6',
          'info-bg': 'rgba(59,130,246,0.1)',
        },
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'gradient-mesh': 'radial-gradient(at 40% 20%, rgba(59,130,246,0.05) 0px, transparent 50%), radial-gradient(at 80% 0%, rgba(99,102,241,0.05) 0px, transparent 50%)',
      },
      boxShadow: {
        'glass': '0 1px 0 0 rgba(255,255,255,0.05), 0 4px 24px 0 rgba(0,0,0,0.4)',
        'glass-sm': '0 1px 0 0 rgba(255,255,255,0.04), 0 2px 8px 0 rgba(0,0,0,0.3)',
        'accent': '0 0 0 1px rgba(59,130,246,0.3), 0 4px 16px rgba(59,130,246,0.15)',
        'glow-sm': '0 0 12px rgba(59,130,246,0.2)',
      },
      keyframes: {
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'slide-up': { from: { transform: 'translateY(8px)', opacity: '0' }, to: { transform: 'translateY(0)', opacity: '1' } },
        'pulse-dot': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.4' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.2s ease-out',
        'slide-up': 'slide-up 0.25s ease-out',
        'pulse-dot': 'pulse-dot 2s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
