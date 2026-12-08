import typography from '@tailwindcss/typography'

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // EcoLive 254 brand colours, taken from the ECO-LIVE logo.
        // forest = the logo's leaf & lettering green (primary: headings, dark sections; #2f641c at 700)
        // brand  = the pond / sky blue (accent: CTAs, eyebrows, links)
        // coast  = the earth brown of the hillside (secondary accent)
        // sun    = the orange-gold wildflowers (highlights)
        // All text/background pairings used on the site meet WCAG AA contrast.
        forest: { 50: '#f2f8ee', 100: '#e0efd6', 200: '#c2dfae', 300: '#98c77b', 400: '#6fae4c', 500: '#4c8f2e', 600: '#3a7a22', 700: '#2f641c', 800: '#285019', 900: '#224317', 950: '#10250a' },
        brand: { 50: '#f0f9ff', 100: '#e0f2fe', 200: '#bae6fd', 400: '#38bdf8', 500: '#0284c7', 600: '#0369a1', 700: '#075985' },
        coast: { 50: '#fbf3ec', 100: '#f5e3d3', 500: '#a0522d', 600: '#8b4513', 700: '#6f3610' },
        sun: { 100: '#fef3d6', 400: '#f5a524', 500: '#e8890c' },
        ink: { 500: '#4f5a4b', 700: '#2f392c', 900: '#151d12' },
        paper: { DEFAULT: '#f6f1e7', 2: '#ede4d1', 3: '#e3d6bb' },
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        sans: ['Manrope', 'system-ui', 'Arial', 'sans-serif'],
      },
      boxShadow: { card: '0 10px 30px -12px rgba(16, 37, 10, 0.18)' },
    },
  },
  plugins: [typography],
}
