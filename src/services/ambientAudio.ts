/**
 * Sokin fon musiqasi va tabiat nafasini yaratuvchi Web Audio API dvigateli.
 * Tashqi MP3 fayl talab qilmaydi — CSP va oflayn ishlash uchun 100% xavfsiz.
 */

class AmbientAudioEngine {
  private ctx: AudioContext | null = null
  private masterGain: GainNode | null = null
  private nodes: AudioNode[] = []
  private oscillators: OscillatorNode[] = []
  private bufferSources: AudioBufferSourceNode[] = []
  private isPlaying = false
  private volume = 0.28

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return null
    if (!this.ctx) {
      this.ctx = new AudioCtx()
    }
    return this.ctx
  }

  private buildSoundscape(ctx: AudioContext): void {
    const master = ctx.createGain()
    master.gain.setValueAtTime(0.0001, ctx.currentTime)
    master.connect(ctx.destination)
    this.masterGain = master
    this.nodes.push(master)

    // 1. Yumshoq shabada (filtered warm pink-ish noise)
    const sampleRate = ctx.sampleRate
    const noiseLength = sampleRate * 4
    const noiseBuffer = ctx.createBuffer(1, noiseLength, sampleRate)
    const output = noiseBuffer.getChannelData(0)
    let b0 = 0
    let b1 = 0
    let b2 = 0
    for (let i = 0; i < noiseLength; i++) {
      const white = Math.random() * 2 - 1
      b0 = 0.997 * b0 + white * 0.029
      b1 = 0.985 * b1 + white * 0.032
      b2 = 0.95 * b2 + white * 0.048
      output[i] = (b0 + b1 + b2 + white * 0.015) * 0.55
    }

    const noiseSource = ctx.createBufferSource()
    noiseSource.buffer = noiseBuffer
    noiseSource.loop = true

    const breezeFilter = ctx.createBiquadFilter()
    breezeFilter.type = 'lowpass'
    breezeFilter.frequency.setValueAtTime(340, ctx.currentTime)
    breezeFilter.Q.setValueAtTime(0.7, ctx.currentTime)

    // Sekin shamol nafas modulyatsiyasi
    const breezeLfo = ctx.createOscillator()
    const breezeLfoGain = ctx.createGain()
    breezeLfo.type = 'sine'
    breezeLfo.frequency.setValueAtTime(0.075, ctx.currentTime)
    breezeLfoGain.gain.setValueAtTime(160, ctx.currentTime)
    breezeLfo.connect(breezeLfoGain)
    breezeLfoGain.connect(breezeFilter.frequency)

    const breezeGain = ctx.createGain()
    breezeGain.gain.setValueAtTime(0.22, ctx.currentTime)

    noiseSource.connect(breezeFilter)
    breezeFilter.connect(breezeGain)
    breezeGain.connect(master)

    noiseSource.start()
    breezeLfo.start()
    this.bufferSources.push(noiseSource)
    this.oscillators.push(breezeLfo)
    this.nodes.push(breezeFilter, breezeLfoGain, breezeGain)

    // 2. Issiq, sokin uy ohangi (soft pentatonic/warm drone in D major/sus2)
    const freqs = [146.83, 220.0, 293.66, 369.99]
    const gains = [0.055, 0.04, 0.025, 0.014]

    const padFilter = ctx.createBiquadFilter()
    padFilter.type = 'lowpass'
    padFilter.frequency.setValueAtTime(520, ctx.currentTime)
    padFilter.connect(master)
    this.nodes.push(padFilter)

    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator()
      osc.type = idx === 0 ? 'sine' : 'triangle'
      osc.frequency.setValueAtTime(freq, ctx.currentTime)
      osc.detune.setValueAtTime((idx - 1.5) * 4, ctx.currentTime)

      const noteGain = ctx.createGain()
      noteGain.gain.setValueAtTime(gains[idx] ?? 0.02, ctx.currentTime)

      const shimmerLfo = ctx.createOscillator()
      const shimmerDepth = ctx.createGain()
      shimmerLfo.type = 'sine'
      shimmerLfo.frequency.setValueAtTime(0.04 + idx * 0.013, ctx.currentTime)
      shimmerDepth.gain.setValueAtTime((gains[idx] ?? 0.02) * 0.4, ctx.currentTime)
      shimmerLfo.connect(shimmerDepth)
      shimmerDepth.connect(noteGain.gain)

      osc.connect(noteGain)
      noteGain.connect(padFilter)

      osc.start()
      shimmerLfo.start()
      this.oscillators.push(osc, shimmerLfo)
      this.nodes.push(noteGain, shimmerDepth)
    })
  }

  async toggle(): Promise<boolean> {
    if (this.isPlaying) {
      this.pause()
      return false
    }
    return this.play()
  }

  async play(): Promise<boolean> {
    const ctx = this.ensureContext()
    if (!ctx) return false

    if (ctx.state === 'suspended') {
      await ctx.resume()
    }

    if (!this.masterGain) {
      this.buildSoundscape(ctx)
    }

    if (this.masterGain) {
      const now = ctx.currentTime
      this.masterGain.gain.cancelScheduledValues(now)
      this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now)
      this.masterGain.gain.exponentialRampToValueAtTime(this.volume, now + 1.4)
    }

    this.isPlaying = true
    return true
  }

  pause(): void {
    if (!this.ctx || !this.masterGain) {
      this.isPlaying = false
      return
    }
    const now = this.ctx.currentTime
    this.masterGain.gain.cancelScheduledValues(now)
    this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now)
    this.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65)
    this.isPlaying = false
  }

  dispose(): void {
    this.isPlaying = false
    this.oscillators.forEach((o) => {
      try {
        o.stop()
        o.disconnect()
      } catch {
        // E'tiborsiz
      }
    })
    this.bufferSources.forEach((s) => {
      try {
        s.stop()
        s.disconnect()
      } catch {
        // E'tiborsiz
      }
    })
    this.nodes.forEach((n) => {
      try {
        n.disconnect()
      } catch {
        // E'tiborsiz
      }
    })
    this.oscillators = []
    this.bufferSources = []
    this.nodes = []
    this.masterGain = null
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined)
      this.ctx = null
    }
  }
}

export const ambientAudio = new AmbientAudioEngine()
