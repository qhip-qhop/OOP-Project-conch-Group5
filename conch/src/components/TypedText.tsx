import { useEffect, useState } from 'react'

// Types `text` out letter by letter, starting after `delay` ms
export function useTypewriter(text: string, speed = 18, delay = 0) {
  const [count, setCount] = useState(0)

  useEffect(() => {
    setCount(0)

    let interval = 0
    const start = window.setTimeout(() => {
      let i = 0
      interval = window.setInterval(() => {
        i += 1
        setCount(i)
        if (i >= text.length) window.clearInterval(interval)
      }, speed)
    }, delay)

    return () => {
      window.clearTimeout(start)
      window.clearInterval(interval)
    }
  }, [text, speed, delay])

  return text.slice(0, count)
}

// The unrevealed part stays in layout (invisible), so the surrounding
// element doesn't shift while the text types in.
export default function TypedText({
  text,
  speed = 18,
  delay = 0,
}: {
  text: string
  speed?: number
  delay?: number
}) {
  const typed = useTypewriter(text, speed, delay)

  return (
    <>
      {typed}
      <span className="invisible" aria-hidden="true">
        {text.slice(typed.length)}
      </span>
    </>
  )
}
