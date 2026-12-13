import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import './index.css'
import App from './App.tsx'
import { DialogProvider } from './components/Dialog'
import { preloadSounds } from './components/audio'

import typeSound from './assets/sfx/type.wav'
import typeBackSound from './assets/sfx/typeback.wav'
import pipSound from './assets/sfx/pipsound.wav'
import fetchLoadSound from './assets/sfx/fetchload.wav'
import fetchDoneSound from './assets/sfx/fetchdone.wav'
import lightModeSound from './assets/sfx/lightmodereal.wav'
import darkModeSound from './assets/sfx/darkmodereal.wav'
import tickSound from './assets/sfx/tick.wav'
import sfx0to25 from './assets/sfx/0to25.wav'
import sfx26to50 from './assets/sfx/26to50.wav'
import sfx51to75 from './assets/sfx/51to75.wav'
import sfx76to89 from './assets/sfx/76to89.wav'
import sfx90to100 from './assets/sfx/90to100.wav'

preloadSounds([
  typeSound,
  typeBackSound,
  pipSound,
  fetchLoadSound,
  fetchDoneSound,
  lightModeSound,
  darkModeSound,
  tickSound,
  sfx0to25,
  sfx26to50,
  sfx51to75,
  sfx76to89,
  sfx90to100,
])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <DialogProvider>
        <App />
      </DialogProvider>
    </BrowserRouter>
  </StrictMode>,
)
