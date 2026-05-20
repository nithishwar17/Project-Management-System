/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: '#0D0D0F',
        card: '#161618',
        accent: '#7C6FFF',
        success: '#2ECC71',
        danger: '#E74C3C',
        warning: '#F39C12',
        primary: '#F0F0F0',
        muted: '#6B6B80',
        border: '#2A2A2E',
        cardHover: '#1D1D21'
      },
      fontFamily: {
        sans: ['"DM Mono"', 'monospace'],
        heading: ['"Syne"', 'sans-serif']
      }
    },
  },
  plugins: [],
}
