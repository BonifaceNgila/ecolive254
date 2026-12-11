// Starting content for Ecolive Kenya (Kenya), taken from the organisation's public Facebook page
// (facebook.com/EcoLive254): its Intro, contact details, posts and photos (Jan–May 2026, plus earlier photos),
// the X profile (x.com/EcoliveKenya) and the Ecolive newsletter (founder's word, 366 Tree Challenge, core values, logo meaning).
// Everything here can be edited later in the admin dashboard.
// Photos are stored in MySQL (seeded from server/seed/images) and served from /api/uploads/ecolive/<name>.
// Still to fill in (Pages & Settings): WhatsApp number check, office hours, M-Pesa / bank details.
const IMG = '/api/uploads/ecolive'

export const settings = {
  site: {
    name: 'Ecolive Kenya',
    short_name: 'Ecolive',
    tagline: 'Dedicated to ending the poverty cycle among Kenya’s marginalised and rural communities through nature-based solutions and climate-smart agriculture.',
    logo: `${IMG}/logo.png`,
    email: 'ecolive.in@gmail.com',
    phone: '0707 880356',
    whatsapp: '+254707880356',
    address: 'Kenya',
    hours: 'Always open',
    map_embed: '',
    socials: {
      facebook: 'https://www.facebook.com/EcoLive254/',
      instagram: '', x: '', tiktok: '', youtube: '', linkedin: '',
    },
  },
  hero: {
    eyebrow: 'Environmental conservation · Kenya',
    title: 'From hilltop forests to coastal mangroves, everything is connected.',
    subtitle: 'Ecolive Kenya works hand-in-hand with rural communities in Kenya’s arid and semi-arid lands to break the poverty cycle through Nature-Based Solutions and Climate-Smart Agriculture.',
    image: `${IMG}/school-planting-wide.jpg`,
    primary_cta: 'Get Involved',
    secondary_cta: 'What We Do',
  },
  stats: [
    { value: '366', label: 'Trees a year, one a day: our 2026 challenge' },
    { value: 'S2S', label: 'Source-to-Sea: how we approach conservation' },
    { value: 'ASALs', label: 'Arid and semi-arid lands where we work' },
    { value: '44', label: 'Community members trained in tree nursery management' },
  ],
  about: {
    intro: 'Ecolive Kenya is a result-driven non-profit organisation dedicated to breaking the poverty cycle in Kenya by addressing the climate crisis through Nature-Based Solutions (NbS) and Climate-Smart Agriculture (CSA). We work with rural and marginalised communities in the arid and semi-arid areas (ASALs) of Kenya.',
    story: [
      'At Ecolive, green isn’t just our brand colour; it is our way of life. Our identity is rooted in the belief that human livelihoods and environmental health are inextricably linked. We don’t just protect nature for its own sake; we protect it to improve the lives of the people who depend on it most.',
      'Our core strategy is Source-to-Sea (S2S). We recognise that the health of our hilltop forests and inland farmlands directly dictates the health of our rivers and coastal mangrove ecosystems. By managing entire watersheds as single functional units, we ensure that every action on land protects our future at sea.',
      'That is why our work covers the whole chain: training communities in tree nursery management and linking them to markets, raising indigenous fruit tree seedlings with youth groups, planting trees with schools and farmers, supporting kitchen gardens for food security, and speaking up for climate justice and for forests under threat.',
      'We work alongside the Kenya Forest Service, county governments, community forest associations, schools and fellow conservation groups, and we partner with government, NGOs and the private sector to bring the right expertise to every community.',
      'Our logo carries this philosophy. The circle stands for wholeness and the interconnectedness of the environment and human livelihoods. The soaring birds stand for the freedom and opportunity our work brings to communities, and for the wildlife we share. The trees and hill stand for the food, shelter and oxygen that plant life provides. Green is for hope and prosperity, white for transparency, and brown for the earth, soil health and our fight against land degradation.',
      '“Stay inspired. Never get tired; it is God’s given responsibility.” Join us as we restore, conserve and empower. It is our purpose, a gift we must preserve.',
    ].join('\n\n'),
    mission: 'To break the poverty cycle among Kenya’s marginalised and rural communities by addressing the climate crisis through Nature-Based Solutions and Climate-Smart Agriculture.',
    vision: 'A greener, more sustainable Kenya where healthy ecosystems, from source to sea, sustain resilient communities.',
    values: [
      { title: 'Everything is connected', text: 'Hilltop forests, farms, rivers and mangroves are one system. We plan and act from source to sea.' },
      { title: 'Sustainability', text: 'Balancing ecological health with economic viability.' },
      { title: 'Collaboration', text: 'Partnering with government, NGOs and the private sector to leverage expertise.' },
      { title: 'Inclusivity', text: 'Ensuring marginalised groups have a seat at the decision-making table.' },
    ],
    image: `${IMG}/community-meeting-2.jpg`,
  },
  involve: {
    intro: 'The rains are here, and so is our responsibility. Plant with us, partner with us, or support a community tree nursery. Every action counts.',
    volunteer_text: 'Join tree planting days with schools and communities, help at our seedling nurseries, and take part in mangrove restoration and environmental days.',
    partner_text: 'We work with the Kenya Forest Service, county governments, community forest associations, schools and conservation groups. Partner with us to restore more land and grow green livelihoods.',
    donate_text: 'Buy seedlings from our youth-run nurseries or support our work: your contribution plants trees, equips nurseries and strengthens community livelihoods.',
    mpesa_paybill: '', mpesa_account: '', mpesa_till: '', bank_details: '',
  },
  campaign: {
    enabled: true,
    eyebrow: 'Our 2026 campaign',
    hashtag: '#366TreeChallenge',
    title: 'The 366 Tree Challenge',
    goal: 'Small habits, big impact: plant one tree a day, 366 trees a year. Whether it’s an ornamental tree in an urban compound or a fruit tree on a rural farm, every single planting contributes to our collective goal. Short on time or land? We’ll plant for you.',
    commitment_title: 'How it works',
    pillars: [
      { icon: 'Sprout', title: 'Plant 1 tree a day', text: 'One tree a day adds up to 366 trees by the end of the year.' },
      { icon: 'TreePine', title: 'Any space works', text: 'Farms, compounds or fences: plant wherever you can.' },
      { icon: 'Leaf', title: 'Any tree counts', text: 'Fruit, shade or ornamental, every tree adds to the goal.' },
      { icon: 'Droplets', title: 'No rain? No problem', text: 'Use waste water or bottle irrigation to keep seedlings growing.' },
    ],
    image: `${IMG}/tree-challenge-planting.jpg`,
    image_alt: 'Planting trees for the 366 Tree Challenge',
    cta_label: 'Take the challenge',
    cta_link: '/contact',
  },
}

