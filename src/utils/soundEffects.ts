import {
  AUDIO_SLOTS,
  BGM_PLAYLIST_ORDER,
  deleteCustomAudioTrack,
  loadAllCustomAudioTracks,
  saveCustomAudioTrack,
  type AudioSlotId,
  type BgmTrackId,
} from './audioStore'

export type { BgmTrackId }

export interface AudioEngineSnapshot {
  muted: boolean
  bgmPlaying: boolean
  currentBgm: BgmTrackId
  bgmVolume: number
  sfxVolume: number
  customTracks: Partial<Record<AudioSlotId, string>> // slotId -> fileName
}

const PREFS_KEY = 'oscar_familia_audio_prefs_v1'

class GalaSoundEngine {
  private ctx: AudioContext | null = null
  private muted = false
  private bgmVolume = 0.36
  private sfxVolume = 0.85
  private currentBgm: BgmTrackId = 'bgm_gala'
  private bgmPlaying = false
  private bgmAudio: HTMLAudioElement | null = null
  private bgmDuckFactor = 1
  private duckRestoreTimer: number | null = null
  private activeSfxAudio: HTMLAudioElement | null = null
  private activeSfxFadeTimer: number | null = null
  private drumrollStop: (() => void) | null = null

  private customObjectUrls: Partial<Record<AudioSlotId, string>> = {}
  private customTrackNames: Partial<Record<AudioSlotId, string>> = {}
  private listeners = new Set<(snap: AudioEngineSnapshot) => void>()
  private initialized = false

  constructor() {
    this.restorePrefs()
  }

  private restorePrefs() {
    if (typeof window === 'undefined') return
    try {
      const raw = localStorage.getItem(PREFS_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw) as Partial<{
        bgmVolume: number
        sfxVolume: number
        currentBgm: BgmTrackId
      }>
      if (typeof parsed.bgmVolume === 'number') this.bgmVolume = parsed.bgmVolume
      if (typeof parsed.sfxVolume === 'number') this.sfxVolume = parsed.sfxVolume
      if (parsed.currentBgm && BGM_PLAYLIST_ORDER.includes(parsed.currentBgm)) {
        this.currentBgm = parsed.currentBgm
      }
    } catch {
      // ignore
    }
  }

