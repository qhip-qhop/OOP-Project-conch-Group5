import { useEffect } from 'react'
import type { CSSProperties } from 'react'

import { playLoop, playSound } from './audio'
import fetchLoadSound from '../assets/sfx/fetchload.wav'
import fetchDoneSound from '../assets/sfx/fetchdone.wav'

interface LoadingCardProps {
  status: 'fetching' | 'done'
  fading?: boolean
}

export default function LoadingCard({ status, fading = false }: LoadingCardProps) {
  const isDone = status === 'done'

  useEffect(() => {
    if (status !== 'fetching') return
    return playLoop(fetchLoadSound)
  }, [status])

  useEffect(() => {
    if (status === 'done') playSound(fetchDoneSound)
  }, [status])

  return (
    <>
      <style>
        {`
          @keyframes fetchCardFadeIn {
            from { opacity: 0; }
            to { opacity: 1; }
          }

          @keyframes fetchNotchPulse {
            0%,
            12.5% {
              transform:
                rotate(var(--angle))
                translateY(-20px)
                scale(0.7);
              opacity: 0.35;
            }

            37.5% {
              transform:
                rotate(var(--angle))
                translateY(-20px)
                scale(1.35);
              opacity: 1;
            }

            50%,
            100% {
              transform:
                rotate(var(--angle))
                translateY(-20px)
                scale(0.7);
              opacity: 0.35;
            }
          }

          .fetch-card-enter {
            animation: fetchCardFadeIn 1s ease-in-out forwards;
          }

          .fetch-notch {
            animation: fetchNotchPulse 1.28s ease-in-out infinite both;
            animation-delay: calc(var(--i) * 0.16s);
          }
        `}
      </style>

      <div className="fetch-card-enter">
        <div
          className={`flex min-h-32 flex-col items-center justify-center gap-6 font-mono transition-opacity duration-500 ease-in-out ${
            fading ? 'opacity-0' : 'opacity-100'
          }`}
        >
          {/* Spinner and hint keep their space on done and only fade, so nothing reflows */}
          <div
            className={`relative h-14 w-14 text-light-text dark:text-dark-text transition-opacity duration-500 ${
              isDone ? 'opacity-0' : 'opacity-100'
            }`}
          >
            {Array.from({ length: 8 }, (_, index) => {
              const notchStyle = {
                '--i': index,
                '--angle': `${index * 45}deg`,
              } as CSSProperties

              return (
                <span
                  key={index}
                  className="fetch-notch absolute left-1/2 top-1/2 -ml-1 -mt-1 h-2 w-2 rounded-full bg-current"
                  style={notchStyle}
                />
              )
            })}
          </div>

          <div className="text-center">
            <div className="text-lg font-bold text-light-text dark:text-dark-text">
              {isDone ? 'Done!' : 'Fetching.'}
            </div>

            <div
              className={`mt-1 text-sm text-light-text/60 dark:text-dark-text/60 transition-opacity duration-500 ${
                isDone ? 'opacity-0' : 'opacity-100'
              }`}
            >
              Do not close tab
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
