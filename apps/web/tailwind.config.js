/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        cinema: '#000000',
        surface: '#141414',
        elevated: '#1f1f1f',
        crimson: {
          DEFAULT: '#E50914',
          hover: '#f40612',
        },
      },
    },
  },
  plugins: [],
};
