import { classicClip, classicClipChoices, hatchCompleteTrace, type ClassicAction, type ClassicAppearance, type ClassicPose } from './classic-looks'
export type { ClassicAppearance, ClassicPose } from './classic-looks'
export type PetAction = ClassicAction | readonly { clip: ClassicAction | ClassicPose; holdMs?: number }[]

interface RufflePlayer extends HTMLElement {
  load(options: object): Promise<void>
  play(): void
  pause(): void
  volume: number
  traceObserver: (message: string) => void
}

type RuffleSource = { createPlayer(): RufflePlayer; preparePetWasm?(): Promise<unknown> }
type RuffleWindow = Window & { RufflePlayer?: { newest(): RuffleSource } }

const assetRoot = import.meta.env.BASE_URL + '__classic-pet/'
let runtimeLoad: Promise<void> | undefined

async function withTimeout<T>(work: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: number | undefined
  try {
    return await Promise.race([
      work,
      new Promise<never>((_, reject) => {
        timer = window.setTimeout(() => reject(new Error('Ruffle 加载超时')), timeoutMs)
      }),
    ])
  } finally {
    window.clearTimeout(timer)
  }
}

function afterPaint(): Promise<void> {
  if (document.hidden) return Promise.resolve()
  return new Promise(resolve => {
    let frame: number
    const finish = () => {
      window.cancelAnimationFrame(frame)
      window.clearTimeout(timeout)
      resolve()
    }
    // Keep the queue moving if the tab becomes hidden before the next paint.
    const timeout = window.setTimeout(finish, 200)
    frame = window.requestAnimationFrame(() => {
      frame = window.requestAnimationFrame(finish)
    })
  })
}

function waitForDrawnFrame(player: RufflePlayer, signal: AbortSignal): Promise<void> {
  const canvas = player.shadowRoot?.querySelector('canvas')
  if (!canvas) return afterPaint()
  const sample = document.createElement('canvas')
  sample.width = sample.height = 16
  const context = sample.getContext('2d', { willReadFrequently: true })
  if (!context) return afterPaint()

  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      resolve()
      return
    }
    let frame: number
    let lastCheck = performance.now()
    let visibleTime = 0
    const stop = () => {
      window.cancelAnimationFrame(frame)
      signal.removeEventListener('abort', stop)
      resolve()
    }
    const check = (now: number) => {
      // Ruffle's loadeddata can precede the first nontransparent canvas frame.
      if (canvas.width && canvas.height) {
        context.clearRect(0, 0, 16, 16)
        context.drawImage(canvas, 0, 0, 16, 16)
        const pixels = context.getImageData(0, 0, 16, 16).data
        if (pixels.some((pixel, index) => index % 4 === 3 && pixel > 20)) {
          stop()
          return
        }
      }
      // A background tab can suspend requestAnimationFrame for minutes.
      visibleTime += Math.min(50, now - lastCheck)
      lastCheck = now
      if (visibleTime > 3000) {
        signal.removeEventListener('abort', stop)
        reject(new Error('原版动画未绘制首帧'))
        return
      }
      frame = window.requestAnimationFrame(check)
    }
    signal.addEventListener('abort', stop, { once: true })
    frame = window.requestAnimationFrame(check)
  })
}

async function loadScript() {
  if ((window as RuffleWindow).RufflePlayer?.newest) return
  const script = document.createElement('script')
  script.src = assetRoot + 'ruffle.js?v=2'
  const loaded = new Promise<void>((resolve, reject) => {
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('无法加载 Ruffle'))
  })
  document.head.append(script)
  try { await withTimeout(loaded, 15_000) } finally { script.remove() }
}

async function retryOnce<T>(run: () => Promise<T>, signal?: AbortSignal): Promise<T> {
  try { return await run() } catch (error) {
    if (signal?.aborted) throw error
    await new Promise<void>(resolve => {
      const timer = window.setTimeout(finish, 750)
      function finish() {
        window.clearTimeout(timer)
        signal?.removeEventListener('abort', finish)
        resolve()
      }
      signal?.addEventListener('abort', finish, { once: true })
    })
    signal?.throwIfAborted()
    return run()
  }
}

