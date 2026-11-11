// Access levels shown on the home page. Accounts are paid; there is no free tier.
// Set PLAN.price once pricing is decided (payment itself is not implemented yet).

export const GUEST_ACCESS = [
  'A few basic algorithms from each course',
  'Preset example values only',
  'Play, pause and step through each frame',
  'Theory, complexity and pseudocode',
]

export const PLAN = {
  name: 'AlgoLens Learner',
  price: 'Pricing announced soon',
  features: [
    'Every algorithm in all five courses',
    'Your own input and custom parameters',
    'Bookmarks for quick access',
    'Exports: frames as PNG or SVG, results as CSV, runs as GIF',
    'Your own CSV datasets for the AI/ML module',
    'Ratings, bug reports and suggestions',
    'Saved theme and animation-speed preferences',
  ],
}
