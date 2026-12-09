import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import type { AlgorithmSummary, Course } from '../../lib/catalogue'
import { Courses } from './Courses'
import { toHome } from './useHomeCatalogue'

afterEach(() => {
  cleanup()
  window.location.hash = ''
})

// API responses shaped like the seeded catalogue (backEnd/scripts/seedCatalogue.js): DSA has
// four topics, the other courses none.
const DSA_TOPICS: [string, string[]][] = [
  ['Sorting', ['Bubble sort', 'Counting sort', 'Heap sort', 'Insertion sort', 'Merge sort', 'Quick sort', 'Selection sort']],
  ['Searching', ['Binary search', 'Fuzzy search', 'Linear search', 'Ternary search']],
  ['Data Structures', ['AVL tree', 'Binary search tree', 'Heap', 'Linked list']],
  ['Hashing', ['Hash table']],
]
const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-')

const apiCourses = (
  [
    ['DSA', 'Data Structures & Algorithms'],
    ['DAA', 'Design & Analysis of Algorithms'],
    ['OS', 'Operating Systems'],
    ['DBMS', 'DBMS Transactions'],
    ['AI/ML', 'AI & Machine Learning'],
  ] as const
).map(
  ([code, name], i): Course => ({
    _id: `c${i}`,
    code,
    name,
    display_order: i + 1,
    topics:
      code === 'DSA'
        ? DSA_TOPICS.map(([topic, algos], k) => ({
            _id: `t${k}`,
            course_id: 'c0',
            name: topic,
            display_order: k + 1,
            algorithm_count: algos.length,
            guest_algorithm_count: 0,
          }))
        : [],
  }),
)

// The API lists algorithms A–Z by name, across topics.
const apiAlgorithms = DSA_TOPICS.flatMap(([, algos], k) =>
  algos.map((name) => ({ _id: slug(name), topic_id: `t${k}`, name, slug: slug(name), difficulty: 'BEGINNER', guest_access: true, is_locked: false })),
).sort((a, b) => a.name.localeCompare(b.name)) as AlgorithmSummary[]

const catalogue = { status: 'ready' as const, ...toHome(apiCourses, apiAlgorithms) }

function renderCourses() {
  const router = createMemoryRouter(
    [
      { path: '/', element: <Courses catalogue={catalogue} /> },
      { path: '/algorithms/:slug', element: <p>algorithm page</p> },
    ],
    { initialEntries: ['/'] },
  )
  render(<RouterProvider router={router} />)
}

const focusedCard = () => screen.getByRole('button', { name: /, selected$/ })
const focused = () => focusedCard().getAttribute('aria-label')
const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next course' }))
const openFocused = () => fireEvent.click(focusedCard())

