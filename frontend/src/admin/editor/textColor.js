// Text colour for the story editor. Saves safe HTML that the site understands:
//   corporate colours  <span class="tc-brown">…</span>        (also tc-green, tc-white)
//   exact colours      <span data-color="#1a2b3c">…</span>    (the site applies only valid hex codes)
// The inline style is added for the editor's own display; the site's sanitiser removes it and
// rebuilds the colour from data-color (lib/richtext.js).
import { Mark, mergeAttributes } from '@tiptap/react'
import { TEXT_COLORS, isHex } from '../../lib/colorText'

const NAMED = new Set(TEXT_COLORS.map((c) => c.key))

export const TextColor = Mark.create({
  name: 'textColor',
  addAttributes() {
    return {
      color: {
        default: null,
        parseHTML: (el) => {
          const named = [...el.classList].find((c) => c.startsWith('tc-'))?.slice(3)
          if (named && NAMED.has(named)) return named
          const hex = el.getAttribute('data-color')
          return isHex(hex) ? hex.toLowerCase() : null
        },
        renderHTML: ({ color }) => {
          if (NAMED.has(color)) return { class: `tc-${color}` }
          if (isHex(color)) return { 'data-color': color, style: `color: ${color}` }
          return {}
        },
      },
    }
  },
  parseHTML() {
    return [{ tag: 'span[data-color]' }, { tag: 'span[class*="tc-"]' }]
  },
  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes), 0]
  },
  addCommands() {
    return {
      setTextColor: (color) => ({ chain }) => chain().setMark(this.name, { color }).run(),
      unsetTextColor: () => ({ chain }) => chain().unsetMark(this.name).run(),
    }
  },
})
