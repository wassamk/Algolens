import {
  BookmarkSimpleIcon,
  BooksIcon,
  ChartBarIcon,
  ChatCircleTextIcon,
  ClockCounterClockwiseIcon,
  DatabaseIcon,
  ExportIcon,
  GraphIcon,
  LockKeyIcon,
  PlayIcon,
  ShieldCheckIcon,
  SquaresFourIcon,
  UsersIcon,
  type Icon,
} from '@phosphor-icons/react'
import type { Role } from './auth/context'

export type NavItem = {
  // relative to the role's base path, e.g. 'bookmarks' -> /learner/bookmarks
  path: string
  label: string
  description: string
  icon: Icon
}

export type RoleSection = {
  base: string
  title: string
  icon: Icon
  items: NavItem[]
}

// Single source for the role nav bar, the dashboard overview and the routes (App.tsx).
export const sections: Record<Role, RoleSection> = {
  LEARNER: {
    base: '/learner',
    title: 'My dashboard',
    icon: SquaresFourIcon,
    items: [
      { path: 'bookmarks', label: 'Bookmarks', icon: BookmarkSimpleIcon, description: 'Algorithms you bookmarked (CAT-6).' },
      { path: 'runs', label: 'Recent runs', icon: PlayIcon, description: 'Simulations you started and how far you got.' },
      { path: 'exports', label: 'Exports', icon: ExportIcon, description: 'Images and files you exported (EXP-1..5).' },
      { path: 'datasets', label: 'My datasets', icon: DatabaseIcon, description: 'CSV files you uploaded for the AI/ML module (AIML-8).' },
      { path: 'feedback', label: 'My feedback', icon: ChatCircleTextIcon, description: 'Ratings and reports you sent, and their status (FBK-4).' },
      { path: 'security', label: 'Security', icon: LockKeyIcon, description: 'Sign-in methods and two-step login.' },
    ],
  },
  ADMIN: {
    base: '/admin',
    title: 'Admin panel',
    icon: ShieldCheckIcon,
    items: [
      { path: 'courses', label: 'Courses & topics', icon: BooksIcon, description: 'Create, order and publish courses and topics (ADM-2).' },
      { path: 'algorithms', label: 'Algorithms', icon: GraphIcon, description: 'Algorithm content, parameters and presets (ADM-3, ADM-4).' },
      { path: 'datasets', label: 'Datasets', icon: DatabaseIcon, description: 'Built-in datasets for the AI/ML module (ADM-5).' },
      { path: 'users', label: 'Users', icon: UsersIcon, description: 'Search users, suspend or reactivate learners (ADM-6).' },
      { path: 'feedback', label: 'Feedback', icon: ChatCircleTextIcon, description: 'Review ratings, bug reports and suggestions (ADM-7).' },
      { path: 'stats', label: 'Statistics', icon: ChartBarIcon, description: 'Users, runs, completion rates and ratings (ADM-8).' },
      { path: 'audit-log', label: 'Audit log', icon: ClockCounterClockwiseIcon, description: 'Every administrative action (ADM-9).' },
      { path: 'security', label: 'Security', icon: LockKeyIcon, description: 'Sign-in methods and two-step login.' },
    ],
  },
}
