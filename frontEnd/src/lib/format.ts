export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

// 'IN_REVIEW' -> 'In review'
export const titleCase = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, ' ')

// Feedback status (OPEN / IN_REVIEW / RESOLVED) -> badge colour
export const statusTone = (status: string) =>
  status === 'RESOLVED' ? 'success' : status === 'IN_REVIEW' ? 'info' : 'warning'
