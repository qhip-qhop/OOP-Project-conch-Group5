import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { type QuizSession } from './QuizPage'
import { useDialog } from '../components/Dialog'

const ITEMS_PER_PAGE = 5

export default function HistoryPage() {
  const [history, setHistory] = useState<QuizSession[]>([])
  const [search, setSearch] = useState('')
  const [currentPage, setCurrentPage] = useState(1)

  const navigate = useNavigate()
  const { confirm } = useDialog()

  useEffect(() => {
    const raw = localStorage.getItem('quiz_history')
    if (raw) {
      try {
        setHistory(JSON.parse(raw))
      } catch (err) {
        console.error('Failed to parse quiz_history:', err)
      }
    }
  }, [])

  const onSelectQuiz = (session: QuizSession) => {
    navigate('/', { state: { session } })
  }

  const filtered = history.filter((item) => {
    const query = search.toLowerCase().trim()
    return (
      item.topic.toLowerCase().includes(query) ||
      item.date.toLowerCase().includes(query)
    )
  })

  const handleRetake = (session: QuizSession) => {
    navigate('/', {
      state: {
        session: {
          ...session,
          answers: {},
          currentIndex: 0,
          isFinished: false,
          timings: {},
          score: 0,
        },
      },
    })
  }

  const handleDelete = async (id: string) => {
    if (!(await confirm('Are you sure you want to delete this quiz?'))) return

    const updatedHistory = history.filter((item) => item.id !== id)

    setHistory(updatedHistory)
    localStorage.setItem('quiz_history', JSON.stringify(updatedHistory))
  }

  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE)
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE
  const paginatedItems = filtered.slice(startIndex, startIndex + ITEMS_PER_PAGE)

  const handleSearchChange = (value: string) => {
    setSearch(value)
    setCurrentPage(1)
  }

  return (
    <div className="w-full max-w-4xl mx-auto flex flex-col gap-10 pb-12 font-mono">
      <div className="flex flex-col gap-1">
        <div className="text-2xl font-bold text-light-text dark:text-dark-text">
          History
        </div>
        <div className="text-xs tracking-wider lowercase text-light-text/60 dark:text-dark-text/60">
          archive of previous quiz runs, performance breakdown, and answer logs
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="text-xs tracking-wider lowercase text-light-text/60 dark:text-dark-text/60">
            past sessions: {filtered.length} quizzes
          </div>

          <input
            type="text"
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Search topic or date..."
            spellCheck="false"
            className="w-56 max-w-full bg-transparent border-b border-light-text/20 dark:border-dark-text/20 px-1 py-1 text-sm text-light-text dark:text-dark-text placeholder:text-light-text/40 dark:placeholder:text-dark-text/40 outline-none focus:border-light-text/60 dark:focus:border-dark-text/60 transition-colors"
          />
        </div>

        <div className="flex flex-col">
          <div className="flex items-center px-2 py-2 border-b border-light-text/20 dark:border-dark-text/20 text-xs tracking-wider lowercase text-light-text/50 dark:text-dark-text/50">
            <div className="flex-2">date</div>
            <div className="flex-4">topic</div>
            <div className="flex-1">mode</div>
            <div className="flex-1">difficulty</div>
            <div className="flex-1">score</div>
            <div className="w-8" />
          </div>

          {paginatedItems.length === 0 ? (
            <div className="text-center py-10 text-sm text-light-text/50 dark:text-dark-text/50">
              No quiz history found.
            </div>
          ) : (
            paginatedItems.map((item) => (
              <div
                key={item.id}
                onClick={() => onSelectQuiz(item)}
                className="group/row relative has-[details[open]]:z-50 flex items-center px-2 py-3 border-b border-light-text/10 dark:border-dark-text/10 cursor-pointer text-sm text-light-text dark:text-dark-text"
              >
                <div className="flex-2 opacity-70 group-hover/row:opacity-100">
                  {item.date}
                </div>
                <div className="flex-4 lowercase opacity-70 group-hover/row:opacity-100">
                  {item.topic}
                </div>
                <div className="flex-1 opacity-70 group-hover/row:opacity-100">
                  {item.mode}
                </div>
                <div className="flex-1 opacity-70 group-hover/row:opacity-100">
                  {item.difficulty}
                </div>
                <div className="flex-1 font-bold opacity-70 group-hover/row:opacity-100">
                  {item.score}/{item.totalQuestions}
                </div>

                <div
                  className="w-8 relative flex justify-center"
                  onClick={(e) => e.stopPropagation()}
                >
                  <details name="history-menu" className="group relative">
                    <summary className="list-none cursor-pointer text-lg px-2 opacity-60 hover:opacity-100 transition-opacity">
                      ⋮
                    </summary>

                    <div className="absolute right-0 top-full mt-2 w-36 p-1 rounded-xl border border-light-text/15 dark:border-dark-text/15 bg-light-bg dark:bg-dark-bg text-light-text dark:text-dark-text shadow-xl z-50 origin-top-right transition-all duration-300 ease-out opacity-0 scale-95 translate-y-1 group-open:opacity-100 group-open:scale-100 group-open:translate-y-0">
                      <button
                        type="button"
                        onClick={() => handleRetake(item)}
                        className="cursor-pointer w-full flex items-center gap-2 text-left px-3 py-2 text-sm rounded-lg opacity-80 hover:opacity-100 transition-opacity"
                      >
                        <span className="material-symbols-outlined text-xs">
                          repeat
                        </span>
                        Retake
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="cursor-pointer w-full flex items-center gap-2 text-left px-3 py-2 text-sm rounded-lg text-red-500 dark:text-red-400 opacity-80 hover:opacity-100 transition-opacity"
                      >
                        <span className="material-symbols-outlined text-xs">
                          delete
                        </span>
                        Delete
                      </button>
                    </div>
                  </details>
                </div>
              </div>
            ))
          )}
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between w-full text-xs text-light-text/60 dark:text-dark-text/60">
            <div>
              page {currentPage} of {totalPages}
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="cursor-pointer transition-opacity hover:opacity-100 disabled:opacity-30 disabled:cursor-not-allowed"
              >
                prev
              </button>

              {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                <button
                  key={page}
                  type="button"
                  onClick={() => setCurrentPage(page)}
                  className={`cursor-pointer transition-opacity ${
                    currentPage === page
                      ? 'font-bold text-light-text dark:text-dark-text underline underline-offset-4'
                      : 'opacity-60 hover:opacity-100'
                  }`}
                >
                  {page}
                </button>
              ))}

              <button
                type="button"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="cursor-pointer transition-opacity hover:opacity-100 disabled:opacity-30 disabled:cursor-not-allowed"
              >
                next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
