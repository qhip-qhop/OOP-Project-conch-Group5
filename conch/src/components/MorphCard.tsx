import { useRef } from 'react'
import type { ReactNode } from 'react'

import { MORPH_SIZE, useMorphBox } from './morph'
import type { MorphSize } from './morph'

interface MorphCardProps {
  size: MorphSize
  exiting?: boolean
  children: ReactNode
}

// One surface that stays mounted across loading -> quiz. Width eases via
// max-width, and height follows the inner content (see useMorphBox). When
// exiting, the whole box fades and shrinks away before the score screen appears.
export default function MorphCard({ size, exiting = false, children }: MorphCardProps) {
  const outerRef = useRef<HTMLDivElement>(null)
  const innerRef = useRef<HTMLDivElement>(null)

  useMorphBox(outerRef, innerRef)

  return (
    <div
      ref={outerRef}
      data-morph="quiz"
      className={`w-full overflow-clip rounded-2xl bg-light-bar dark:bg-dark-bar transition-[max-width,height] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${MORPH_SIZE[size]} ${
        exiting ? 'quiz-card-exit' : ''
      }`}
    >
      <div ref={innerRef} className="p-6">
        {children}
      </div>
    </div>
  )
}
