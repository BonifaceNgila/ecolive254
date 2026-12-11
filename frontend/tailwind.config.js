import typography from '@tailwindcss/typography'

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // EcoLive 254 corporate colours: GREEN #315d34, BROWN #815229 and WHITE only (from the Eco-Live newsletter).
        // Every scale below collapses onto those three, so any class used anywhere stays on-brand:
        //   #315d34 green: text, headings, buttons, dark bands      #2a502d darker green: hover only
        //   #815229 brown: labels, quotes, secondary text          #6a4322 darker brown: hover only
        //   #e8d3bc light brown: highlights on green (dark brown is unreadable on green)
        //   #f4f7f4 / #e6eee6 / #c9d9ca: faint green tints for panels and borders; #f8f3ee / #efe4d9: faint brown tints
        // brand and sun are kept as aliases so older class names map onto green and brown.
        forest: { 50: '#f4f7f4', 100: '#e6eee6', 200: '#c9d9ca', 300: '#c9d9ca', 400: '#315d34', 500: '#315d34', 600: '#315d34', 700: '#315d34', 800: '#2a502d', 900: '#315d34', 950: '#315d34' },
        brand: { 50: '#f4f7f4', 100: '#e6eee6', 200: '#c9d9ca', 400: '#315d34', 500: '#315d34', 600: '#315d34', 700: '#2a502d' },
        coast: { 50: '#f8f3ee', 100: '#efe4d9', 500: '#815229', 600: '#815229', 700: '#6a4322' },
        sun: { 100: '#efe4d9', 400: '#e8d3bc', 500: '#815229' },
        ink: { 500: '#815229', 700: '#315d34', 900: '#315d34' },
        paper: { DEFAULT: '#ffffff', 2: '#f4f7f4', 3: '#e6eee6' },
      },
      fontFamily: {
        // Newsletter fonts: Canva Sans Bold titles → Open Sans; Etna body → Fredoka (closest free match); Montserrat caps labels
        display: ['"Open Sans"', 'Arial', 'sans-serif'],
        sans: ['Fredoka', 'system-ui', 'Arial', 'sans-serif'],
        caps: ['Montserrat', 'Arial', 'sans-serif'],
      },
      boxShadow: { card: '0 10px 30px -12px rgba(16, 37, 10, 0.18)' },
    },
  },
  plugins: [typography],
}