export function preloadPetRuntime(): Promise<void> {
  // Detaching an egg must not cancel the shared download needed for hatching.
  if (!runtimeLoad) {
    runtimeLoad = retryOnce(async () => {
      await loadScript()
      const source = (window as RuffleWindow).RufflePlayer?.newest()
      if (!source) throw new Error('Ruffle 播放器未就绪')
      // The network request aborts at 45 s. Allow time for compilation too.
      if (source.preparePetWasm) await withTimeout(source.preparePetWasm(), 55_000)
    }).finally(() => { runtimeLoad = undefined })
  }
  return runtimeLoad
}

export class ClassicPet {
  private player?: RufflePlayer
  private loadingMovie?: Promise<unknown>
  private stopAction?: () => void
  private actionFetch?: AbortController
  private actionVersion = 0
  private readonly lifetime = new AbortController()
  private disposed = false
  private queue = Promise.resolve()
  private pose: ClassicPose = 'stand'
  private loaded?: string
  private appearance: ClassicAppearance = 'violet-adult'
  private readonly lastVariant = new Map<string, string>()
  private muted = false
  private playing = true

  constructor(
    private readonly host: HTMLElement,
    private readonly allowsMotion = () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  ) {}

  start(pose: ClassicPose, appearance: ClassicAppearance, onHatchStart?: () => void): Promise<void> {
    this.pose = pose
    this.appearance = appearance
    return this.enqueue(async () => {
      await this.attachPlayer()
      if (this.disposed) return
      if (!onHatchStart) return this.load(this.pose)
      await this.load('first')
      if (this.disposed) return
      const player = this.player!
      const listener = new AbortController()
      const completion = new Promise<void>((resolve, reject) => {
        let remaining = 16_000
        let started: number | undefined
        let timer: number | undefined
        const checkVisibility = () => {
          window.clearTimeout(timer)
          if (started !== undefined) remaining -= performance.now() - started
          started = undefined
          if (!document.hidden) {
            started = performance.now()
            timer = window.setTimeout(() => reject(new Error('破壳动画未播放完成')), remaining)
          }
        }
        player.traceObserver = message => { if (message === hatchCompleteTrace) resolve() }
        this.lifetime.signal.addEventListener('abort', () => resolve(), { once: true, signal: listener.signal })
        document.addEventListener('visibilitychange', checkVisibility, { signal: listener.signal })
        listener.signal.addEventListener('abort', () => window.clearTimeout(timer), { once: true })
        checkVisibility()
      })
      try {
        onHatchStart()
        await completion
      } finally {
        listener.abort()
        if (!this.disposed) player.traceObserver = () => undefined
      }
    })
  }

  startMovie(filename: string): Promise<void> {
    return this.enqueue(async () => {
      await this.attachPlayer()
      if (!this.disposed) await this.load('stand', false, filename)
    })
  }

  private async attachPlayer() {
    await preloadPetRuntime()
    if (this.disposed) return
    const source = (window as RuffleWindow).RufflePlayer?.newest()
    if (!source) throw new Error('Ruffle 播放器未就绪')
    const player = source.createPlayer()
    player.style.cssText = 'display:block;width:100%;height:100%'
    this.player = player
    this.host.append(player)
    document.addEventListener('visibilitychange', () => this.syncPlayback(), { signal: this.lifetime.signal })
  }

  setPlaying(playing: boolean) {
    this.playing = playing
    this.syncPlayback()
  }

  private syncPlayback() {
    if (!this.player || this.disposed || !this.loaded) return
    this.player.volume = this.muted || document.hidden ? 0 : 1
    if (this.playing && !document.hidden) this.player.play()
    else this.player.pause()
  }

  setPose(pose: ClassicPose, appearance: ClassicAppearance, showImmediately = true): Promise<void> {
    const ageChanged = appearance !== this.appearance
    this.pose = pose
    this.appearance = appearance
    if (ageChanged) this.supersedeAction()
    return showImmediately ? this.enqueue(() => this.load(this.pose)) : Promise.resolve()
  }

  setMuted(muted: boolean) {
    this.muted = muted
    if (this.player) this.player.volume = muted || document.hidden ? 0 : 1
  }

  play(action: PetAction, replace = false, onStart?: () => void): Promise<void> {
    if (replace) this.supersedeAction()
    const version = this.actionVersion
    return this.enqueue(() => this.playClips(action, version, onStart))
  }

