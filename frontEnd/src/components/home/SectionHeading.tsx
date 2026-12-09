import type { ReactNode } from 'react'

/** Shared section intro: eyebrow, heading and lead, left-aligned or centred. */
export function SectionHeading({
  eyebrow,
  title,
  children,
  align = 'left',
  id,
}: {
  eyebrow?: string
  title: string
  children?: ReactNode
  align?: 'left' | 'center'
  id?: string
}) {
  const centred = align === 'center'
  return (
    <div className={`flow [--flow-space:1rem] ${centred ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl'}`}>
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h2 id={id}>{title}</h2>
      {children && <p className={`lead ${centred ? 'mx-auto' : ''} measure`}>{children}</p>}
    </div>
  )
}
