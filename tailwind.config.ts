import type { Config } from 'tailwindcss'
import typography from '@tailwindcss/typography'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        primary: {
          DEFAULT: '#185FA5',
          50: '#EBF3FC',
          100: '#C1D9FF',
          500: '#1960a6',
          600: '#185FA5',
          700: '#004883',
        },
        'on-primary': '#ffffff',
        surface: {
          DEFAULT: '#f7f9fb',
          low: '#f2f4f6',
          variant: '#e0e3e5',
          lowest: '#ffffff',
        },
        'surface-container': {
          DEFAULT: '#e8eaed',
          low: '#f2f4f6',
          high: '#dde0e3',
          highest: '#d7dade',
          lowest: '#ffffff',
        },
        'on-surface': '#191c1e',
        'on-surface-variant': '#424751',
        outline: '#727782',
        'outline-variant': '#c2c6d2',
        error: {
          DEFAULT: '#ba1a1a',
        },
        'on-error': '#ffffff',
        'error-container': '#ffdad6',
        'on-error-container': '#410002',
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
