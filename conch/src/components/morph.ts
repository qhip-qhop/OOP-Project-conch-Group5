import { useLayoutEffect } from 'react'
import type { RefObject } from 'react'

// Max widths for the morphing box, per state
export const MORPH_SIZE = {
  narrow: 'max-w-2xl',
  wide: 'max-w-3xl',
  xl: 'max-w-5xl',
} as const

export type MorphSize = keyof typeof MORPH_SIZE

const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)'

// Keeps an outer box's height locked to its inner content, so the box can
// animate its height as content changes.
export const useMorphBox = (
  outerRef: RefObject<HTMLElement | null>,
  innerRef: RefObject<HTMLElement | null>
) => {
  useLayoutEffect(() => {
    const outer = outerRef.current
    const inner = innerRef.current
    if (!outer || !inner) return

    const sync = () => {
      outer.style.height = `${inner.offsetHeight}px`
    }

    sync()

    const observer = new ResizeObserver(sync)
    observer.observe(inner)

    return () => observer.disconnect()
  }, [])
}

// The pressed button's highlight (fill, border, radius) becomes a floating
// element that flies to the target's position and size. The target fades in
// underneath as the highlight lands.
export const morphTo = (source: HTMLElement, targetSelector: string, duration = 650) => {
  const start = source.getBoundingClientRect()
  const startStyle = getComputedStyle(source)

  const ghost = document.createElement('div')
  ghost.style.position = 'fixed'
  ghost.style.left = `${start.left}px`
  ghost.style.top = `${start.top}px`
  ghost.style.width = `${start.width}px`
  ghost.style.height = `${start.height}px`
  ghost.style.boxSizing = 'border-box'
  ghost.style.backgroundColor = startStyle.backgroundColor
  ghost.style.borderStyle = startStyle.borderTopStyle
  ghost.style.borderWidth = startStyle.borderTopWidth
  ghost.style.borderColor = startStyle.borderTopColor
  ghost.style.borderRadius = startStyle.borderRadius
  ghost.style.pointerEvents = 'none'
  ghost.style.zIndex = '50'
  document.body.appendChild(ghost)

  const landOn = (attempt = 0) => {
    const target = document.querySelector<HTMLElement>(targetSelector)

    // The target mounts after React commits the click; retry a few frames if needed
    if (!target) {
      if (attempt < 10) requestAnimationFrame(() => landOn(attempt + 1))
      else ghost.remove()
      return
    }

    // Finish the target's own entrance animation (such as hero-pill-enter)
    // before measuring. Otherwise the target is measured partway through its
    // slide, the ghost lands short, and the target jumps when it finishes.
    target.getAnimations().forEach((animation) => {
      if (animation instanceof CSSAnimation) animation.finish()
    })

    const end = target.getBoundingClientRect()
    const endStyle = getComputedStyle(target)

    const flight = ghost.animate(
      [
        {
          left: `${start.left}px`,
          top: `${start.top}px`,
          width: `${start.width}px`,
          height: `${start.height}px`,
          backgroundColor: startStyle.backgroundColor,
          borderColor: startStyle.borderTopColor,
          borderWidth: startStyle.borderTopWidth,
          borderRadius: startStyle.borderRadius,
        },
        {
          left: `${end.left}px`,
          top: `${end.top}px`,
          width: `${end.width}px`,
          height: `${end.height}px`,
          backgroundColor: endStyle.backgroundColor,
          borderColor: endStyle.borderTopColor,
          borderWidth: endStyle.borderTopWidth,
          borderRadius: endStyle.borderRadius,
        },
      ],
      { duration, easing: EASE, fill: 'forwards' }
    )

    // Hand the border style over to the target's style partway through,
    // since border-style can't be interpolated (e.g. dashed -> solid)
    window.setTimeout(() => {
      ghost.style.borderStyle = endStyle.borderTopStyle
    }, duration * 0.5)

    ghost.animate(
      [{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }],
      { duration, easing: 'linear', fill: 'forwards' }
    )

    target.animate([{ opacity: 0 }, { opacity: 1 }], {
      delay: duration * 0.5,
      duration: duration * 0.5,
      easing: 'ease-out',
      fill: 'backwards',
    })

    flight.onfinish = () => ghost.remove()
  }

  requestAnimationFrame(() => landOn())
}
