/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      screens: {
        xs: '440px',
        sm: '640px',
        md: '768px',
        lg: '1024px',
        xl: '1280px',
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      colors: {
        cinema: '#090a0d',
        surface: {
          DEFAULT: '#131418',
          deep: '#0d0e11',
          card: '#16181d',
          raised: '#1e2027',
          hover: '#262932',
        },
        hairline: 'rgba(255, 255, 255, 0.08)',
        crimson: {
          DEFAULT: '#e50914',
          hover: '#d80812',
        },
      },
    },
  },
  plugins: [],
};