describe('course explorer', () => {
  it('focuses the first course, with one neighbour on each side', () => {
    renderCourses()
    expect(focused()).toBe('Data Structures & Algorithms, selected')
    expect(screen.getByRole('button', { name: 'Show Design & Analysis of Algorithms' })).toBeTruthy()
    // The last course wraps round to sit on the left.
    expect(screen.getByRole('button', { name: 'Show AI & Machine Learning' })).toBeTruthy()
  })

  it('shows the real count and topics on a course card, and only the name on a course without topics', () => {
    renderCourses()
    expect(within(focusedCard()).getByText('16 algorithms')).toBeTruthy()
    expect(within(focusedCard()).getByText('Sorting · Searching · Data Structures · Hashing')).toBeTruthy()

    next()
    const daa = focusedCard()
    expect(within(daa).getByRole('heading').textContent).toBe('Design & Analysis of Algorithms')
    expect(within(daa).queryByText(/^\d+ algorithms?$/)).toBeNull()
    expect(within(daa).queryByText('View topics')).toBeNull()
    expect(daa.getAttribute('aria-expanded')).toBeNull()
    // Clicking it opens nothing.
    openFocused()
    expect(screen.queryByRole('region', { name: /topics and algorithms$/ })).toBeNull()
  })

  it('shows no topics until the focused course is clicked, and hides them on a second click', () => {
    renderCourses()
    expect(screen.queryByRole('list', { name: 'Data Structures & Algorithms topics' })).toBeNull()
    expect(focusedCard().getAttribute('aria-expanded')).toBe('false')

    openFocused()
    const panel = screen.getByRole('region', { name: 'Data Structures & Algorithms topics and algorithms' })
    expect(document.activeElement).toBe(panel)
    expect(focusedCard().getAttribute('aria-expanded')).toBe('true')

    openFocused()
    expect(screen.queryByRole('list', { name: 'Data Structures & Algorithms topics' })).toBeNull()
  })

  it('shows the algorithm box only after a topic is picked', () => {
    renderCourses()
    openFocused()
    expect(screen.queryByRole('list', { name: /algorithms$/ })).toBeNull()
    const topics = screen.getByRole('list', { name: 'Data Structures & Algorithms topics' })
    fireEvent.click(within(topics).getByRole('button', { name: /^Data Structures/ }))
    const list = screen.getByRole('list', { name: 'Data Structures algorithms' })
    expect(within(list).getAllByRole('listitem').map((li) => li.textContent?.split(/Intro|Core|Advanced/)[0])).toEqual([
      'AVL tree',
      'Binary search tree',
      'Heap',
      'Linked list',
    ])
  })

  it('closes the topics with the close button', () => {
    renderCourses()
    openFocused()
    fireEvent.click(screen.getByRole('button', { name: 'Close Data Structures & Algorithms' }))
    expect(screen.queryByRole('list', { name: 'Data Structures & Algorithms topics' })).toBeNull()
  })

  it('lists topics in display order, links built algorithms and marks the rest as coming soon', () => {
    renderCourses()
    openFocused()
    const topics = screen.getByRole('list', { name: 'Data Structures & Algorithms topics' })
    expect(within(topics).getAllByRole('button').map((b) => b.textContent)).toEqual(['Sorting7', 'Searching4', 'Data Structures4', 'Hashing1'])
    expect(screen.queryByRole('link')).toBeNull()

    fireEvent.click(within(topics).getByRole('button', { name: /^Searching/ }))
    const list = screen.getByRole('list', { name: 'Searching algorithms' })
    expect(within(list).getAllByRole('link').map((l) => l.getAttribute('href'))).toEqual(['/algorithms/binary-search'])
    expect(within(list).getAllByText('Coming soon')).toHaveLength(3)
    fireEvent.click(within(list).getByRole('link', { name: /Binary search/ }))
    expect(screen.getByText('algorithm page')).toBeTruthy()
  })

  it('cycles: going right past the last course comes back to the first', () => {
    renderCourses()
    for (let k = 0; k < apiCourses.length; k++) next()
    expect(focused()).toBe('Data Structures & Algorithms, selected')
    fireEvent.click(screen.getByRole('button', { name: 'Previous course' }))
    expect(focused()).toBe('AI & Machine Learning, selected')
  })

  it('brings a side card to the middle when clicked, closing the open topics', () => {
    renderCourses()
    openFocused()
    fireEvent.click(screen.getByRole('button', { name: /^Sorting/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Show Design & Analysis of Algorithms' }))
    expect(focused()).toBe('Design & Analysis of Algorithms, selected')
    expect(screen.queryByRole('list', { name: 'Sorting algorithms' })).toBeNull()
    expect(screen.queryByRole('region', { name: /topics and algorithms$/ })).toBeNull()
  })

  it('rotates with the arrow keys', () => {
    renderCourses()
    fireEvent.keyDown(screen.getByRole('region', { name: 'Courses' }), { key: 'ArrowRight' })
    expect(focused()).toBe('Design & Analysis of Algorithms, selected')
  })

  it('opens the topics of the course named in the address hash', () => {
    window.location.hash = '#dsa'
    renderCourses()
    expect(focused()).toBe('Data Structures & Algorithms, selected')
    expect(screen.getByRole('list', { name: 'Data Structures & Algorithms topics' })).toBeTruthy()
  })

  it('only focuses a course without topics named in the address hash', () => {
    window.location.hash = '#ai-ml'
    renderCourses()
    expect(focused()).toBe('AI & Machine Learning, selected')
    expect(screen.queryByRole('region', { name: /topics and algorithms$/ })).toBeNull()
  })
})

describe('course carousel swipes', () => {
  it('rotates once on a swipe, even when it ends with a click on a side card', () => {
    renderCourses()
    const side = screen.getByRole('button', { name: 'Show Design & Analysis of Algorithms' })
    fireEvent.pointerDown(side, { clientX: 300 })
    fireEvent.pointerUp(side, { clientX: 200 })
    fireEvent.click(side)
    expect(focused()).toBe('Design & Analysis of Algorithms, selected')
  })
})