const p = (...paras) => paras.map((t) => `<p>${t}</p>`).join('')

export const programs = [
  {
    title: 'Tree Nurseries & Indigenous Fruit Trees', slug: 'tree-nurseries', icon: 'Sprout',
    summary: 'Youth groups raise indigenous fruit tree seedlings: hardy against climate change, good for food security and income.',
    image: `${IMG}/fihoni-nursery-1.jpg`,
    body: p(
      'From tiny seeds to a greener tomorrow. Ecolive Kenya supports resilient youth groups, like the young people of Fihoni in Kwale, who have worked tirelessly to establish their own tree nursery.',
      'The groups make a conscious, strategic choice: indigenous fruit trees. These species are part of our heritage, are naturally hardy and are better equipped to withstand the unpredictable effects of climate change.',
      'Through our training on tree nursery establishment and management, 24 women, 12 youths and 8 men have become experts in nurturing life from the ground up. And we don’t stop at the nursery gate: we link these local producers directly to markets, so that their hard work turns into real economic empowerment and financial stability.',
      'Buying seedlings from these nurseries means joining the global force for climate action, supporting local community empowerment, and investing in long-term food security and resilience.',
    ),
  },
  {
    title: 'Community & School Tree Planting', slug: 'tree-planting', icon: 'TreePine',
    summary: 'Planting with schools, farmers and communities every rainy season, towards 30 trees per person, every year.',
    image: `${IMG}/school-planting-2.jpg`,
    body: p(
      'Each person planting one tree builds a greener and healthier world. When the rains come, we take advantage of them, planting with schools, farmers and rural communities across Kenya’s drylands.',
      'Our goal is 30 trees per person, every year: a practical contribution to Kenya’s 15 billion trees target, its Nationally Determined Contributions (NDCs) and Vision 2030.',
      'Learners get their hands in the soil alongside foresters and community members, so the next generation grows up caring for the trees they planted.',
    ),
  },
  {
    title: 'Mangroves & Source-to-Sea', slug: 'mangroves-source-to-sea', icon: 'Waves',
    summary: 'Restoring coastal mangroves and caring for the whole system, from hilltop forests and farms to rivers and the sea.',
    image: `${IMG}/mangrove-planting-3.jpg`,
    body: p(
      'Everything is connected. Under our Source-to-Sea (S2S) approach, we recognise that the health of hilltop forests and inland farmlands directly dictates the health of our rivers and coastal mangrove ecosystems.',
      'We join mangrove planting on the Kwale coast with partners, and we bring the Source-to-Sea message into workshops and community dialogues, so that environmental decisions are never made in isolation.',
    ),
  },
  {
    title: 'Kitchen Gardens & Food Security', slug: 'kitchen-gardens', icon: 'Utensils',
    summary: 'Vegetable gardens, including space-saving multi-storey gardens, that feed families and build resilience.',
    image: `${IMG}/kitchen-garden-1.jpg`,
    body: p(
      'Healthy land feeds healthy families. We support households and groups to grow vegetables such as kale and Swiss chard in kitchen gardens, including multi-storey gardens that make the most of limited space and water.',
      'Kitchen gardens improve nutrition, save money and can bring in extra income, a direct link between caring for the land and improving livelihoods.',
    ),
  },
  {
    title: 'Community Engagement', slug: 'community-engagement', icon: 'Users',
    summary: 'Meetings, trainings and dialogues with community groups, forest associations and partners.',
    image: `${IMG}/community-meeting-1.jpg`,
    body: p(
      'Conservation works when communities lead it. We hold meetings and trainings with community groups, and work with community forest associations such as the Gonja CFA. Together we restore our forests.',
      'Empowerment is not always about money. We supported a community group of 29 women, 10 youths and 9 men that had run for six months without registering, not for lack of funds but for lack of confidence. By encouraging them to engage the registration authorities themselves, we helped them secure their official registration certificate.',
      'We also take part in workshops and dialogues with partners, on Source-to-Sea and on wetlands and traditional knowledge, bringing local voices into wider conversations.',
    ),
  },
  {
    title: 'Climate Action & Advocacy', slug: 'climate-advocacy', icon: 'Megaphone',
    summary: 'Speaking up for forests and climate justice, and marking key environmental days with action.',
    image: `${IMG}/idf-shimba-2.jpg`,
    body: p(
      'Climate justice is our key responsibility, and it starts with conserving what we have. We advocate for land-use practices that respect fragile, interconnected ecosystems and promote community development.',
      'The proposed mining in Mrima Forest, a critical biodiversity hotspot visible from the Majoreni mangroves, threatens far more than the forest itself: it puts at risk the whole interconnected ecosystem that sustains our coastal communities. We have also added our voice to the defence of Karura Forest, the “lungs of Nairobi”.',
      'We mark the International Day of Forests, Earth Day and World Environment Day with action on the ground alongside the Kenya Forest Service and other partners.',
    ),
  },
]

