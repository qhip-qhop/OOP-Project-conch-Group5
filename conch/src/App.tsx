import { useEffect, useState } from 'react'
import { Routes, Route, useLocation } from 'react-router'

import Navbar from './components/Navbar'
import QuizPage from './pages/QuizPage'
import HistoryPage from './pages/HistoryPage'
import SettingsPage from './pages/SettingsPage'

import { playSound } from './components/audio'
import lightModeSound from './assets/sfx/lightmodereal.wav'
import darkModeSound from './assets/sfx/darkmodereal.wav'

type Theme = 'light' | 'dark'

const getInitialTheme = (): Theme => {
  const stored = localStorage.getItem('theme')

  return stored === 'dark' || stored === 'light'
    ? stored
    : 'light'
}

export default function App() {
  const location = useLocation()
  const [theme, setTheme] = useState<Theme>(getInitialTheme)

  useEffect(() => {
    document.documentElement.classList.toggle(
      'dark',
      theme === 'dark'
    )

    localStorage.setItem('theme', theme)
  }, [theme])

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light'

    setTheme(next)

    playSound(next === 'light' ? lightModeSound : darkModeSound)
  }

  return (
    <div className="min-h-screen bg-light-bg text-light-text dark:bg-dark-bg dark:text-dark-text flex items-start justify-center pt-4.5 pb-8 font-mono">
      <div className="flex flex-col gap-4 w-[70vw] max-w-300 min-h-[70vh]">

        <Navbar
          theme={theme}
          onToggleTheme={toggleTheme}
        />

        <div key={location.pathname} className="pt-12 page-enter">
        <Routes>
          <Route path="/" element={<QuizPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Routes>
        </div>

      </div>
    </div>
  )
}
