import { useEffect, useState } from 'react'

import { playSound } from '../components/audio'
import pipSound from '../assets/sfx/pipsound.wav'

const SETTINGS_LIST = [
  {
    title: 'General',
    items: [
      {
        key: 'defaultDifficulty',
        label: 'default difficulty',
        options: ['easy', 'normal', 'hard'],
      },
      {
        key: 'defaultMode',
        label: 'default mode',
        options: ['all', 'mc', 'true/false', 'checkbox', 'fill-in'],
      },
      {
        key: 'defaultCount',
        label: 'default question count',
        options: ['5', '10', '20'],
      },
      {
        key: 'confirmExit',
        label: 'confirm before closing quiz',
        options: ['on', 'off'],
      },
      {
        key: 'revealAnswers',
        label: 'reveal questions on summary',
        options: ['on', 'off'],
      },
    ],
  },
  {
    title: 'Mechanics',
    items: [
      {
        key: 'questionTimer',
        label: 'question timer',
        options: ['off', '5', '10s', '30s', '60s', '90s', '120s'],
      },
      {
        key: 'perfectMode',
        label: 'perfect mode',
        options: ['off', 'on'],
      },
      {
        key: 'backTracking',
        label: 'back tracking',
        options: ['on', 'off'],
      },
      {
        key: 'instantReveal',
        label: 'instant answer feedback',
        options: ['off', 'on'],
      },
    ],
  },
  {
    title: 'Controls (nope)',
    items: [
      {
        key: 'hotkeys',
        label: 'keyboard hotkeys',
        options: ['on', 'off'],
      },
      {
        key: 'autoNext',
        label: 'auto-advance on select',
        options: ['off', 'on'],
      },
    ],
  },
]

const DEFAULT_SETTINGS: Record<string, string> = Object.fromEntries(
  SETTINGS_LIST.flatMap((section) => section.items).map((item) => [
    item.key,
    item.options[0],
  ])
)

export default function SettingsPage() {
  const [settings, setSettings] = useState<Record<string, string>>(() => {
    const saved = localStorage.getItem('conch_settings')
    return { ...DEFAULT_SETTINGS, ...(saved ? JSON.parse(saved) : {}) }
  })

  useEffect(() => {
    localStorage.setItem('conch_settings', JSON.stringify(settings))
  }, [settings])

  const handleCycle = (key: string, options: string[]) => {
    if (key === 'resetSettings') {
      setSettings({ ...DEFAULT_SETTINGS })
      return
    }

    const current = settings[key] ?? options[0]
    const next = options[(options.indexOf(current) + 1) % options.length]

    playSound(pipSound, 0.5)

    setSettings((prev) => ({ ...prev, [key]: next }))
  }

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col gap-10 pb-12 font-mono">
      <div className="flex flex-col gap-1">
        <div className="text-2xl font-bold text-light-text dark:text-dark-text">
          Settings
        </div>
        <div className="text-xs tracking-wider lowercase text-light-text/60 dark:text-dark-text/60">
          manage display preferences, audio cues, and local session data
        </div>
      </div>

      {SETTINGS_LIST.map((section) => (
        <section key={section.title} className="flex flex-col">
          <h2 className="mb-2 text-xs tracking-wider lowercase text-light-text/50 dark:text-dark-text/50">
            {section.title}
          </h2>

          {section.items.map((item) => (
            <button
              type="button"
              key={item.key}
              onClick={() => handleCycle(item.key, item.options)}
              className="group flex w-full items-center justify-between gap-4 py-3 border-b border-light-text/10 dark:border-dark-text/10 cursor-pointer select-none text-left text-light-text dark:text-dark-text"
            >
              <span className="text-sm opacity-70 group-hover:opacity-100 transition-opacity">
                {item.label}
              </span>

              <span className="text-sm font-bold opacity-80 group-hover:opacity-100 transition-opacity">
                {settings[item.key] ?? item.options[0]}
              </span>
            </button>
          ))}
        </section>
      ))}
    </div>
  )
}
