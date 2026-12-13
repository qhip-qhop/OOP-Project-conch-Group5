import type { QuizQuestion } from '../services/gemini'

const splitChoices = (value: string) =>
  value
    .split('|')
    .map((part) => part.trim())
    .filter(Boolean)

const normalize = (value: string) => value.trim().toLowerCase()

// ABSTRACTION: callers only know that a checker can grade an answer.
// How each question type is graded is hidden inside the subclasses.
abstract class AnswerChecker {
  // ENCAPSULATION: the expected answer is private; only check() reads it
  #expected: string

  constructor(expected: string) {
    this.#expected = expected
  }

  // Shared entry point used by every subclass
  check(given?: string): boolean {
    if (!given?.trim()) return false
    return this.matches(given)
  }

  // Each subclass defines what "matches" means for its question type
  protected abstract matches(given: string): boolean

  // INHERITANCE: subclasses read the expected answer through this getter
  protected get expected(): string {
    return this.#expected
  }
}

// INHERITANCE: extends AnswerChecker. Used for MC, true/false, and fill-in.
class SingleAnswerChecker extends AnswerChecker {
  protected matches(given: string): boolean {
    return normalize(given) === normalize(this.expected)
  }
}

// INHERITANCE: extends AnswerChecker. Used for checkbox, where order doesn't matter.
class MultiAnswerChecker extends AnswerChecker {
  protected matches(given: string): boolean {
    const picked = splitChoices(given).map(normalize).sort()
    const expected = splitChoices(this.expected).map(normalize).sort()

    return (
      picked.length === expected.length &&
      picked.every((choice, i) => choice === expected[i])
    )
  }
}

// POLYMORPHISM: the factory returns different subclasses, and every caller
// uses the same check() call regardless of which one it got back.
const checkerFor = (question: QuizQuestion): AnswerChecker =>
  question.type === 'checkbox'
    ? new MultiAnswerChecker(question.answer)
    : new SingleAnswerChecker(question.answer)

// Some generated checkbox questions come back with every choice joined into
// one string ("A|B|C|D"). Split them back into separate choices.
export const normalizeQuestion = (question: QuizQuestion): QuizQuestion => {
  const joined = question.choices.length === 1 && question.choices[0].includes('|')

  return {
    ...question,
    choices: joined ? splitChoices(question.choices[0]) : question.choices,
  }
}

export const isCorrect = (question: QuizQuestion, given?: string): boolean =>
  checkerFor(question).check(given)

export const getScore = (
  questions: QuizQuestion[],
  answers: Record<number, string>
) => {
  const correct = questions.filter((q, i) => isCorrect(q, answers[i])).length
  const total = questions.length

  return {
    correct,
    total,
    percent: total > 0 ? Math.round((correct / total) * 100) : 0,
  }
}

export const formatAnswer = (question: QuizQuestion, value?: string) => {
  if (!value?.trim()) return 'No answer'

  return question.type === 'checkbox'
    ? splitChoices(value).join(', ')
    : value
}

export const formatDuration = (ms: number) => {
  const totalSeconds = Math.round(ms / 1000)

  if (totalSeconds < 60) return `${totalSeconds}s`

  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60

  return `${minutes}m ${seconds}s`
}
