import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'

import FilterGroup from '../components/FilterGroup'
import HeroInput from '../components/HeroInput'
import QuestionCard from '../components/QuestionCard'
import LoadingCard from '../components/LoadingCard'
import MorphCard from '../components/MorphCard'
import { playSound } from '../components/audio'
import { useDialog } from '../components/Dialog'
import ScoreCard from '../components/ScoreCard'

import tickSound from '../assets/sfx/tick.wav'
import sfx0to25 from '../assets/sfx/0to25.wav'
import sfx26to50 from '../assets/sfx/26to50.wav'
import sfx51to75 from '../assets/sfx/51to75.wav'
import sfx76to89 from '../assets/sfx/76to89.wav'
import sfx90to100 from '../assets/sfx/90to100.wav'

import {
  generateQuiz,
  type QuizQuestion,
} from '../services/gemini'
import { getScore, isCorrect, normalizeQuestion } from '../components/Scoring'

type FetchPhase = 'idle' | 'fetching' | 'done'

interface BaseSession {
  id: string
  date: string
  topic: string
}

// INHERITANCE: QuizSession extends BaseSession, so it inherits id, date, and topic
export interface QuizSession extends BaseSession {
  mode: string
  difficulty: string
  totalQuestions: number
  score: number
  questions: QuizQuestion[]
  answers: Record<number, string>

  currentIndex?: number
  isFinished?: boolean
  timings?: Record<number, number>
}