export const posts = [
  {
    title: 'A word from our founder: advancing climate justice in Kenya',
    slug: 'a-word-from-our-founder', category: 'news', published_at: '2026-12-10 09:00:00', published: 1,
    image: `${IMG}/boat-team.jpg`, author: 'Ecolive Kenya Team',
    excerpt: '“True environmental sustainability is inseparable from social justice. We are not just planting trees; we are nurturing a movement.”',
    body: p(
      '<img src="/api/uploads/ecolive/founder.jpg" alt="The founder of Ecolive Kenya" width="320">',
      '“True environmental sustainability is inseparable from social justice. At Ecolive Kenya, we are not just planting trees; we are nurturing a movement where every community has a voice in the governance of their natural resources.”',
      '“We’ve intensified our advocacy for climate justice. From our latest engagements, we are pushing for policies that protect the most vulnerable populations in Kenya from the triple planetary crisis: climate change, biodiversity loss and pollution. We believe that a Just Transition must prioritise smallholder farmers and marginalised groups.”',
      'From the Ecolive newsletter.',
    ),
  },
  {
    title: 'Redefining empowerment through self-esteem',
    slug: 'redefining-empowerment-through-self-esteem', category: 'story', published_at: '2026-12-10 08:30:00', published: 1,
    image: `${IMG}/community-meeting-1.jpg`, author: 'Ecolive Kenya Team',
    excerpt: 'Empowerment is not always tied to money. Sometimes it is a friendly visit, encouragement, or simply asking, “How are you doing?”',
    body: p(
      'At Ecolive Kenya, we recognise that true sustainability begins with the human spirit. Our latest community outreach showed that empowerment is not always tied to financial transactions; often, it is rooted in encouragement, a friendly visit, or the simple act of asking, “How are you doing?”',
      '<strong>Breaking the barrier of belief.</strong> Our team supported a women’s group (29 women, 10 youths and 9 men) that had operated for six months without formal registration, not because of a lack of funds, but a lack of confidence.',
      'By encouraging them to engage the registration authorities themselves, and reinforcing their belief in their own capability, we inspired a powerful mindset shift. The group successfully secured its official registration certificate and is now formally recognised: a significant step in its empowerment and independence.',
    ),
  },
  {
    title: 'Spoken words: Nature’s embrace',
    slug: 'spoken-words-natures-embrace', category: 'story', published_at: '2026-12-10 08:00:00', published: 1,
    image: `${IMG}/orange-harvest.jpg`, author: 'Ecolive Kenya Team',
    excerpt: 'A poem from the field: “Come join us, help restore and conserve, it’s our purpose, a gift we must preserve.”',
    body: [
      'I planted my trees with love and care,<br>In my heart, for my beautiful women here.<br>Orange trees, early kinds, bright and new,<br>Valencia, Pixie, Washington Navel too.<br>With patience and honesty, we help them grow,<br>Watching them flourish, in a vibrant show.',
      'With pride, we’ll share the fruits we raise,<br>Our children will squeeze juice, in happy days.<br>Elders will rest beneath the cool, green shade,<br>Enjoying the peace, a haven made.<br>Cows and goats, full and free, will roam around,<br>Life thriving, safe on this blessed ground.',
      'This is our important call, you see,<br>From the plants and women, helping nature be.<br>Come join us, help restore and conserve,<br>It’s our purpose, a gift we must preserve.',
    ].map((t) => `<p>${t}</p>`).join(''),
  },
  {
    title: 'Wetlands and traditional knowledge: World Wetlands Day 2026',
    slug: 'world-wetlands-day-2026', category: 'event', published_at: '2026-02-04 10:00:00', published: 1,
    image: `${IMG}/s2s-workshop-1.jpg`, author: 'Ecolive Kenya Team',
    excerpt: 'Wetlands are more than ecosystems; they are our heritage. For World Wetlands Day we joined a dialogue on protecting them.',
    body: p(
      'Wetlands are the heartbeat of our coast.',
      'For World Wetlands Day 2026, we gathered in a powerful dialogue, “Wetlands and Traditional Knowledge”, between communities and practitioners on protecting this key resource.',
      'Wetlands are more than ecosystems; they are our heritage. Protecting them is part of our Source-to-Sea approach: what we do on the land shapes the health of our rivers, wetlands and coast.',
    ),
  },
  {
    title: 'From nurseries to markets: roots of change',
    slug: 'from-nurseries-to-markets', category: 'story', published_at: '2026-01-23 10:00:00', published: 1,
    image: `${IMG}/seedlings-4.jpg`, author: 'Ecolive Kenya Team',
    excerpt: 'We trained 44 community members in tree nursery management, then linked their nurseries directly to markets.',
    body: p(
      'We’re on the ground training communities in tree nursery management. But it’s not just about growing trees; it’s about growing incomes.',
      'Through our specialised training on tree nursery establishment and management, 24 women, 12 youths and 8 men have become experts in nurturing life from the ground up.',
      'But we don’t stop at the nursery gate! We link these local producers directly to markets, ensuring that their hard work translates into real economic empowerment and financial stability, and that nature-based solutions take root as economic empowerment.',
    ),
  },
  {
    title: 'The 366 Tree Challenge: small habits, big impact',
    slug: '366-tree-challenge', category: 'news', published_at: '2026-01-29 10:00:00', published: 1,
    image: `${IMG}/tree-challenge-planting.jpg`, author: 'Ecolive Kenya Team',
    excerpt: 'Ready to make 2026 your greenest year yet? Plant one tree a day: 366 trees a year.',
    body: p(
      'Ready to make 2026 your greenest year yet? Our 366 Tree Challenge is live, encouraging everyone to plant one tree per day.',
      'Whether it’s an ornamental tree in an urban compound or a fruit tree on a rural farm, every single planting contributes to our collective goal.',
      '<strong>How it works:</strong> plant one tree a day, on farms, in compounds or along fences. Fruit, shade or ornamental trees all count. No rain? Use waste water or bottle irrigation.',
      'Short on time or land? We’ll plant for you. Contact us to get started.',
      'Many have embraced the call already: two of our members have planted 50 trees under bottle feeding. Slowly, we are getting there.',
    ),
  },
  {
    title: 'Planting with the rains: one tree each for a greener world',
    slug: 'planting-with-the-rains-may-2026', category: 'event', published_at: '2026-05-08 11:26:00', published: 1,
    image: `${IMG}/school-planting-3.jpg`, author: 'Ecolive Kenya Team',
    excerpt: 'Let’s take advantage of the ongoing rains. Each person planting one tree builds a greener and healthier world.',
    body: p(
      'Let’s take advantage of the ongoing rains. Each person planting one tree builds a greener and healthier world.',
      'We were out planting with learners and partners, together with the Kenya Forest Service and the Ministry of Environment, Climate Change &amp; Forestry’s call to grow Kenya’s tree cover. #JazaMiti #15BillionTrees',
    ) + `<p><img src="${IMG}/school-planting-6.jpg" alt="Learners planting a seedling"></p><p><img src="${IMG}/tree-planting-may.jpg" alt="Planting a tree"></p>`,
  },
  {
    title: 'Celebrating Nature: Mother Earth Day',
    slug: 'mother-earth-day-2026', category: 'news', published_at: '2026-04-22 13:49:00', published: 1,
    image: `${IMG}/seedlings-3.jpg`, author: 'Ecolive Kenya Team',
    excerpt: 'Our planet is not just our home; it is a complex, living system that sustains all life.',
    body: p(
      'Our planet is not just our home; it is a complex, living system that sustains all life.',
      'From the lush canopy of the forests to the intricate biodiversity of our wetlands, every part of our ecosystem plays a vital role in keeping our world balanced, resilient, and thriving.',
      'Whether it is through protecting indigenous fruit trees that stand strong against climate change, or restoring critical habitats, every action counts.',
      'Today, we invite you to take a moment to reflect on the natural beauty and resources in your own community and commit to one small change.',
      'At Ecolive Kenya, we are committed to being stewards of the earth, working hand-in-hand with communities to ensure a greener, more sustainable tomorrow.',
    ),
  },
  {
    title: 'Protecting Mrima Forest',
    slug: 'protecting-mrima-forest', category: 'news', published_at: '2026-04-20 15:27:00', published: 1,
    image: `${IMG}/mangrove-planting-2.jpg`, author: 'Ecolive Kenya Team',
    excerpt: 'Everything is connected: the proposed mining in Mrima Forest threatens the whole ecosystem that sustains our coastal communities.',
    body: p(
      'At the heart of Ecolive Kenya’s work lies a simple but vital truth: everything is connected. We operate under a holistic Source-to-Sea (S2S) approach, recognising that the health of our hilltop forests and inland farmlands directly dictates the health of our rivers and coastal mangrove ecosystems.',
      'Mrima Forest can be seen directly from the Majoreni mangrove forests. This visual connection is living evidence that environmental decisions cannot be made in isolation. The proposed mining activities in Mrima Forest threaten far more than just the forest’s internal diversity; they pose a direct risk to the entire interconnected ecosystem that sustains our coastal communities.',
      'Mrima Forest is a critical biodiversity hotspot that we cannot afford to lose.',
      'Join Ecolive Kenya in advocating for land-use practices that respect these fragile, interconnected links and promote community development.',
    ),
  },
  {
    title: 'Celebrating the International Day of Forests 2026 at Shimba Hills',
    slug: 'international-day-of-forests-2026', category: 'event', published_at: '2026-03-22 18:41:00', published: 1,
    image: `${IMG}/idf-shimba-1.jpg`, author: 'Ecolive Kenya Team',
    excerpt: 'We joined the world in marking the International Day of Forests under the theme “Forests and Economies” at Shimba Hills, Kwale County.',
    body: p(
      'We joined the world in marking the International Day of Forests under the theme “Forests and Economies.”',
      'In Kwale County, the celebrations were held at Shimba Hills, bringing together communities, conservation partners and stakeholders in an event organised by the Kenya Forest Service alongside key collaborators.',
      'At Ecolive Kenya, we recognise that forests are more than just natural landscapes; they are powerful economic engines. From supporting livelihoods and creating green jobs to sustaining biodiversity and enhancing climate resilience, forests play a vital role in both local and global economies.',
      'As we reflect on this important day, we reaffirm our commitment to promoting sustainable forest management, community-driven restoration and conservation initiatives that ensure forests continue to thrive for generations to come.',
      'Let’s protect our forests, because when forests thrive, economies and communities thrive too.',
    ) + `<p><img src="${IMG}/idf-shimba-3.jpg" alt="Speaker at the International Day of Forests event, Shimba Hills"></p><p><img src="${IMG}/idf-shimba-4.jpg" alt="Tree planting at the International Day of Forests event"></p>`,
  },
  {
    title: '30 Trees for a Greener Kenya',
    slug: '30-trees-for-a-greener-kenya', category: 'news', published_at: '2026-03-14 18:50:00', published: 1,
    image: `${IMG}/farmer-planting.jpg`, author: 'Ecolive Kenya Team',
    excerpt: 'The rains are here, and so is our responsibility. Our goal: 30 trees per person, every year.',
    body: p(
      'The rains are here, and so is our responsibility. It’s not just a good deed: it’s our lawful obligation to protect our future.',
      '<strong>The reality check:</strong>',
    ) + '<ul><li>Our temperatures are projected to rise by up to 1.7°C by 2035.</li><li>73% of Kenya’s emissions come from land use and agriculture.</li><li>Currently, deforestation is winning against reforestation.</li></ul>' + p(
      'We need to flip the script. To reach our NDCs and Vision 2030, we must act now.',
      '<strong>The goal: 30 trees per person, every year.</strong>',
      'Let’s get our hands dirty this rainy season. For our climate, for our country, for Vision 2030.',
    ),
  },
  {
    title: 'A Journey Towards Restoration: the Fihoni youth tree nursery',
    slug: 'fihoni-youth-tree-nursery', category: 'story', published_at: '2026-03-01 20:06:00', published: 1,
    image: `${IMG}/fihoni-nursery-2.jpg`, author: 'Ecolive Kenya Team',
    excerpt: 'From tiny seeds to a greener tomorrow: the resilient youths of Fihoni, Kwale, have established a tree nursery of indigenous fruit trees.',
    body: p(
      'From tiny seeds to a greener tomorrow! Ecolive Kenya is incredibly proud of the resilient youths in Fihoni, Kwale, who have been working tirelessly to establish this tree nursery.',
      'In preparation for this rainy season, the group made a conscious, strategic choice: indigenous fruit trees. These species aren’t just a part of our heritage; they are naturally hardy and better equipped to withstand the unpredictable effects of climate change.',
      'The rains are finally here, and it’s time to get our hands in the soil! By purchasing a few seedlings for your land, you aren’t just planting a tree; you are:',
    ) + '<ul><li>Joining the global force for climate action.</li><li>Supporting local community empowerment.</li><li>Investing in long-term food security and resilience.</li></ul><p>Let’s grow together!</p>' +
      `<p><img src="${IMG}/fihoni-nursery-3.jpg" alt="Seedlings at the Fihoni youth tree nursery"></p><p><img src="${IMG}/fihoni-nursery-4.jpg" alt="Youth potting seedlings at the nursery"></p>`,
  },
]

