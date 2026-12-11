// The organisation's name is "Ecolive Kenya" (no hyphen, no "254"). Renames it in content already stored:
// site settings, programmes, stories, gallery captions, team cards, partners and testimonials.
// Web addresses and emails are left alone (e.g. facebook.com/EcoLive254, x.com/EcoliveKenya),
// and page addresses (slugs) are not changed, so existing links keep working.
const NB = '(?<![\\/\\w.@-])' // not inside a URL, email or identifier
const RULES = [
  [new RegExp(NB + 'Eco-?Live ?254', 'gi'), 'Ecolive Kenya'],
  [/Eco-Live/g, 'Ecolive'],
  [/ECO-LIVE/g, 'ECOLIVE'],
  [new RegExp(NB + 'EcoLive(?![\\w])', 'g'), 'Ecolive'],
]
export const rename = (text) => {
  if (typeof text !== 'string' || !text) return text
  let t = text
  for (const [re, rep] of RULES) t = t.replace(re, rep)
  return t
}

export async function up(conn) {
  const [settings] = await conn.query('SELECT `key`, value FROM settings')
  for (const r of settings) {
    const before = typeof r.value === 'string' ? r.value : JSON.stringify(r.value)
    const after = rename(before)
    if (after !== before) await conn.query('UPDATE settings SET value = ? WHERE `key` = ?', [after, r.key])
  }
  const tables = {
    programs: ['title', 'summary', 'body'],
    posts: ['title', 'excerpt', 'body', 'author'],
    gallery: ['title'],
    team: ['name', 'role', 'bio'],
    partners: ['name'],
    testimonials: ['name', 'role', 'quote'],
  }
  for (const [table, cols] of Object.entries(tables)) {
    const [rows] = await conn.query(`SELECT id, ${cols.join(', ')} FROM ${table}`)
    for (const row of rows) {
      const changed = cols.filter((c) => rename(row[c]) !== row[c])
      if (changed.length) {
        await conn.query(`UPDATE ${table} SET ${changed.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`, [...changed.map((c) => rename(row[c])), row.id])
      }
    }
  }
}