  private async playClips(action: PetAction, version: number, onStart?: () => void) {
    const steps = typeof action === 'string' ? [{ clip: action, holdMs: undefined }] : action
    for (const [index, { clip, holdMs }] of steps.entries()) {
      if (this.disposed || version !== this.actionVersion || !this.canAnimate()) break
      const choices = classicClipChoices(this.appearance, clip, this.pose)
      const previous = this.lastVariant.get(choices[0]!.filename)
      const available = choices.length === 1 ? choices : choices.filter(choice => choice.filename !== previous)
      const next = available[Math.floor(Math.random() * available.length)]!
      try {
        await this.load(clip, true, next.filename)
      } catch (error) {
        if (this.disposed || version !== this.actionVersion) return
        throw error
      }
      if (!this.disposed && version === this.actionVersion && this.canAnimate()) {
        if (choices.length > 1) this.lastVariant.set(choices[0]!.filename, next.filename)
        if (index === 0) onStart?.()
        await new Promise<void>((resolve) => {
          const timer = window.setTimeout(resolve, holdMs ?? next.duration)
          this.stopAction = () => {
            window.clearTimeout(timer)
            resolve()
          }
        })
        this.stopAction = undefined
      }
    }
    if (!this.disposed && version === this.actionVersion) await this.load(this.pose)
  }

  finishAnimation() {
    this.stopAction?.()
  }

  private supersedeAction() {
    this.actionVersion++
    this.actionFetch?.abort()
    this.finishAnimation()
  }

  destroy(): Promise<void> | undefined {
    if (this.disposed) return
    this.disposed = true
    this.lifetime.abort()
    this.actionFetch?.abort()
    this.finishAnimation()
    delete this.host.dataset.ready
    delete this.host.dataset.asset
    delete this.host.dataset.clip
    const player = this.player
    if (!player) return
    // Ruffle's disconnectedCallback destroys the instance even if load() still
    // needs it. Retire a loading player silently, without waiting for the clip.
    if (this.loadingMovie) {
      player.style.display = 'none'
      player.volume = 0
      const remove = () => player.remove()
      return this.loadingMovie.then(remove, remove)
    }
    player.remove()
  }

  private enqueue(task: () => Promise<void>): Promise<void> {
    const result = this.queue.then(() => this.disposed ? undefined : task())
    this.queue = result.catch(() => undefined)
    return result
  }

  private canAnimate() {
    return !document.hidden && this.allowsMotion()
  }

  private async load(clip: ClassicPose | ClassicAction, restart = false,
    filename = classicClip(this.appearance, clip, this.pose).filename): Promise<void> {
    if (!restart && this.loaded === filename) {
      this.host.dataset.clip = clip
      return
    }
    const player = this.player
    if (!player) throw new Error('Ruffle 播放器未就绪')
    // Keep the previous pose visible while the next clip is still in transit.
    const request = new AbortController()
    if (restart) this.actionFetch = request
    const signal = AbortSignal.any([request.signal, this.lifetime.signal])
    let data: Uint8Array
    try {
      data = await retryOnce(async () => {
        const response = await fetch(assetRoot + filename, {
          signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
        })
        if (!response.ok) throw new Error('无法加载原版动画')
        return new Uint8Array(await response.arrayBuffer())
      }, signal)
    } finally {
      if (this.actionFetch === request) this.actionFetch = undefined
    }
    if (signal.aborted) return
    const listener = new AbortController()
    const loadedData = new Promise<void>(resolve => {
      player.addEventListener('loadeddata', () => resolve(), { once: true, signal: listener.signal })
      this.lifetime.signal.addEventListener('abort', () => resolve(), { once: true, signal: listener.signal })
    })
    try {
      delete this.host.dataset.ready
      this.loaded = undefined
      player.pause()
      this.loadingMovie = withTimeout(Promise.all([loadedData, player.load({
        data,
        autoplay: 'off',
        wmode: 'transparent',
        splashScreen: false,
        allowScriptAccess: false,
        allowNetworking: 'none',
        openUrlMode: 'deny',
        unmuteOverlay: 'hidden',
        warnOnUnsupportedContent: false,
        preferredRenderer: 'canvas',
      })]), 15_000)
      await this.loadingMovie
    } finally {
      this.loadingMovie = undefined
      listener.abort()
    }
    if (this.disposed) return
    // Ruffle creates a fresh audio instance for each movie.
    this.loaded = filename
    this.syncPlayback()
    await waitForDrawnFrame(player, this.lifetime.signal)
    if (!this.disposed) {
      this.host.dataset.clip = clip
      this.host.dataset.asset = filename
      this.host.dataset.ready = 'true'
    }
  }
}


