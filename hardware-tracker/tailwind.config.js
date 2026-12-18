/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./client/index.html', './client/src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Display"',
          '"SF Pro Text"',
          'system-ui',
          'sans-serif',
        ],
        mono: [
          '"SF Mono"',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Monaco',
          'Consolas',
          'monospace',
        ],
      },
      colors: {
        ios: {
          blue: 'var(--ios-blue)',
          green: 'var(--ios-green)',
          orange: 'var(--ios-orange)',
          red: 'var(--ios-red)',
          purple: 'var(--ios-purple)',
          teal: 'var(--ios-teal)',
          pink: 'var(--ios-pink)',
          indigo: 'var(--ios-indigo)',
          bg: 'var(--ios-bg)',
          surface: 'var(--ios-surface)',
          elevated: 'var(--ios-surface-elevated)',
          fill: 'var(--ios-fill)',
          separator: 'var(--ios-separator)',
          label: 'var(--ios-label)',
          secondary: 'var(--ios-secondary-label)',
          tertiary: 'var(--ios-tertiary-label)',
        },
      },
      boxShadow: {
        'ios-sm': '0 1px 3px rgba(0, 0, 0, 0.06), 0 1px 2px rgba(0, 0, 0, 0.04)',
        'ios-md': '0 4px 16px rgba(0, 0, 0, 0.08), 0 1px 4px rgba(0, 0, 0, 0.04)',
        'ios-lg': '0 12px 36px rgba(0, 0, 0, 0.14), 0 4px 12px rgba(0, 0, 0, 0.06)',
        'ios-island': '0 10px 30px rgba(0, 0, 0, 0.25)',
      },
      transitionTimingFunction: {
        'ios-spring': 'cubic-bezier(0.32, 0.72, 0, 1)',
      },
    },
  },
  plugins: [],
};
