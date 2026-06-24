import type { Config } from 'tailwindcss'
import typography from '@tailwindcss/typography'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Geist', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Geist', 'system-ui', 'sans-serif'],
        mono: ['"Geist Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        primary: {
          DEFAULT: '#2C6BED',
          50: '#EEF4FF',
          100: '#DBE6FE',
          500: '#2C6BED',
          600: '#1F54C9',
          700: '#1A459E',
        },
        'on-primary': '#FFFFFF',
        cta: {
          DEFAULT: '#2C6BED',
          hover: '#1F54C9',
        },
        surface: {
          DEFAULT: '#FFFFFF',
          low: '#F3F4F6',
          variant: '#EDEFF2',
          lowest: '#FFFFFF',
        },
        'surface-container': {
          DEFAULT: '#FFFFFF',
          low: '#F3F4F6',
          high: '#EDEFF2',
          highest: '#98A2B3',
          lowest: '#FFFFFF',
        },
        'on-surface': '#1A1D21',
        'on-surface-variant': '#667085',
        outline: '#E4E7EC',
        'outline-variant': '#EFF1F4',
        error: {
          DEFAULT: '#DC2626',
        },
        'on-error': '#FFFFFF',
        'error-container': '#FEE2E2',
        'on-error-container': '#7F1D1D',
        success: {
          DEFAULT: '#16A34A',
        },
        'success-container': '#DCFCE7',
        warning: {
          DEFAULT: '#D97706',
        },
        'warning-container': '#FEF3C7',
      },
      boxShadow: {
        xs: '0 1px 2px rgba(16,24,40,.05)',
        sm: '0 1px 3px rgba(16,24,40,.08), 0 1px 2px rgba(16,24,40,.04)',
        md: '0 4px 8px -2px rgba(16,24,40,.08), 0 2px 4px -2px rgba(16,24,40,.04)',
        lg: '0 12px 16px -4px rgba(16,24,40,.08)',
      },
      screens: {
        sm: '640px',
        md: '768px',
        lg: '1024px',
        xl: '1280px',
      },
    },
  },
  plugins: [typography],
} satisfies Config
