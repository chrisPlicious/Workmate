import type { Config } from 'tailwindcss'
import typography from '@tailwindcss/typography'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Open Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Poppins', '"Open Sans"', 'system-ui', 'sans-serif'],
      },
      colors: {
        primary: {
          DEFAULT: '#116BF8',
          50: '#F0F7FF',
          100: '#E0EFFF',
          500: '#116BF8',
          600: '#05269B',
          700: '#031B6E',
        },
        'on-primary': '#FFFFFF',
        secondary: {
          DEFAULT: '#21BCEE',
        },
        cta: {
          DEFAULT: '#116BF8',
          hover: '#05269B',
        },
        surface: {
          DEFAULT: '#F8FAFC',
          low: '#F1F5F9',
          variant: '#DCE3EB',
          glass: 'rgba(255, 255, 255, 0.7)',
          lowest: '#FFFFFF',
        },
        'surface-container': {
          DEFAULT: '#F8FAFC',
          low: '#F1F5F9',
          high: '#DCE3EB',
          highest: '#878EA0',
          lowest: '#FFFFFF',
        },
        'on-surface': '#000000',
        'on-surface-variant': '#878EA0',
        outline: '#878EA0',
        'outline-variant': '#DCE3EB',
        error: {
          DEFAULT: '#EF4444',
        },
        'on-error': '#FFFFFF',
        'error-container': '#FEE2E2',
        'on-error-container': '#7F1D1D',
      },
      screens: {
        sm: '640px',
        md: '768px',
        lg: '1024px',
        xl: '1280px',
      },
      animation: {
        blob: 'blob 7s infinite',
      },
      keyframes: {
        blob: {
          '0%': {
            transform: 'translate(0px, 0px) scale(1)',
          },
          '33%': {
            transform: 'translate(30px, -50px) scale(1.1)',
          },
          '66%': {
            transform: 'translate(-20px, 20px) scale(0.9)',
          },
          '100%': {
            transform: 'translate(0px, 0px) scale(1)',
          },
        },
      },
    },
  },
  plugins: [typography],
} satisfies Config