  private persistPrefs() {
    if (typeof window === 'undefined') return
    try {
      localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({
          bgmVolume: this.bgmVolume,
          sfxVolume: this.sfxVolume,
          currentBgm: this.currentBgm,
        })
      )
    } catch {
      // ignore
    }
  }

  async init() {
    if (this.initialized) return
    this.initialized = true
    const stored = await loadAllCustomAudioTracks()
    for (const [slotId, record] of Object.entries(stored)) {
      if (!record) continue
      const key = slotId as AudioSlotId
      this.customObjectUrls[key] = URL.createObjectURL(record.blob)
      this.customTrackNames[key] = record.fileName
    }
    this.emit()
  }

  getSnapshot(): AudioEngineSnapshot {
    return {
      muted: this.muted,
      bgmPlaying: this.bgmPlaying,
      currentBgm: this.currentBgm,
      bgmVolume: this.bgmVolume,
      sfxVolume: this.sfxVolume,
      customTracks: { ...this.customTrackNames },
    }
  }

  subscribe(listener: (snap: AudioEngineSnapshot) => void): () => void {
    this.listeners.add(listener)
    listener(this.getSnapshot())
    void this.init()
    return () => {
      this.listeners.delete(listener)
    }
  }

  private emit() {
    const snap = this.getSnapshot()
    for (const fn of this.listeners) {
      fn(snap)
    }
  }

  private resolveSlotUrl(slotId: AudioSlotId): string | null {
    if (this.customObjectUrls[slotId]) {
      return this.customObjectUrls[slotId]!
    }
    const meta = AUDIO_SLOTS.find((s) => s.id === slotId)
    return meta?.defaultFile ?? null
  }

  async setCustomTrack(slotId: AudioSlotId, file: File) {
    const saved = await saveCustomAudioTrack(slotId, file)
    if (this.customObjectUrls[slotId]) {
      URL.revokeObjectURL(this.customObjectUrls[slotId]!)
    }
    this.customObjectUrls[slotId] = URL.createObjectURL(saved.blob)
    this.customTrackNames[slotId] = saved.fileName

    // If replacing the currently playing BGM track, hot-swap smoothly
    if (this.bgmPlaying && this.currentBgm === slotId) {
      await this.playBgm(this.currentBgm)
    }
    this.emit()
  }

  async clearCustomTrack(slotId: AudioSlotId) {
    await deleteCustomAudioTrack(slotId)
    if (this.customObjectUrls[slotId]) {
      URL.revokeObjectURL(this.customObjectUrls[slotId]!)
      delete this.customObjectUrls[slotId]
    }
    delete this.customTrackNames[slotId]

    if (this.bgmPlaying && this.currentBgm === slotId) {
      await this.playBgm(this.currentBgm)
    }
    this.emit()
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!AudioCtx) return null
      this.ctx = new AudioCtx()
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume()
    }
    return this.ctx
  }

  private applyEffectiveBgmVolume() {
    if (!this.bgmAudio) return
    const target = this.muted ? 0 : Math.max(0, Math.min(1, this.bgmVolume * this.bgmDuckFactor))
    this.bgmAudio.volume = target
  }

  /** Smoothly lowers BGM volume while a sound effect / fanfare plays */
  private duckBgm(durationMs: number) {
    if (!this.bgmAudio || !this.bgmPlaying) return
    if (this.duckRestoreTimer) {
      window.clearTimeout(this.duckRestoreTimer)
    }
    this.bgmDuckFactor = 0.2
    this.applyEffectiveBgmVolume()

    this.duckRestoreTimer = window.setTimeout(() => {
      this.fadeDuckBack()
    }, durationMs)
  }

  private fadeDuckBack() {
    const start = this.bgmDuckFactor
    const steps = 16
    let i = 0
    const timer = window.setInterval(() => {
      i++
      this.bgmDuckFactor = start + ((1 - start) * i) / steps
      this.applyEffectiveBgmVolume()
      if (i >= steps) {
        this.bgmDuckFactor = 1
        this.applyEffectiveBgmVolume()
        window.clearInterval(timer)
      }
    }, 55)
  }

  setMuted(muted: boolean) {
    this.muted = muted
    if (muted) {
      this.stopDrumroll()
      this.stopActiveSfx()
    }
    this.applyEffectiveBgmVolume()
    this.emit()
  }

  isMuted() {
    return this.muted
  }

  setBgmVolume(vol: number) {
    this.bgmVolume = Math.max(0, Math.min(1, vol))
    this.applyEffectiveBgmVolume()
    this.persistPrefs()
    this.emit()
  }

  setSfxVolume(vol: number) {
    this.sfxVolume = Math.max(0, Math.min(1, vol))
    if (this.activeSfxAudio && !this.muted) {
      this.activeSfxAudio.volume = this.sfxVolume
    }
    this.persistPrefs()
    this.emit()
  }

  async playBgm(trackId?: BgmTrackId) {
    await this.init()
    const targetTrack = trackId ?? this.currentBgm
    this.currentBgm = targetTrack
    this.persistPrefs()

    const url = this.resolveSlotUrl(targetTrack)
    if (!url) {
      this.emit()
      return
    }

    // Smooth cross-fade out of previous song
    if (this.bgmAudio) {
      const oldAudio = this.bgmAudio
      const startVol = oldAudio.volume
      let outStep = 0
      const outTimer = window.setInterval(() => {
        outStep++
        oldAudio.volume = Math.max(0, startVol * (1 - outStep / 8))
        if (outStep >= 8) {
          window.clearInterval(outTimer)
          oldAudio.pause()
        }
      }, 45)
      this.bgmAudio = null
    }

    const audio = new Audio(url)
    audio.loop = true
    audio.volume = 0
    this.bgmAudio = audio

    try {
      await audio.play()
      this.bgmPlaying = true
      this.bgmDuckFactor = 1
      this.emit()

      // Gentle 0.85s fade-in
      const steps = 16
      let step = 0
      const fade = window.setInterval(() => {
        if (this.bgmAudio !== audio) {
          window.clearInterval(fade)
          return
        }
        step++
        const targetVol = this.muted ? 0 : this.bgmVolume * this.bgmDuckFactor
        audio.volume = Math.min(1, (targetVol * step) / steps)
        if (step >= steps) {
          window.clearInterval(fade)
          this.applyEffectiveBgmVolume()
        }
      }, 50)
    } catch {
      this.bgmPlaying = false
      this.emit()
    }
  }

  async nextBgmTrack() {
    const idx = BGM_PLAYLIST_ORDER.indexOf(this.currentBgm)
    const nextTrack = BGM_PLAYLIST_ORDER[(idx + 1) % BGM_PLAYLIST_ORDER.length]
    await this.playBgm(nextTrack)
  }

  stopBgm() {
    const audio = this.bgmAudio
    this.bgmPlaying = false
    this.emit()
    if (!audio) return

    // Smooth 0.5s fade-out
    const startVol = audio.volume
    const steps = 10
    let step = 0
    const fade = window.setInterval(() => {
      step++
      audio.volume = Math.max(0, startVol * (1 - step / steps))
      if (step >= steps) {
        window.clearInterval(fade)
        audio.pause()
        if (this.bgmAudio === audio) {
          this.bgmAudio = null
        }
      }
    }, 45)
  }

  async toggleBgm(trackId?: BgmTrackId) {
    if (trackId && trackId !== this.currentBgm) {
      await this.playBgm(trackId)
      return
    }
    if (this.bgmPlaying) {
      this.stopBgm()
    } else {
      await this.playBgm(trackId ?? this.currentBgm)
    }
  }

  stopActiveSfx() {
    if (this.activeSfxFadeTimer) {
      window.clearTimeout(this.activeSfxFadeTimer)
      this.activeSfxFadeTimer = null
    }
    if (this.activeSfxAudio) {
      this.activeSfxAudio.pause()
      this.activeSfxAudio.currentTime = 0
      this.activeSfxAudio = null
    }
  }

  /**
   * Plays a real audio file (custom upload or preloaded MP3) if available;
   * returns false if unavailable or playback failed so caller can fall back to synth.
   */
  private async playRealAudioSlot(
    slotId: AudioSlotId,
    options?: { maxDurationMs?: number; startAtSec?: number }
  ): Promise<boolean> {
    if (this.muted) return true
    await this.init()

    const url = this.resolveSlotUrl(slotId)
    if (!url) return false

    this.stopActiveSfx()
    const audio = new Audio(url)
    audio.volume = this.sfxVolume
    if (options?.startAtSec) {
      audio.currentTime = options.startAtSec
    }
    this.activeSfxAudio = audio

    try {
      await audio.play()
      const duckTime = options?.maxDurationMs ?? 4500
      this.duckBgm(duckTime)

      if (options?.maxDurationMs) {
        const fadeOutStart = Math.max(400, options.maxDurationMs - 1100)
        this.activeSfxFadeTimer = window.setTimeout(() => {
          const initial = audio.volume
          const steps = 14
          let i = 0
          const fader = window.setInterval(() => {
            if (this.activeSfxAudio !== audio) {
              window.clearInterval(fader)
              return
            }
            i++
            audio.volume = Math.max(0, initial * (1 - i / steps))
            if (i >= steps) {
              window.clearInterval(fader)
              audio.pause()
              if (this.activeSfxAudio === audio) {
                this.activeSfxAudio = null
              }
            }
          }, 75)
        }, fadeOutStart)
      }

      return true
    } catch {
      if (this.activeSfxAudio === audio) {
        this.activeSfxAudio = null
      }
      return false
    }
  }

  /** Test-plays any audio slot from the Organizer DJ panel */
  async previewSlot(slotId: AudioSlotId) {
    if (BGM_PLAYLIST_ORDER.includes(slotId as BgmTrackId)) {
      await this.toggleBgm(slotId as BgmTrackId)
      return
    }
    if (slotId === 'sfx_drumroll') {
      this.startDrumroll(2600)
      return
    }
    if (slotId === 'sfx_fanfare') {
      this.playOscarFanfare()
      return
    }
    if (slotId === 'sfx_applause') {
      this.playApplause()
      return
    }
    if (slotId === 'sfx_wrapup') {
      this.playWrapUpChime()
      return
    }
    if (slotId === 'sfx_badumtss') {
      this.playBaDumTss()
      return
    }
    if (slotId === 'sfx_suspense') {
      this.playDramaticChord()
    }
  }

  playVoteChime() {
    const ctx = this.ensureContext()
    if (!ctx) return
    const now = ctx.currentTime
    const notes = [587.33, 880]

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(freq, now + idx * 0.065)
      gain.gain.setValueAtTime(0.001, now + idx * 0.065)
      gain.gain.exponentialRampToValueAtTime(0.09 * this.sfxVolume, now + idx * 0.065 + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.065 + 0.28)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + idx * 0.065)
      osc.stop(now + idx * 0.065 + 0.3)
    })
  }

  playBallotSealed() {
    const ctx = this.ensureContext()
    if (!ctx) return
    const now = ctx.currentTime
    const chord = [523.25, 659.25, 783.99, 1046.5]
    chord.forEach((freq, i) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      const start = now + i * 0.075
      osc.frequency.setValueAtTime(freq, start)
      gain.gain.setValueAtTime(0.001, start)
      gain.gain.exponentialRampToValueAtTime(0.1 * this.sfxVolume, start + 0.03)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.65)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(start)
      osc.stop(start + 0.7)
    })
  }

  startDrumroll(durationMs = 2650) {
    this.stopDrumroll()
    if (this.muted) return
    this.duckBgm(durationMs + 400)

    void this.playRealAudioSlot('sfx_drumroll', { maxDurationMs: durationMs + 250 }).then(
      (playedReal) => {
        if (playedReal) return
        this.playSynthDrumroll(durationMs)
      }
    )
  }

  private playSynthDrumroll(durationMs: number) {
    const ctx = this.ensureContext()
    if (!ctx) return

    let stopped = false
    let step = 0
    const totalSteps = Math.floor(durationMs / 62)

    const hit = () => {
      if (stopped || !this.ctx || this.muted) return
      const now = this.ctx.currentTime
      const progress = Math.min(1, step / Math.max(1, totalSteps))

      const bufferSize = Math.floor(this.ctx.sampleRate * 0.055)
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate)
      const data = buffer.getChannelData(0)
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35))
      }

      const noise = this.ctx.createBufferSource()
      noise.buffer = buffer

      const filter = this.ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.setValueAtTime(1100 + progress * 700, now)
      filter.Q.setValueAtTime(1.4, now)

      const gain = this.ctx.createGain()
      const vol = (0.055 + progress * 0.145) * this.sfxVolume
      gain.gain.setValueAtTime(Math.max(0.001, vol), now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055)

      noise.connect(filter)
      filter.connect(gain)
      gain.connect(this.ctx.destination)
      noise.start(now)

      const osc = this.ctx.createOscillator()
      const oscGain = this.ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(125 + progress * 20, now)
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.06)
      oscGain.gain.setValueAtTime(Math.max(0.001, (0.04 + progress * 0.06) * this.sfxVolume), now)
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065)
      osc.connect(oscGain)
      oscGain.connect(this.ctx.destination)
      osc.start(now)
      osc.stop(now + 0.07)

      step++
    }

    const interval = window.setInterval(hit, 58)
    const timeout = window.setTimeout(() => {
      this.stopDrumroll()
    }, durationMs + 150)

    this.drumrollStop = () => {
      stopped = true
      window.clearInterval(interval)
      window.clearTimeout(timeout)
      this.drumrollStop = null
    }
  }

  stopDrumroll() {
    if (this.drumrollStop) {
      this.drumrollStop()
    }
  }

  playOscarFanfare() {
    this.stopDrumroll()
    if (this.muted) return

    // Plays the REAL U.S. Air Force Band brass fanfare (or custom uploaded winner song!)
    void this.playRealAudioSlot('sfx_fanfare', { maxDurationMs: 8500 }).then((playedReal) => {
      if (playedReal) return
      this.playSynthFanfare()
    })
  }

  private playSynthFanfare() {
    const ctx = this.ensureContext()
    if (!ctx) return
    const now = ctx.currentTime
    this.duckBgm(2400)

    const melody: Array<{ freq: number; start: number; dur: number; vol: number }> = [
      { freq: 523.25, start: 0.0, dur: 0.16, vol: 0.13 },
      { freq: 392.0, start: 0.15, dur: 0.14, vol: 0.11 },
      { freq: 523.25, start: 0.28, dur: 0.16, vol: 0.13 },
      { freq: 659.25, start: 0.44, dur: 0.22, vol: 0.14 },
      { freq: 783.99, start: 0.66, dur: 1.05, vol: 0.16 },
      { freq: 523.25, start: 0.66, dur: 1.05, vol: 0.1 },
      { freq: 659.25, start: 0.66, dur: 1.05, vol: 0.09 },
      { freq: 1046.5, start: 0.72, dur: 1.0, vol: 0.08 },
    ]

    melody.forEach((n) => {
      const osc = ctx.createOscillator()
      const filter = ctx.createBiquadFilter()
      const gain = ctx.createGain()

      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(n.freq, now + n.start)

      filter.type = 'lowpass'
      filter.frequency.setValueAtTime(2200, now + n.start)
      filter.frequency.exponentialRampToValueAtTime(1400, now + n.start + n.dur)

      const scaled = Math.max(0.001, n.vol * this.sfxVolume)
      gain.gain.setValueAtTime(0.001, now + n.start)
      gain.gain.exponentialRampToValueAtTime(scaled, now + n.start + 0.04)
      gain.gain.setValueAtTime(scaled * 0.85, now + n.start + n.dur * 0.65)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur)

      osc.connect(filter)
      filter.connect(gain)
      gain.connect(ctx.destination)

      osc.start(now + n.start)
      osc.stop(now + n.start + n.dur + 0.05)
    })
  }

  playWrapUpChime() {
    if (this.muted) return
    // Plays REAL orchestral "The Curtain Rises" when speech timer reaches final 5s!
    void this.playRealAudioSlot('sfx_wrapup', { maxDurationMs: 7500 }).then((playedReal) => {
      if (playedReal) return
      const ctx = this.ensureContext()
      if (!ctx) return
      const now = ctx.currentTime
      const notes = [392, 493.88, 587.33, 659.25, 587.33]
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'triangle'
        const t = now + i * 0.16
        osc.frequency.setValueAtTime(freq, t)
        gain.gain.setValueAtTime(0.001, t)
        gain.gain.exponentialRampToValueAtTime(0.11 * this.sfxVolume, t + 0.02)
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(t)
        osc.stop(t + 0.26)
      })
    })
  }

  playApplause() {
    if (this.muted) return
    void this.playRealAudioSlot('sfx_applause', { maxDurationMs: 4200 }).then((playedReal) => {
      if (playedReal) return
      const ctx = this.ensureContext()
      if (!ctx) return
      this.duckBgm(2400)
      const now = ctx.currentTime
      const totalDur = 2.3

      for (let i = 0; i < 42; i++) {
        const offset = (i / 42) * 1.9 + Math.random() * 0.18
        const clapDur = 0.045 + Math.random() * 0.03
        const bufferSize = Math.floor(ctx.sampleRate * clapDur)
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
        const data = buffer.getChannelData(0)
        for (let j = 0; j < bufferSize; j++) {
          data[j] = (Math.random() * 2 - 1) * Math.exp(-j / (bufferSize * 0.28))
        }

        const src = ctx.createBufferSource()
        src.buffer = buffer

        const filter = ctx.createBiquadFilter()
        filter.type = 'bandpass'
        filter.frequency.setValueAtTime(1100 + Math.random() * 1600, now + offset)
        filter.Q.setValueAtTime(1.2, now + offset)

        const envProgress = Math.sin(Math.min(1, offset / totalDur) * Math.PI)
        const gain = ctx.createGain()
        gain.gain.setValueAtTime(
          Math.max(0.001, 0.06 * (0.4 + envProgress) * this.sfxVolume),
          now + offset
        )
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + clapDur)

        src.connect(filter)
        filter.connect(gain)
        gain.connect(ctx.destination)
        src.start(now + offset)
      }
    })
  }

  playBaDumTss() {
    if (this.muted) return
    void this.playRealAudioSlot('sfx_badumtss', { maxDurationMs: 2500 }).then((playedReal) => {
      if (playedReal) return
      const ctx = this.ensureContext()
      if (!ctx) return
      this.duckBgm(1200)
      const now = ctx.currentTime

      const tom1 = ctx.createOscillator()
      const g1 = ctx.createGain()
      tom1.type = 'triangle'
      tom1.frequency.setValueAtTime(190, now)
      tom1.frequency.exponentialRampToValueAtTime(95, now + 0.14)
      g1.gain.setValueAtTime(0.22 * this.sfxVolume, now)
      g1.gain.exponentialRampToValueAtTime(0.001, now + 0.15)
      tom1.connect(g1)
      g1.connect(ctx.destination)
      tom1.start(now)
      tom1.stop(now + 0.16)

      const tom2 = ctx.createOscillator()
      const g2 = ctx.createGain()
      tom2.type = 'triangle'
      tom2.frequency.setValueAtTime(140, now + 0.17)
      tom2.frequency.exponentialRampToValueAtTime(68, now + 0.34)
      g2.gain.setValueAtTime(0.24 * this.sfxVolume, now + 0.17)
      g2.gain.exponentialRampToValueAtTime(0.001, now + 0.36)
      tom2.connect(g2)
      g2.connect(ctx.destination)
      tom2.start(now + 0.17)
      tom2.stop(now + 0.37)

      const cymDur = 0.65
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * cymDur), ctx.sampleRate)
      const data = buf.getChannelData(0)
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (data.length * 0.25))
      }
      const noise = ctx.createBufferSource()
      noise.buffer = buf
      const hp = ctx.createBiquadFilter()
      hp.type = 'highpass'
      hp.frequency.setValueAtTime(4800, now + 0.36)
      const ng = ctx.createGain()
      ng.gain.setValueAtTime(0.16 * this.sfxVolume, now + 0.36)
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.36 + cymDur)
      noise.connect(hp)
      hp.connect(ng)
      ng.connect(ctx.destination)
      noise.start(now + 0.36)
    })
  }

  playDramaticChord() {
    if (this.muted) return
    void this.playRealAudioSlot('sfx_suspense', { maxDurationMs: 3200 }).then((playedReal) => {
      if (playedReal) return
      const ctx = this.ensureContext()
      if (!ctx) return
      this.duckBgm(1600)
      const now = ctx.currentTime
      const freqs = [110, 164.81, 233.08, 329.63]
      freqs.forEach((f) => {
        const osc = ctx.createOscillator()
        const filter = ctx.createBiquadFilter()
        const gain = ctx.createGain()
        osc.type = 'sawtooth'
        osc.frequency.setValueAtTime(f, now)
        filter.type = 'lowpass'
        filter.frequency.setValueAtTime(950, now)
        filter.frequency.exponentialRampToValueAtTime(280, now + 1.4)
        gain.gain.setValueAtTime(0.001, now)
        gain.gain.exponentialRampToValueAtTime(0.09 * this.sfxVolume, now + 0.06)
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.45)
        osc.connect(filter)
        filter.connect(gain)
        gain.connect(ctx.destination)
        osc.start(now)
        osc.stop(now + 1.5)
      })
    })
  }
}

export const soundEngine = new GalaSoundEngine()
