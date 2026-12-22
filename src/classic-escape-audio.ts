const cues = {
  enter: [262, 330, 392], pickup: [440, 587, 698], tool: [330, 494],
  hit: [196, 147, 98], clear: [392, 494, 587, 784],
} as const
const ambience = [98, 0, 147, 0, 110, 0, 131, 0]

export function createEscapeAudio() {
  let context: AudioContext | undefined
  let master: GainNode | undefined
  let muted = false
  let ambientBeat = -1

  function activate() {
    try {
      if (!context) {
        context = new AudioContext()
        master = context.createGain()
        master.gain.value = muted ? 0 : 1
        master.connect(context.destination)
      }
      void context.resume().catch(() => {})
    } catch {
      // Audio is optional when the browser lacks an available output context.
    }
  }

  function tone(frequency: number, delay: number, length: number, volume: number) {
    if (!context || !master || context.state !== 'running' || muted) return
    const start = context.currentTime + delay
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.type = 'triangle'
    oscillator.frequency.value = frequency
    gain.gain.setValueAtTime(0.001, start)
    gain.gain.linearRampToValueAtTime(volume, start + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.001, start + length)
    oscillator.connect(gain).connect(master)
    oscillator.start(start)
    oscillator.stop(start + length)
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect() }
  }

  return {
    activate,
    mute(value: boolean) {
      muted = value
      if (master) master.gain.value = value ? 0 : 1
    },
    cue(kind: keyof typeof cues) {
      cues[kind].forEach((frequency, index) => tone(frequency, index * 0.08, 0.19, 0.043))
    },
    ambient(elapsed: number) {
      const beat = Math.floor(elapsed / 680)
      if (beat === ambientBeat) return
      ambientBeat = beat
      const frequency = ambience[beat % ambience.length]!
      if (frequency) tone(frequency, 0, 0.5, 0.018)
    },
    close() {
      if (context) void context.close().catch(() => {})
    },
  }
}
