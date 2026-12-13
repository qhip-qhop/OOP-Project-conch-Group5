import { useEffect, useState } from 'react'

import type { QuizQuestion } from '../services/gemini'
import { formatAnswer, formatDuration, getScore, isCorrect } from './Scoring'
import { morphTo } from './morph'

interface ScoreCardProps {
  topic: string
  questions: QuizQuestion[]
  answers: Record<number, string>
  timings: Record<number, number>
  revealAnswers: boolean
  onRetake: () => void
  onNewQuiz: () => void
}

const RING_RADIUS = 50
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS
const EASE_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)'

const buttonClass =
  'px-4 py-2 rounded-xl bg-light-bg dark:bg-dark-bg text-light-text dark:text-dark-text cursor-pointer transition-all duration-200 ease-in-out hover:opacity-80 hover:-translate-y-0.5 active:scale-95'

const toKeys = (value: string) =>
  value
    .split('|')
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean)

const keyOf = (value: string) => value.trim().toLowerCase()

function ReviewOptions({ question, given }: { question: QuizQuestion; given?: string }) {
  if (question.type === 'fill-in') {
    const hasAnswer = !!given?.trim()
    const ok = isCorrect(question, given)

    return (
      <div className="pl-7 text-sm flex flex-col gap-1">
        {hasAnswer ? (
          <div className={ok ? 'text-correct font-bold' : 'text-incorrect font-bold'}>
            {formatAnswer(question, given)}
            <span className="ml-2 text-xs font-normal opacity-70">(you answered)</span>
          </div>
        ) : (
          <div className="opacity-50">No answer</div>
        )}
        {!ok && (
          <div className="text-correct opacity-50">
            answer: {formatAnswer(question, question.answer)}
          </div>
        )}
      </div>
    )
  }

  const pickedKeys =
    question.type === 'checkbox'
      ? toKeys(given ?? '')
      : [keyOf(given ?? '')].filter(Boolean)
  const picked = new Set(pickedKeys)
  const correct = new Set(
    question.type === 'checkbox' ? toKeys(question.answer) : [keyOf(question.answer)]
  )
  const choiceKeys = new Set(question.choices.map(keyOf))

  const stray =
    question.type !== 'checkbox' && given?.trim() && !choiceKeys.has(keyOf(given))
      ? given.trim()
      : null

  return (
    <div className="pl-7 flex flex-col gap-1 text-sm">
      {question.choices.map((choice) => {
        const key = keyOf(choice)
        const isPicked = picked.has(key)
        const isRight = correct.has(key)

        const tone =
          isRight && isPicked
            ? 'text-correct font-bold'
            : isRight
              ? 'text-correct opacity-50'
              : isPicked
                ? 'text-incorrect font-bold'
                : 'text-light-text/50 dark:text-dark-text/50'

        return (
          <div key={choice} className={`flex items-center gap-2 ${tone}`}>
            <span className="w-3 text-center">{isRight ? '✓' : isPicked ? '✕' : ''}</span>
            <span>{choice}</span>
            {isPicked && (
              <span className="text-xs font-normal opacity-70">(you answered)</span>
            )}
          </div>
        )
      })}

      {stray && (
        <div className="flex items-center gap-2 text-incorrect font-bold">
          <span className="w-3 text-center">✕</span>
          <span>{stray}</span>
          <span className="text-xs font-normal opacity-70">(you answered)</span>
        </div>
      )}
    </div>
  )
}

