// Homepage content: photos and marketing copy. The catalogue (courses, topics,
// algorithms) is not here: it comes from the API (components/home/useHomeCatalogue.ts).
// Quotes and prices are placeholders until payments (TBD-7) are connected.

/** Builds a cropped, compressed Unsplash URL at the given width. */
export function unsplash(id: string, width: number) {
  return `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=70`
}

/** Unsplash srcset covering mobile to 2x desktop. */
export function unsplashSrcSet(id: string) {
  return [480, 800, 1200, 1600].map((w) => `${unsplash(id, w)} ${w}w`).join(', ')
}

/**
 * Photo per course code, for the course explorer cards. The courses themselves (names,
 * topics, algorithms) come from the catalogue API (see components/home/useHomeCatalogue.ts).
 */
export const coursePhotos: Record<string, { id: string; alt: string }> = {
  DSA: { id: 'photo-1544383835-bda2bc66a55d', alt: 'Rows of wooden drawers in a card catalogue' },
  DAA: { id: 'photo-1635070041078-e363dbe005cb', alt: 'Mathematical diagrams drawn on a blackboard' },
  OS: { id: 'photo-1518770660439-4636190af475', alt: 'Close-up of chips on a circuit board' },
  DBMS: { id: 'photo-1558494949-ef010cbdcc31', alt: 'Server rack with neatly bundled network cables' },
  'AI/ML': { id: 'photo-1620712943543-bcc4688e7485', alt: 'A small robot sitting on a bench using a laptop' },
}

/** The five courses, for the footer. Matches the seeded catalogue (backEnd/scripts/seedCatalogue.js). */
const courseLinks = [
  { title: 'Data Structures & Algorithms', slug: 'dsa' },
  { title: 'Design & Analysis of Algorithms', slug: 'daa' },
  { title: 'Operating Systems', slug: 'os' },
  { title: 'DBMS Transactions', slug: 'dbms' },
  { title: 'AI & Machine Learning', slug: 'ai-ml' },
]

export const steps = [
  {
    title: 'Pick an algorithm',
    body: 'Browse by course and topic, or search by name. Every entry links to the concept it belongs to.',
  },
  {
    title: 'Set the input',
    body: 'Start from a preset, type your own values, or upload a CSV dataset for the ML modules.',
  },
  {
    title: 'Step through it',
    body: 'Play, pause, or move one step at a time. The pseudocode line and the explanation stay in sync.',
  },
]

export const features = [
  { icon: 'StepForward', title: 'Step-level control', body: 'Go forward, back, or jump to any step on the timeline.' },
  { icon: 'Code', title: 'Pseudocode in sync', body: 'The line that is running is highlighted as each step plays.' },
  { icon: 'Gauge', title: 'Your pace', body: 'Slow it down for exams or speed through what you already know.' },
  { icon: 'Table', title: 'Bring your data', body: 'Upload a CSV of up to 500 rows and watch a model train on it.' },
  { icon: 'Bookmark', title: 'Bookmarks', body: 'Save algorithms for revision and pick up where you left off.' },
  { icon: 'Download', title: 'Exports', body: 'Export a run as an image or a step log to put in your notes.' },
] as const

export const quotes = [
  {
    body: 'I had read about page replacement three times. Watching LRU evict pages one by one is what made it click.',
    name: 'Ayesha K.',
    role: 'BS Computer Science, 5th semester',
  },
  {
    body: 'Stepping back through the knapsack table answered every question I had before the midterm.',
    name: 'Hamza R.',
    role: 'BS Software Engineering, 4th semester',
  },
  {
    body: 'I use it in tutorials. Students predict the next step, then we check it together on the projector.',
    name: 'Sana M.',
    role: 'Teaching assistant, Operating Systems',
  },
]

export const plans = [
  {
    name: 'Guest',
    price: 'Free',
    period: '',
    description: 'Look around before you commit.',
    features: ['Browse the full catalogue', 'Open selected algorithms', 'Run with preset inputs only'],
    cta: 'Start exploring',
    href: '#courses',
    featured: false,
  },
  {
    name: 'Learner',
    price: 'Rs 1,500',
    period: '/ semester',
    description: 'Everything, for the whole term.',
    features: [
      'All algorithms in all five courses',
      'Custom inputs and CSV datasets',
      'Bookmarks, run history and exports',
      'Ratings and feedback on every module',
    ],
    cta: 'Create an account',
    href: '/signup',
    featured: true,
  },
]

export const faqs = [
  {
    q: 'Do I need an account to try it?',
    a: 'No. Guests can browse every course and run the open algorithms with preset inputs. An account unlocks the full catalogue, custom inputs and your history.',
  },
  {
    q: 'Which courses are covered?',
    a: 'Data Structures, Design & Analysis of Algorithms, Operating Systems, DBMS transaction management, and AI & Machine Learning.',
  },
  {
    q: 'Can I use my own data?',
    a: 'Yes. Type your own values into any algorithm, or upload a CSV file (up to 500 rows and 20 columns) for the machine learning modules.',
  },
  {
    q: 'Does it work on my phone?',
    a: 'Yes. The visualiser adapts to small screens, though a laptop gives the larger graphs and tables more room.',
  },
  {
    q: 'Is my account data private?',
    a: 'Your runs, bookmarks and datasets are visible only to you. You can export or delete them, or delete your whole account, from Settings.',
  },
]

export const footerLinks = [
  { heading: 'Courses', links: courseLinks.map((c) => ({ label: c.title, href: `/#${c.slug}` })) },
  {
    heading: 'Product',
    links: [
      { label: 'How it works', href: '/#how-it-works' },
      { label: 'Features', href: '/#features' },
      { label: 'Browse algorithms', href: '/#courses' },
      { label: 'Pricing', href: '/#pricing' },
    ],
  },
  {
    heading: 'Help',
    links: [
      { label: 'FAQ', href: '/#faq' },
      { label: 'Contact', href: '#' },
      { label: 'Privacy', href: '#' },
      { label: 'Terms', href: '#' },
    ],
  },
]
