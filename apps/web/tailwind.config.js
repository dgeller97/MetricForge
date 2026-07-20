/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#102a43',
        forge: { 50: '#effcf9', 100: '#c6f7e9', 500: '#16a394', 600: '#0f8177', 700: '#0c665f' },
      },
      boxShadow: { panel: '0 12px 38px rgba(16, 42, 67, 0.08)' },
      fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
};