const getSavedSettings = () => {
  try {
    const raw = localStorage.getItem('conch_settings')
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

// POLYMORPHISM: one generic function reads any stored type
function readStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

// ENCAPSULATION: quiz state and storage access stay inside this component
export default function QuizPage() {
  const savedSettings = getSavedSettings()
  const [submittedAnswers, setSubmittedAnswers] = useState<Record<number, boolean>>({})
  const instantReveal = savedSettings.instantReveal === 'on'

  const [difficulty, setDifficulty] = useState(
    () => savedSettings.defaultDifficulty || 'easy'
  )
  const [mode, setMode] = useState(
    () => savedSettings.defaultMode || 'all'
  )
  const [questioncount, setQuestioncount] = useState(
    () => savedSettings.defaultCount || '5'
  )

  const timerLimit =
  savedSettings.questionTimer && savedSettings.questionTimer !== 'off'
    ? parseInt(savedSettings.questionTimer, 10)
    : 0
  const isDeathMode = savedSettings.perfectMode === 'on'

  const allowBackTracking = (savedSettings.backTracking ?? 'on') === 'on'
  const hotkeysEnabled = (savedSettings.hotkeys ?? 'on') === 'on'
  const autoNextEnabled = savedSettings.autoNext === 'on'

  const { alert, confirm } = useDialog()
  const autoNextTimer = useRef<number | null>(null)

  const [remainingTimes, setRemainingTimes] = useState<Record<number, number>>({})
  const [questions, setQuestions] = useState<QuizQuestion[]>(() => {
    const saved = localStorage.getItem('quiz_questions')
    if (!saved) return []
    try {
      return (JSON.parse(saved) as QuizQuestion[]).map(normalizeQuestion)
    } catch {
      return []
    }
  })

  const [answers, setAnswers] = useState<Record<number, string>>(() => {
    const saved = localStorage.getItem('quiz_answers')
    if (!saved) return {}
    try {
      return JSON.parse(saved)
    } catch {
      return {}
    }
  })

  const [currentIndex, setCurrentIndex] = useState(() => {
    const saved = localStorage.getItem('quiz_current_index')
    return saved ? Number(saved) : 0
  })

  const [loading, setLoading] = useState(false)
  const [topic, setTopic] = useState(() => {
    return localStorage.getItem('quiz_topic') || ''
  })
  const [files, setFiles] = useState<File[]>([])
  const [fetchPhase, setFetchPhase] = useState<FetchPhase>('idle')
  const [textFading, setTextFading] = useState(false)

  const [showQuestions, setShowQuestions] = useState(() => {
    const saved = localStorage.getItem('quiz_questions')
    if (!saved) return false
    try {
      const parsed = JSON.parse(saved)
      return Array.isArray(parsed) && parsed.length > 0
    } catch {
      return false
    }
  })

  const [isAnswering, setIsAnswering] = useState(() => {
    const saved = localStorage.getItem('is_answering')
    return saved ? JSON.parse(saved) : false
  })

  const [isFinished, setIsFinished] = useState<boolean>(() =>
    readStored<boolean>('quiz_finished', false)
  )
  const [timings, setTimings] = useState<Record<number, number>>(() =>
    readStored<Record<number, number>>('quiz_timings', {})
  )

  const [sessionId, setSessionId] = useState<string | null>(() => {
    return localStorage.getItem('quiz_session_id')
  })

  // The score screen appears only after the card has faded out.
  // The score sound plays on that card -> score transition, not on reopen.
  const [scoreShown, setScoreShown] = useState(isFinished)

  useEffect(() => {
    if (!isFinished) {
      setScoreShown(false)
      return
    }
    if (scoreShown) return

    const timer = window.setTimeout(() => {
      const percent = getScore(questions, answers).percent
      const scoreSrc =
        percent <= 25 ? sfx0to25
          : percent <= 50 ? sfx26to50
          : percent <= 75 ? sfx51to75
          : percent <= 89 ? sfx76to89
          : sfx90to100

      playSound(scoreSrc, 0.6)

      setScoreShown(true)
    }, 200)

    transitionTimers.current.push(timer)
  }, [isFinished])

  // Once the current question has an answer, it can't be revisited
  const canGoBack = allowBackTracking && !answers[currentIndex]?.trim()

  const transitionTimers = useRef<number[]>([])
  const questionStartedAt = useRef(Date.now())
  const location = useLocation()

  useEffect(() => {
    localStorage.setItem('quiz_questions', JSON.stringify(questions))
  }, [questions])

  useEffect(() => {
    localStorage.setItem('quiz_current_index', currentIndex.toString())
  }, [currentIndex])

  useEffect(() => {
    localStorage.setItem('quiz_answers', JSON.stringify(answers))
  }, [answers])

  useEffect(() => {
    localStorage.setItem('quiz_topic', topic)
  }, [topic])

  useEffect(() => {
    localStorage.setItem('is_answering', JSON.stringify(isAnswering))
  }, [isAnswering])

  useEffect(() => {
    localStorage.setItem('quiz_finished', JSON.stringify(isFinished))
  }, [isFinished])

  useEffect(() => {
    localStorage.setItem('quiz_timings', JSON.stringify(timings))
  }, [timings])

  useEffect(() => {
    if (location.state?.session) {
      const { session } = location.state as {
        session: QuizSession
      }

      setQuestions(session.questions.map(normalizeQuestion))
      setAnswers(session.answers || {})
      setTopic(session.topic)
      setSessionId(session.id)

      const savedIndex = session.currentIndex ?? 0

      setCurrentIndex(
        Math.min(savedIndex, session.questions.length - 1)
      )

      const completed =
        session.isFinished ??
        (Object.keys(session.answers || {}).length >=
          session.totalQuestions)

      setIsFinished(completed)
      setScoreShown(completed)

      setTimings(session.timings || {})

      setShowQuestions(true)
      setIsAnswering(true)

      questionStartedAt.current = Date.now()

      localStorage.setItem('quiz_session_id', session.id)
    }
  }, [location.state])

  useEffect(() => {
    if (!sessionId) return

    try {
      const raw = localStorage.getItem('quiz_history')
      if (!raw) return

      const history: QuizSession[] = JSON.parse(raw)

      const updated = history.map((item) =>
        item.id === sessionId
          ? {
              ...item,
              answers,
              currentIndex,
              isFinished,
              timings,
            }
          : item
      )

      localStorage.setItem(
        'quiz_history',
        JSON.stringify(updated)
      )
    } catch (err) {
      console.error('Failed to save quiz progress:', err)
    }
  }, [
    answers,
    currentIndex,
    isFinished,
    timings,
    sessionId,
  ])

  const clearTransitionTimers = () => {
    transitionTimers.current.forEach((timer) => window.clearTimeout(timer))
    transitionTimers.current = []
  }

  useEffect(() => {
    if (!timerLimit || !showQuestions || !isAnswering || isFinished) return

    setRemainingTimes((prev) =>
      prev[currentIndex] !== undefined
        ? prev
        : { ...prev, [currentIndex]: timerLimit }
    )
  }, [currentIndex, timerLimit, showQuestions, isAnswering, isFinished])


  const currentRemaining = remainingTimes[currentIndex] ?? timerLimit

  useEffect(() => {
    if (!timerLimit || !showQuestions || !isAnswering || isFinished) return

    if (currentRemaining <= 0) {
      if (currentIndex < questions.length - 1) {
        goToQuestion(currentIndex + 1)
      } else {
        handleFinish()
      }
      return
    }

    const interval = window.setInterval(() => {
      playSound(tickSound, 0.4)

      setRemainingTimes((prev) => ({
        ...prev,
        [currentIndex]: Math.max(0, (prev[currentIndex] ?? timerLimit) - 1),
      }))
    }, 1000)

    return () => window.clearInterval(interval)
  }, [currentRemaining, timerLimit, showQuestions, isAnswering, isFinished, currentIndex, questions.length])

  useEffect(() => {
    return () => clearTransitionTimers()
  }, [])

  useEffect(() => {
    if (!hotkeysEnabled || !showQuestions || !isAnswering || isFinished) return

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const isTyping =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement

      if (isTyping) return

      const q = questions[currentIndex]
      if (!q) return

      // 1-9: Select or toggle choice
      if (e.key >= '1' && e.key <= '9') {
        const choiceIndex = Number(e.key) - 1
        const choice = q.choices?.[choiceIndex]
        if (!choice) return

        e.preventDefault()

        if (q.type === 'checkbox') {
          const currentList = (answers[currentIndex] ?? '')
            .split('|')
            .map((s) => s.trim())
            .filter(Boolean)

          const exists = currentList.includes(choice)
          const nextList = exists
            ? currentList.filter((item) => item !== choice)
            : [...currentList, choice]

          handleSelectChoice(nextList.join('|'))
        } else {
          handleSelectChoice(choice)
        }
        return
      }

      // ArrowLeft: Previous question
      if (e.key === 'ArrowLeft') {
        if (canGoBack && currentIndex > 0) {
          e.preventDefault()
          handlePrev()
        }
        return
      }

      // ArrowRight or Enter: Submit (if instantReveal) or Next / Finish
      if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault()

        if (
          instantReveal &&
          !submittedAnswers[currentIndex] &&
          (q.type === 'checkbox' || q.type === 'fill-in')
        ) {
          handleSubmitAnswer()
          return
        }

        if (currentIndex < questions.length - 1) {
          handleNext()
        } else {
          handleFinish()
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    hotkeysEnabled,
    showQuestions,
    isAnswering,
    isFinished,
    currentIndex,
    questions,
    answers,
    canGoBack,
    instantReveal,
    submittedAnswers,
  ])

  const clearAutoNextTimer = () => {
    if (autoNextTimer.current !== null) {
      window.clearTimeout(autoNextTimer.current)
      autoNextTimer.current = null
    }
  }

  useEffect(() => {
    return () => clearAutoNextTimer()
  }, [currentIndex])

  const handleSelectChoice = (choice: string) => {
    if (submittedAnswers[currentIndex]) return

    const updatedAnswers = {
      ...answers,
      [currentIndex]: choice,
    }
    setAnswers(updatedAnswers)

    const isSingleSelect =
      currentQuestion.type === 'mc' || currentQuestion.type === 'true/false'

    if (instantReveal && isSingleSelect) {
      setSubmittedAnswers((prev) => ({
        ...prev,
        [currentIndex]: true,
      }))
    }

    if (isSingleSelect && (autoNextEnabled || isDeathMode)) {
      clearAutoNextTimer()

      const wrongInDeathMode =
        isDeathMode && !isCorrect(currentQuestion, choice)

      if (wrongInDeathMode || autoNextEnabled) {
        const delay = instantReveal ? 700 : 300

        autoNextTimer.current = window.setTimeout(() => {
          if (wrongInDeathMode) {
            handleFinish(updatedAnswers)
          } else if (currentIndex < questions.length - 1) {
            goToQuestion(currentIndex + 1)
          } else {
            handleFinish(updatedAnswers)
          }
        }, delay)
      }
    }
  }

  const handleSubmitAnswer = () => {
    const answer = answers[currentIndex]

    if (!answer || !answer.trim()) return

    setSubmittedAnswers((prev) => ({
      ...prev,
      [currentIndex]: true,
    }))
  }

  const goToQuestion = (index: number) => {
    const now = Date.now()

    setTimings((prev) => ({
      ...prev,
      [currentIndex]:
        (prev[currentIndex] ?? 0) + (now - questionStartedAt.current),
    }))
    questionStartedAt.current = now
    setCurrentIndex(index)
  }

  const handleNext = () => {
    if (isDeathMode) {
      const currentQ = questions[currentIndex]
      const givenAnswer = answers[currentIndex]
      if (!isCorrect(currentQ, givenAnswer)) {
        handleFinish()
        return
      }
    }

    if (currentIndex < questions.length - 1) {
      goToQuestion(currentIndex + 1)
    }
  }

  const handlePrev = () => {
    if (!canGoBack) return
    if (currentIndex > 0) {
      goToQuestion(currentIndex - 1)
    }
  }

  const handleFinish = (latestAnswers: Record<number, string> = answers) => {
    clearAutoNextTimer()
    const now = Date.now()
    const finalTimings = {
      ...timings,
      [currentIndex]:
        (timings[currentIndex] ?? 0) + (now - questionStartedAt.current),
    }

    setTimings(finalTimings)
    setIsFinished(true)

    const { correct } = getScore(questions, latestAnswers)

    try {
      const raw = localStorage.getItem('quiz_history')
      const history: QuizSession[] = raw ? JSON.parse(raw) : []

      localStorage.setItem(
        'quiz_history',
        JSON.stringify(
          history.map((item) =>
            item.id === sessionId
              ? { ...item, score: correct, answers: latestAnswers }
              : item
          )
        )
      )
    } catch (e) {
      console.error('Failed to save score to history:', e)
    }
  }

  const handleRetake = () => {
    setAnswers({})
    setTimings({})
    setCurrentIndex(0)
    setIsFinished(false)
    questionStartedAt.current = Date.now()
  }

  const handleGenerate = async () => {
    // Empty custom count falls back to 3
    const count = questioncount.trim() === '' ? 3 : Number(questioncount)

    if (!Number.isInteger(count) || count < 1 || count > 50) {
      await alert('Enter a question count between 1 and 50.')
      return
    }

    clearTransitionTimers()

    setIsAnswering(true)
    setIsFinished(false)
    setTimings({})
    setLoading(true)
    setShowQuestions(false)
    setFetchPhase('fetching')

    const start = performance.now()

    try {
      const data = await generateQuiz(
        topic,
        count,
        difficulty,
        mode,
        files
      )

      if (!data.questions || data.questions.length === 0) {
        throw new Error('No questions were generated.')
      }

      setTopic(data.topic)
      setQuestions(data.questions.map(normalizeQuestion))
      setAnswers({})
      setCurrentIndex(0)

      const newSession: QuizSession = {
        id: crypto.randomUUID(),
         date: new Date().toLocaleDateString('en-US', {
          month: 'short',
          day: '2-digit',
          year: 'numeric',
        }),
        topic: data.topic || topic || 'General Quiz',
        mode,
        difficulty,
        totalQuestions: data.questions.length,
        score: 0,
        questions: data.questions.map(normalizeQuestion),
        answers: {},

        currentIndex: 0,
        isFinished: false,
        timings: {},
      }

      setSessionId(newSession.id)
      localStorage.setItem('quiz_session_id', newSession.id)

      try {
        const raw = localStorage.getItem('quiz_history')
        const history: QuizSession[] = raw ? JSON.parse(raw) : []
        localStorage.setItem('quiz_history', JSON.stringify([newSession, ...history]))
      } catch (e) {
        console.error('Failed to save to history:', e)
      }

      // Keep the loader up for at least 5s, hold "Done!" briefly,
      // fade the text out, then let the same box grow into the quiz.
      const remaining = Math.max(0, 5000 - (performance.now() - start))

      const doneTimer = window.setTimeout(() => {
        setFetchPhase('done')

        const fadeTimer = window.setTimeout(() => {
          setTextFading(true)

          const swapTimer = window.setTimeout(() => {
            questionStartedAt.current = Date.now()
            setShowQuestions(true)
            setLoading(false)
            setFetchPhase('idle')
            setTextFading(false)
          }, 500)

          transitionTimers.current.push(swapTimer)
        }, 800)

        transitionTimers.current.push(fadeTimer)
      }, remaining)

      transitionTimers.current.push(doneTimer)

    } catch (err) {
      console.error('Quiz generation failed:', err)
      setIsAnswering(false)
      setFetchPhase('idle')
      setLoading(false)
      setShowQuestions(false)
    }
  }

  const resetQuiz = () => {
    setIsAnswering(false)
    setShowQuestions(false)
    setIsFinished(false)
    setQuestions([])
    setAnswers({})
    setTimings({})
    setRemainingTimes({})
    setCurrentIndex(0)
    setTopic('')

    setSessionId(null)
    localStorage.removeItem('quiz_session_id')
  }

  const handleCloseQuiz = async () => {
    const shouldConfirm =
      (getSavedSettings().confirmExit ?? 'on') === 'on'

    if (
      shouldConfirm &&
      !(await confirm('Close current quiz session?'))
    ) {
      return
    }

    if (sessionId) {
      try {
        const raw = localStorage.getItem('quiz_history')
        const history: QuizSession[] = raw ? JSON.parse(raw) : []

        const finalTimings = {
          ...timings,
          [currentIndex]:
            (timings[currentIndex] ?? 0) +
            (Date.now() - questionStartedAt.current),
        }

        const updated = history.map((item) =>
          item.id === sessionId
            ? {
                ...item,
                answers,
                currentIndex,
                isFinished,
                timings: finalTimings,
              }
            : item
        )

        localStorage.setItem('quiz_history', JSON.stringify(updated))
      } catch (err) {
        console.error('Failed to save quiz before closing:', err)
      }
    }

    resetQuiz()
  }

  const currentQuestion = questions[currentIndex]
  const isLastQuestion = currentIndex === questions.length - 1
  const isAnswerSubmitted = submittedAnswers[currentIndex] ?? false

  const isAnswerCorrect =
    isAnswerSubmitted &&
    isCorrect(currentQuestion, answers[currentIndex] ?? '')

  const showScore =
    showQuestions && !!currentQuestion && isAnswering && isFinished && scoreShown

  const stageVisible =
    (fetchPhase !== 'idle' && !showQuestions) ||
    (showQuestions && !!currentQuestion && isAnswering && !showScore)

  return (
    <div className="w-full">

      <div className="flex justify-center gap-8 flex-wrap">
        <FilterGroup
          label="difficulty"
          options={['easy', 'normal', 'hard']}
          icons={['child_care', 'school', 'history_edu']}
          selected={difficulty}
          onSelect={setDifficulty}
        />

        <FilterGroup
          label="mode"
          options={['all', 'mc', 'true/false', 'checkbox', 'fill-in']}
          icons={['apps', 'list_alt', 'flaky', 'check_box', 'keyboard']}
          selected={mode}
          onSelect={setMode}
        />

        <FilterGroup
          label="questions"
          options={['5', '10', '20', 'custom']}
          icons={['', '', '', 'tune']}
          selected={questioncount}
          onSelect={setQuestioncount}
        />
      </div>

      <div className="flex flex-col items-center min-h-[60vh] justify-center py-12">
        {showScore && (
          <div className="w-full flex justify-center">
            <ScoreCard
              topic={topic}
              questions={questions}
              answers={answers}
              timings={timings}
              revealAnswers={getSavedSettings().revealAnswers === 'on'}
              onRetake={handleRetake}
              onNewQuiz={resetQuiz}
            />
          </div>
        )}

        {stageVisible && (
          <MorphCard size={showQuestions ? 'wide' : 'narrow'} exiting={isFinished}>
            {showQuestions && currentQuestion ? (
              <div className="quiz-content-enter flex flex-col gap-4">
                <div className="flex items-center justify-between text-light-text/60 dark:text-dark-text/60">
                  <span className="lowercase">{topic}</span>

                  <div className="flex items-center gap-4">
                    {timerLimit > 0 && (
                      <span className={`font-mono font-bold ${currentRemaining <= 5 ? 'text-incorrect' : ''}`}>
                        {currentRemaining}s
                      </span>
                    )}

                    {!isFinished && (
                      <button
                        type="button"
                        className="material-symbols-outlined text-3xl! cursor-pointer"
                        onClick={handleCloseQuiz}
                      >
                        close
                      </button>
                    )}
                  </div>
                </div>

                <div key={currentIndex} className="question-step">
                  <QuestionCard
                    id={currentQuestion.id}
                    type={currentQuestion.type}
                    question={currentQuestion.question}
                    choices={currentQuestion.choices}
                    selectedChoice={answers[currentIndex]}
                    onSelectChoice={handleSelectChoice}
                    onSubmitAnswer={handleSubmitAnswer}
                    instantReveal={instantReveal}
                    isAnswerSubmitted={isAnswerSubmitted}
                    isAnswerCorrect={isAnswerCorrect}
                    onNext={handleNext}
                    onPrev={handlePrev}
                    onFinish={handleFinish}
                    isFirstQuestion={currentIndex === 0 || !canGoBack}
                    isLastQuestion={isLastQuestion}
                  />
                </div>
              </div>
            ) : (
              <LoadingCard
                status={fetchPhase === 'done' ? 'done' : 'fetching'}
                fading={textFading}
              />
            )}
          </MorphCard>
        )}

        {!loading && fetchPhase === 'idle' && !isAnswering && (
          <HeroInput
            value={topic}
            onChange={setTopic}
            onSubmit={handleGenerate}
            disabled={loading}
            files={files}
            onFilesChange={setFiles}
          />
        )}
      </div>
    </div>
  )
}
