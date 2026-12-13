const ctx = new AudioContext()
const buffers = new Map<string, Promise<AudioBuffer>>()

// Keeps the output device awake. Bluetooth and some Windows outputs sleep
// when they receive no signal, and a gain of exactly 0 can count as silence.
const osc = ctx.createOscillator()
const keepAlive = ctx.createGain()
keepAlive.gain.value = 0.001
osc.frequency.value = 30
osc.connect(keepAlive)
keepAlive.connect(ctx.destination)
osc.start()

// Browsers keep the context suspended until a user gesture. Resume on every
// gesture, in case it gets suspended again.
const resume = () => {
  if (ctx.state !== 'running') ctx.resume()
}
window.addEventListener('pointerdown', resume, true)
window.addEventListener('keydown', resume, true)

// Fetch and decode once per file, then reuse the decoded buffer
const load = (src: string) => {
  let pending = buffers.get(src)
  if (!pending) {
    pending = fetch(src)
      .then((res) => res.arrayBuffer())
      .then((data) => ctx.decodeAudioData(data))
    buffers.set(src, pending)
  }
  return pending
}

export const preloadSounds = (srcs: string[]) => {
  srcs.forEach((src) => {
    load(src).catch((error) => {
      console.warn('[sfx] could not load', src, error)
    })
  })
}

const start = (buffer: AudioBuffer, volume: number, loop: boolean) => {
  const source = ctx.createBufferSource()
  const gain = ctx.createGain()
  gain.gain.value = volume
  source.buffer = buffer
  source.loop = loop
  source.connect(gain)
  gain.connect(ctx.destination)
  source.start()
  return source
}

export const playSound = (src: string, volume = 1) => {
  load(src)
    .then((buffer) => {
      resume()
      start(buffer, volume, false)
    })
    .catch((error) => {
      console.warn('[sfx] could not play', src, error)
    })
}

// Starts a looping sound and returns a stop function
export const playLoop = (src: string, volume = 1) => {
  let source: AudioBufferSourceNode | null = null
  let stopped = false

  load(src)
    .then((buffer) => {
      if (stopped) return
      resume()
      source = start(buffer, volume, true)
    })
    .catch((error) => {
      console.warn('[sfx] could not play loop', src, error)
    })

  return () => {
    stopped = true
    source?.stop()
  }
}
