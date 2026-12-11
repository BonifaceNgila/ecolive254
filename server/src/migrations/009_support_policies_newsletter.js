// Support helplines, privacy & safeguarding pages, and newsletter sign-ups.
//  settings.support    "Need help now?" helplines + quick-exit button
//  settings.policies   Privacy policy and safeguarding statement (plain text, blank line = new paragraph)
//  subscribers         newsletter sign-ups from the website footer
// Safe to re-run: the table is created only if missing, and settings are added only if missing
// (so text already edited in the CMS is never overwritten).
// Off by default for Ecolive Kenya: turn on in CMS → Pages & Settings → Help & Safety and add the
// numbers you want to show (e.g. for reporting environmental incidents or emergencies).
export const SUPPORT = {
  enabled: false,
  quick_exit: false,
  title: 'Report an emergency',
  text: 'If you see a fire, illegal logging, pollution or anyone in danger, report it straight away.',
  lines: [
    { name: 'Police & emergency', number: '999', note: 'If someone is in immediate danger (or call 112)' },
  ],
}

const P = (...paras) => paras.join('\n\n')

export const POLICIES = {
  updated: '2026-12-08',
  privacy: P(
    'Ecolive Kenya ("we", "us") respects your privacy. This policy explains what personal information we collect through this website, why we collect it and how we protect it, in line with the Kenya Data Protection Act, 2019.',
    'What we collect. When you use our contact, volunteer, partnership or donation forms we collect the details you give us: your name, email address, phone number and your message. When you subscribe to our newsletter we collect your email address and, if you give it, your name. Our server also keeps basic technical logs (such as IP address and browser type) to keep the website secure.',
    'Why we use it. We use your information only to reply to you, to arrange volunteering, partnerships or donations you have asked about, and to send you our newsletter if you subscribed. We do not sell, rent or trade your information, and we do not use it for advertising.',
    'Who can see it. Only authorised members of the Ecolive Kenya team can see messages and sign-ups. Our website host stores the data for us on secure servers. We share information with others only if the law requires it or if someone is at risk of serious harm.',
    'How long we keep it. We keep messages for as long as we need them to respond and for our records, and newsletter sign-ups until you unsubscribe. You can ask us to delete your information at any time.',
    'Your rights. You have the right to know what information we hold about you, to have it corrected or deleted, and to object to its use. To unsubscribe from the newsletter, reply to any newsletter email or contact us. You can also complain to the Office of the Data Protection Commissioner (www.odpc.go.ke).',
    'Embedded content. Some stories include videos or posts from YouTube, Facebook, Instagram, TikTok and similar services. These services may set their own cookies when you play them, under their own privacy policies.',
    'Contact us. For any privacy question or request, contact us using the details on our Contact page.',
  ),
  safeguarding: P(
    'Ecolive Kenya works with communities, schools and young people in rural communities across Kenya. The safety and wellbeing of everyone who takes part in our activities, and especially of children, comes first.',
    'Our commitment. We have zero tolerance for abuse, exploitation, harassment or neglect of any child or adult by anyone connected to our work: team members, volunteers, partners or visitors.',
    'How we keep people safe. Everyone who works or volunteers with us is expected to follow our code of conduct. Activities with children are supervised by at least two adults and arranged with their school or a parent or guardian. Field activities in mangroves, forests and on the beach are planned with safety in mind (tides, weather, tools and first aid). We only publish photos of people with their permission, and of children only with a parent or guardian’s consent.',
    'Raising a concern. If you are worried about the safety of anyone involved in our work, or about the behaviour of anyone connected to Ecolive Kenya, please tell us straight away through our Contact page. You can also call Childline Kenya on 116 (free, 24/7). Every concern is taken seriously and handled in confidence.',
  ),
}

export async function up(conn) {
  await conn.query(`CREATE TABLE IF NOT EXISTS subscribers (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(191) NOT NULL,
    name VARCHAR(120) NOT NULL DEFAULT '',
    source VARCHAR(40) NOT NULL DEFAULT 'website',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_subscribers_email (email)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`)

  for (const [key, value] of [['support', SUPPORT], ['policies', POLICIES]]) {
    await conn.query('INSERT IGNORE INTO settings (`key`, value) VALUES (?, ?)', [key, JSON.stringify(value)])
  }
}
