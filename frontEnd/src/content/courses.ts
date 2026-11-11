import { BrainIcon, ChartBarIcon, CpuIcon, DatabaseIcon, GraphIcon, type Icon } from '@phosphor-icons/react'

// What each course module covers (SRS sections 4.4–4.8). Shown to guests on the home page;
// the live catalogue (/courses) only lists what an admin has published.
export type CourseInfo = {
  code: string
  name: string
  icon: Icon
  visuals: string
  topics: string[]
}

export const COURSES: CourseInfo[] = [
  {
    code: 'DSA',
    name: 'Data Structures & Algorithms',
    icon: ChartBarIcon,
    visuals: 'Bars, nodes and trees',
    topics: [
      'Bubble, Selection, Insertion, Merge, Quick and Heap sort',
      'Linear and Binary search',
      'Stacks, linear and circular queues',
      'Singly and doubly linked lists',
      'Binary search trees and AVL rotations',
      'Min-heaps and max-heaps',
    ],
  },
  {
    code: 'DAA',
    name: 'Design & Analysis of Algorithms',
    icon: GraphIcon,
    visuals: 'Graphs you draw yourself, hash tables',
    topics: [
      'Hash tables: chaining, linear, quadratic and double hashing',
      'Breadth-first and depth-first search',
      "Dijkstra's shortest path",
      "Prim's and Kruskal's minimum spanning trees",
    ],
  },
  {
    code: 'OS',
    name: 'Operating Systems',
    icon: CpuIcon,
    visuals: 'Gantt charts, frame tables, head-movement plots',
    topics: [
      'CPU scheduling: FCFS, SJF, SRTF, Priority, Round Robin',
      'Page replacement: FIFO, LRU, Optimal',
      "Banker's algorithm for deadlock avoidance",
      'Disk scheduling: FCFS, SSTF, SCAN, C-SCAN',
    ],
  },
  {
    code: 'DBMS',
    name: 'Database Systems: Transactions',
    icon: DatabaseIcon,
    visuals: 'Schedules, lock tables, precedence and wait-for graphs',
    topics: [
      'Transaction states and ACID',
      'Conflict serializability and precedence graphs',
      'Recoverable, cascadeless and strict schedules',
      'Two-phase locking and timestamp ordering',
      'Deadlock detection with wait-for graphs',
    ],
  },
  {
    code: 'AI/ML',
    name: 'Artificial Intelligence & Machine Learning',
    icon: BrainIcon,
    visuals: 'Search grids, game trees, scatter plots',
    topics: [
      'A* path finding',
      'Minimax with alpha-beta pruning',
      'Linear regression and K-nearest neighbours',
      'K-Means clustering and decision trees',
      'Run them on built-in or your own CSV data',
    ],
  },
]