// No testimonials or team members are seeded: add real ones in the CMS (the sections stay hidden until then).
export const testimonials = []
export const team = []

export const partners = [
  { name: 'Kenya Forest Service', url: 'https://www.kenyaforestservice.org' },
  { name: 'County Government of Kwale', url: 'https://www.kwalecountygov.com' },
  { name: 'Ministry of Environment, Climate Change & Forestry', url: 'https://www.environment.go.ke' },
  { name: 'Save Mangroves Movement', url: '' },
  { name: 'Gonja Community Forest Association', url: '' },
]

const g = (image, title, album) => ({ image: `${IMG}/${image}.jpg`, title, album })
export const gallery = [
  g('school-planting-wide', 'Learners planting trees, May 2026', 'Tree Planting'),
  g('tree-challenge-planting', 'Planting for the 366 Tree Challenge', 'Tree Planting'),
  g('fihoni-nursery-2', 'Indigenous fruit tree seedlings, Fihoni', 'Nurseries'),
  g('mangrove-planting-3', 'Planting mangrove seedlings in the mud', 'Mangroves'),
  g('kitchen-garden-2', 'A multi-storey garden', 'Kitchen Gardens'),
  g('idf-shimba-2', 'Planting at the International Day of Forests, Shimba Hills', 'Forest Days'),
  g('community-meeting-2', 'Meeting community members under the trees', 'Community'),
  g('mangrove-planting-1', 'Mangrove planting on the Kwale coast, July 2024', 'Mangroves'),
  g('school-planting-1', 'A young tree planter at work', 'Tree Planting'),
  g('school-planting-2', 'Planting together with the rains', 'Tree Planting'),
  g('school-planting-4', 'Learners planting seedlings', 'Tree Planting'),
  g('school-planting-5', 'Every tree counts', 'Tree Planting'),
  g('school-planting-ranger', 'Planting with a forest ranger', 'Tree Planting'),
  g('tree-planting-may', 'Getting our hands in the soil', 'Tree Planting'),
  g('farmer-planting', 'Farmers planting trees on their land', 'Tree Planting'),
  g('idf-shimba-1', 'International Day of Forests 2026, Shimba Hills', 'Forest Days'),
  g('idf-shimba-3', 'Speeches at the International Day of Forests, Shimba Hills', 'Forest Days'),
  g('idf-shimba-4', 'Tree planting with partners, Shimba Hills', 'Forest Days'),
  g('fihoni-nursery-1', 'Fihoni youth tree nursery', 'Nurseries'),
  g('fihoni-nursery-3', 'Caring for seedlings at the nursery', 'Nurseries'),
  g('fihoni-nursery-4', 'Potting seedlings for the rainy season', 'Nurseries'),
  g('fihoni-nursery-5', 'Youth preparing seedlings', 'Nurseries'),
  g('seedlings-1', 'Seedlings ready for planting', 'Nurseries'),
  g('seedlings-2', 'Sorting seedlings for distribution', 'Nurseries'),
  g('seedlings-3', 'Healthy seedlings', 'Nurseries'),
  g('seedlings-4', 'Seedlings on their way to be planted', 'Nurseries'),
  g('mangrove-planting-2', 'Restoring mangroves', 'Mangroves'),
  g('mangrove-planting-4', 'Mangrove restoration event with partners', 'Mangroves'),
  g('mangrove-planting-5', 'Celebrating with the community at the mangrove event', 'Mangroves'),
  g('boat-team', 'The Ecolive Kenya team on the water', 'Mangroves'),
  g('elder-tree-planting', 'Planting trees together with community elders', 'Tree Planting'),
  g('orange-harvest', 'Oranges from the trees our women planted', 'Fruit Trees'),
  g('mango-fruit', 'A ripe mango from the farm', 'Fruit Trees'),
  g('kitchen-garden-1', 'Kitchen garden, September 2025', 'Kitchen Gardens'),
  g('kitchen-garden-3', 'Kale growing in a multi-storey garden', 'Kitchen Gardens'),
  g('kitchen-garden-4', 'Swiss chard from the garden', 'Kitchen Gardens'),
  g('community-meeting-1', 'Community meeting, January 2026', 'Community'),
  g('community-meeting-3', 'Community dialogue', 'Community'),
  g('s2s-workshop-1', 'Source-to-Sea workshop, February 2026', 'Community'),
  g('s2s-workshop-2', 'Source-to-Sea: Enabling Action', 'Community'),
]