// ABSTRACTION: ScoreCard renders the results it's given and doesn't know how scoring works
export default function ScoreCard({
  topic,
  questions,
  answers,
  timings,
  revealAnswers,
  onRetake,
  onNewQuiz,
}: ScoreCardProps) {
  const { correct, total, percent } = getScore(questions, answers)
  const [filled, setFilled] = useState(0)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const frame = requestAnimationFrame(() => setFilled(percent))
    return () => cancelAnimationFrame(frame)
  }, [percent])

  const totalTime = questions.reduce((sum, _, i) => sum + (timings[i] ?? 0), 0)
  const avgTime = total > 0 ? totalTime / total : 0
  const answered = questions.filter((_, i) => answers[i]?.trim()).length
  const ringColor = percent >= 70 ? 'stroke-correct' : 'stroke-incorrect'

  return (
    <div className="score-enter w-full max-w-5xl flex flex-col items-center">
      <style>{`
        @keyframes scoreFadeIn {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .score-enter { animation: scoreFadeIn 0.6s ease-in-out both; }

        * {
          scrollbar-width: thin;
          scrollbar-color: color-mix(in srgb, currentColor 35%, transparent) transparent;
        }
        *::-webkit-scrollbar { width: 8px; height: 8px; }
        *::-webkit-scrollbar-track { background: transparent; border: none; }
        *::-webkit-scrollbar-corner { background: transparent; }
        *::-webkit-scrollbar-thumb {
          background-color: color-mix(in srgb, currentColor 35%, transparent);
          border: none;
          border-radius: 9999px;
          background-clip: padding-box;
        }
        *::-webkit-scrollbar-thumb:hover {
          background-color: color-mix(in srgb, currentColor 60%, transparent);
        }
      `}</style>

      <div className="w-full flex items-start justify-center pt-0">
        {revealAnswers && (
          <div
            className={`grid overflow-hidden min-w-0 transition-[grid-template-columns,opacity,visibility,padding,flex-grow] duration-[650ms] ease-[cubic-bezier(0.76,0,0.24,1)] ${
              open
                ? 'grid-cols-[minmax(0,1fr)] grow pr-6 opacity-100 visible'
                : 'grid-cols-[minmax(0,0fr)] grow-0 pr-0 opacity-0 invisible'
            }`}
          >
            <div className="w-[42rem] shrink-0 flex flex-col gap-6">
              {questions.map((question, index) => (
                <div
                  key={index}
                  className={`flex flex-col gap-2 text-light-text dark:text-dark-text transition-[opacity,transform] duration-[650ms] ease-[cubic-bezier(0.76,0,0.24,1)] ${
                    open ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
                  }`}
                  style={{
                    transitionDelay: `${open ? 150 + index * 70 : 0}ms`,
                  }}
                >
                  <div className="flex items-baseline justify-between gap-4">
                    <div className="font-bold">
                      <span className="opacity-50 mr-2">{question.id}.</span>
                      {question.question}
                    </div>
                    <span className="shrink-0 text-xs opacity-60">
                      {formatDuration(timings[index] ?? 0)}
                    </span>
                  </div>

                  <ReviewOptions question={question} given={answers[index]} />
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="sticky top-20 shrink-0 flex flex-col items-center gap-4">
          <div className="flex flex-col items-center gap-1">
            <div className="text-sm text-light-text/70 dark:text-dark-text/70">
              Quiz complete
            </div>
            <div className="lowercase text-light-text/60 dark:text-dark-text/60">
              {topic}
            </div>
          </div>

          <div className="relative w-52 h-52">
            <svg viewBox="0 0 120 120" className="w-full h-full">
              <circle
                cx="60"
                cy="60"
                r={RING_RADIUS}
                fill="none"
                strokeWidth="10"
                className="stroke-light-bar dark:stroke-dark-bar"
              />
              <circle
                cx="60"
                cy="60"
                r={RING_RADIUS}
                fill="none"
                strokeWidth="10"
                strokeDasharray={RING_CIRCUMFERENCE}
                style={{
                  strokeDashoffset: RING_CIRCUMFERENCE * (1 - filled / 100),
                  transition: `stroke-dashoffset 1.4s ${EASE_OUT}`,
                }}
                transform="rotate(-90 60 60)"
                className={ringColor}
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center font-mono">
              <span className="text-4xl font-bold text-light-text dark:text-dark-text">
                {percent}%
              </span>
              <span className="text-xs text-light-text/60 dark:text-dark-text/60">
                {correct} of {total} correct
              </span>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-x-6 gap-y-1 text-sm text-light-text/70 dark:text-dark-text/70">
            <span>
              total{' '}
              <b className="text-light-text dark:text-dark-text">{formatDuration(totalTime)}</b>
            </span>
            <span>
              avg{' '}
              <b className="text-light-text dark:text-dark-text">{formatDuration(avgTime)}</b>
            </span>
            <span>
              answered{' '}
              <b className="text-light-text dark:text-dark-text">
                {answered}/{total}
              </b>
            </span>
          </div>

          <div className="flex flex-wrap justify-center gap-3">
            {revealAnswers && (
              <button
                type="button"
                onClick={() => setOpen((value) => !value)}
                className={buttonClass}
              >
                {open ? 'Hide' : 'View'}
              </button>
            )}

            <button
              type="button"
              onClick={(e) => {
                morphTo(e.currentTarget, '[data-morph="quiz"]')
                onRetake()
              }}
              className="px-4 py-2 rounded-xl bg-light-text dark:bg-dark-text text-light-bg dark:text-dark-bg font-bold cursor-pointer transition-all duration-200 ease-in-out hover:opacity-90 hover:-translate-y-0.5 active:scale-95"
            >
              Retake
            </button>

            <button
              type="button"
              onClick={(e) => {
                morphTo(e.currentTarget, '[data-morph="hero"]')
                onNewQuiz()
              }}
              className="px-4 py-2 rounded-xl border-2 border-dashed border-light-text/50 dark:border-dark-text/50 text-light-text dark:text-dark-text cursor-pointer transition-all duration-200 ease-in-out hover:border-solid hover:-translate-y-0.5 active:scale-95"
            >
              New quiz
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
