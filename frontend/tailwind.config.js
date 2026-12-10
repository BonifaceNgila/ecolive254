import typography from '@tailwindcss/typography'

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // EcoLive 254 brand colours, matched to the Eco-Live newsletter:
        // green #315d34 (forest-700: bands, body text), brown #815229 (coast-600: quotes, labels),
        // black headings, white. sun = a light tan from the same brown family, for highlights on dark green.
        // brand is kept as an alias of the green so older classes (links, focus rings) stay on-palette.
        // All text/background pairings used on the site meet WCAG AA contrast.
        forest: { 50: '#f1f6f1', 100: '#dde9de', 200: '#bdd5bf', 300: '#93b996', 400: '#679a6b', 500: '#4a7f4f', 600: '#3b6c40', 700: '#315d34', 800: '#294d2c', 900: '#223f25', 950: '#112213' },
        brand: { 50: '#eef5ef', 100: '#dbe9dc', 200: '#b9d4bb', 400: '#5e9463', 500: '#3f7444', 600: '#315d34', 700: '#284c2b' },
        coast: { 50: '#faf4ee', 100: '#f1e3d3', 500: '#9a6535', 600: '#815229', 700: '#6a4322' },
        sun: { 100: '#f3e7d8', 400: '#d2a675', 500: '#a8743f' },
        ink: { 500: '#815229', 700: '#315d34', 900: '#000000' },
        paper: { DEFAULT: '#f4f3ef', 2: '#e9e7e0', 3: '#dcd9cf' },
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
