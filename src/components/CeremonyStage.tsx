import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import confetti from 'canvas-confetti'
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  Copy,
  Crown,
  Download,
  List,
  Maximize2,
  Mic,
  Minimize2,
  Music,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import {
  CATEGORIES,
  EVENT_SUBTITLE,
  EVENT_TITLE,
  PARTICIPANTS,
  VIBE_META,
  getParticipantById,
  parseDynamicCoupleId,
  type CoupleNominee,
} from '../data/oscarData'
import { fetchOrganizerResults, type NomineeTally } from '../services/voteService'
import { getAudioSlotMeta } from '../utils/audioStore'
import { soundEngine, type AudioEngineSnapshot } from '../utils/soundEffects'
import { downloadWinnerPoster } from '../utils/winnerCardGenerator'
import { GalaBackdropCanvas } from './GalaBackdropCanvas'
import { ArtDecoDivider, OscarStatuette } from './OscarEmblem'
import { CoupleAvatar, ParticipantAvatar } from './ParticipantAvatar'

interface CeremonyStageProps {
  pin: string
  couples: CoupleNominee[]
  liveSignal: number
  onBack: () => void
}

type StageScreen = 'intro' | 'category' | 'ranking' | 'finale'
type RevealStep = 'announced' | 'suspense' | 'opening' | 'revealed'

const SPEECH_SECONDS = 30

export function CeremonyStage({ pin, couples, liveSignal, onBack }: CeremonyStageProps) {
  const [tally, setTally] = useState<Record<string, NomineeTally[]>>({})
  const [totalVotes, setTotalVotes] = useState(0)
  const [loading, setLoading] = useState(true)

  const [screen, setScreen] = useState<StageScreen>('intro')
  const [categoryIdx, setCategoryIdx] = useState(0)
  const [revealStep, setRevealStep] = useState<RevealStep>('announced')
  const [showPodium, setShowPodium] = useState(false)
  const [showVoteCounts, setShowVoteCounts] = useState(true)
  const [navOpen, setNavOpen] = useState(false)
  const [audioSnap, setAudioSnap] = useState<AudioEngineSnapshot>(() =>
    soundEngine.getSnapshot()
  )
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [copiedHall, setCopiedHall] = useState(false)
  const [downloadingPoster, setDownloadingPoster] = useState<string | null>(null)
  const [flashBurstKey, setFlashBurstKey] = useState(0)

  const muted = audioSnap.muted

  useEffect(() => {
    return soundEngine.subscribe(setAudioSnap)
  }, [])

  // Speech timer state
  const [speechActive, setSpeechActive] = useState(false)
  const [speechLeft, setSpeechLeft] = useState(SPEECH_SECONDS)
  const wrapUpPlayedRef = useRef(false)
  const suspenseTimerRef = useRef<number | null>(null)
  const openingTimerRef = useRef<number | null>(null)

  const currentCategory = CATEGORIES[categoryIdx]

  const clearStageTimers = useCallback(() => {
    if (suspenseTimerRef.current) {
      window.clearTimeout(suspenseTimerRef.current)
      suspenseTimerRef.current = null
    }
    if (openingTimerRef.current) {
      window.clearTimeout(openingTimerRef.current)
      openingTimerRef.current = null
    }
  }, [])

  const loadResults = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true)
      const res = await fetchOrganizerResults(pin)
      if (res.ok) {
        setTally(res.tally)
        setTotalVotes(res.totalVotes)
      }
      if (!silent) setLoading(false)
    },
    [pin]
  )

  useEffect(() => {
    void loadResults(false)
  }, [loadResults])

  useEffect(() => {
    if (liveSignal > 0) {
      void loadResults(true)
    }
  }, [liveSignal, loadResults])

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onFsChange)
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange)
      soundEngine.stopDrumroll()
      soundEngine.stopActiveSfx()
      soundEngine.stopBgm()
      clearStageTimers()
    }
  }, [clearStageTimers])

  // Speech countdown interval
  useEffect(() => {
    if (!speechActive) return
    const interval = window.setInterval(() => {
      setSpeechLeft((prev) => {
        if (prev <= 1) {
          setSpeechActive(false)
          return 0
        }
        if (prev === 6 && !wrapUpPlayedRef.current) {
          wrapUpPlayedRef.current = true
          soundEngine.playWrapUpChime()
        }
        return prev - 1
      })
    }, 1000)
    return () => window.clearInterval(interval)
  }, [speechActive])

  const resetCategoryUI = useCallback(() => {
    soundEngine.stopDrumroll()
    clearStageTimers()
    setRevealStep('announced')
    setShowPodium(false)
    setSpeechActive(false)
    setSpeechLeft(SPEECH_SECONDS)
    wrapUpPlayedRef.current = false
  }, [clearStageTimers])

  const fireOscarConfetti = useCallback((grandFinale: boolean) => {
    const colors = ['#D4AF37', '#F5DF98', '#FFF4CC', '#9E1B32', '#FFFFFF']
    void confetti({
      particleCount: grandFinale ? 135 : 90,
      angle: 60,
      spread: 70,
      origin: { x: 0.04, y: 0.65 },
      colors,
    })
    void confetti({
      particleCount: grandFinale ? 135 : 90,
      angle: 120,
      spread: 70,
      origin: { x: 0.96, y: 0.65 },
      colors,
    })
    if (grandFinale) {
      window.setTimeout(() => {
        void confetti({
          particleCount: 160,
          spread: 115,
          origin: { x: 0.5, y: 0.42 },
          colors,
        })
      }, 360)
    }
  }, [])

  const triggerRevealNow = useCallback(() => {
    clearStageTimers()
    setRevealStep('revealed')
    setFlashBurstKey((k) => k + 1)
    soundEngine.playOscarFanfare()
    fireOscarConfetti(Boolean(currentCategory?.isGrandFinale))
  }, [clearStageTimers, currentCategory, fireOscarConfetti])

  const startSuspense = useCallback(() => {
    if (revealStep === 'suspense' || revealStep === 'opening') {
      triggerRevealNow()
      return
    }
    setRevealStep('suspense')
    soundEngine.startDrumroll(2650)

    // After 1.95s of intense drumroll, open the 3D golden envelope flap, then reveal!
    suspenseTimerRef.current = window.setTimeout(() => {
      setRevealStep('opening')
      openingTimerRef.current = window.setTimeout(() => {
        triggerRevealNow()
      }, 820)
    }, 1900)
  }, [revealStep, triggerRevealNow])

  const goToCategory = useCallback(
    (index: number) => {
      resetCategoryUI()
      if (index < 0) {
        setScreen('intro')
        if (!soundEngine.isMuted() && soundEngine.getSnapshot().bgmPlaying) {
          void soundEngine.playBgm('bgm_gala')
        }
      } else if (index === CATEGORIES.length) {
        // Dedicated Individual Awards Ranking Podium right after the 25th category!
        setScreen('ranking')
        fireOscarConfetti(true)
        if (!soundEngine.isMuted()) {
          void soundEngine.playBgm('bgm_natal')
        }
      } else if (index > CATEGORIES.length) {
        setScreen('finale')
        fireOscarConfetti(true)
        if (!soundEngine.isMuted() && soundEngine.getSnapshot().currentBgm !== 'bgm_natal') {
          void soundEngine.playBgm('bgm_natal')
        }
      } else {
        setCategoryIdx(index)
        setScreen('category')
        // Automatically switch to the category's dedicated song on every award!
        if (!soundEngine.isMuted()) {
          const nextTrack = CATEGORIES[index].trackId
          void soundEngine.playBgm(nextTrack)
        }
      }
    },
    [fireOscarConfetti, resetCategoryUI]
  )

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen()
      } else {
        await document.exitFullscreen()
      }
    } catch {
      // Fullscreen unavailable
    }
  }

  // Keyboard shortcuts for presenter convenience on TV/laptop
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (navOpen) return
      if (e.key === 'f' || e.key === 'F') {
        void toggleFullscreen()
        return
      }
      if (e.key === 'ArrowRight') {
        if (screen === 'intro') goToCategory(0)
        else if (screen === 'category') goToCategory(categoryIdx + 1)
        else if (screen === 'ranking') goToCategory(CATEGORIES.length + 1)
      } else if (e.key === 'ArrowLeft') {
        if (screen === 'category') goToCategory(categoryIdx - 1)
        else if (screen === 'ranking') goToCategory(CATEGORIES.length - 1)
        else if (screen === 'finale') goToCategory(CATEGORIES.length)
      } else if (e.key === ' ' || e.key === 'Enter') {
        if (screen === 'intro') {
          e.preventDefault()
          goToCategory(0)
        } else if (screen === 'ranking') {
          e.preventDefault()
          goToCategory(CATEGORIES.length + 1)
        } else if (screen === 'category') {
          e.preventDefault()
          if (
            revealStep === 'announced' ||
            revealStep === 'suspense' ||
            revealStep === 'opening'
          ) {
            startSuspense()
          } else {
            goToCategory(categoryIdx + 1)
          }
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [categoryIdx, goToCategory, navOpen, revealStep, screen, startSuspense])

  const currentTally = useMemo(
    () => (currentCategory ? tally[currentCategory.id] || [] : []),
    [currentCategory, tally]
  )

  const topScore = currentTally[0]?.votes ?? 0
  const winners = useMemo(
    () => (topScore > 0 ? currentTally.filter((t) => t.votes === topScore) : []),
    [currentTally, topScore]
  )
  const totalCategoryVotes = useMemo(
    () => currentTally.reduce((sum, item) => sum + item.votes, 0),
    [currentTally]
  )

  // Top 3 most voted finalists in deterministic alphabetical order so nobody guesses the winner before reveal
  const displayedFinalists = useMemo(() => {
    const topSlice = currentTally.slice(0, 3)
    return [...topSlice].sort((a, b) => a.nomineeId.localeCompare(b.nomineeId))
  }, [currentTally])

  // Compute Official INDIVIDUAL Awards Ranking (excludes "Casal do ano" — only individual prizes!)
  const trophyLeaderboard = useMemo(() => {
    const wonByPerson: Record<string, Array<{ id: string; emoji: string; title: string }>> = {}
    for (const cat of CATEGORIES) {
      if (cat.kind !== 'person') continue
      const list = tally[cat.id] || []
      if (!list.length) continue
      const best = list[0].votes
      if (best <= 0) continue
      const catWinners = list.filter((i) => i.votes === best)
      for (const w of catWinners) {
        if (!wonByPerson[w.nomineeId]) wonByPerson[w.nomineeId] = []
        wonByPerson[w.nomineeId].push({ id: cat.id, emoji: cat.emoji, title: cat.title })
      }
    }

    return Object.entries(wonByPerson)
      .map(([participantId, categoriesWon]) => ({
        participant: getParticipantById(participantId),
        awards: categoriesWon.length,
        categoriesWon,
      }))
      .filter(
        (
          item
        ): item is {
          participant: NonNullable<typeof item.participant>
          awards: number
          categoriesWon: Array<{ id: string; emoji: string; title: string }>
        } => Boolean(item.participant)
      )
      .sort((a, b) => b.awards - a.awards || a.participant.name.localeCompare(b.participant.name))
  }, [tally])

  const resolveNomineeName = (kind: 'person' | 'couple', nomineeId: string) => {
    if (kind === 'couple') {
      return parseDynamicCoupleId(nomineeId, couples)?.name ?? nomineeId
    }
    return getParticipantById(nomineeId)?.name ?? nomineeId
  }

  const handleDownloadPoster = async (
    cat = currentCategory,
    winnerIdsOverride?: string[],
    votesCountOverride?: number,
    totalVotesOverride?: number
  ) => {
    if (!cat) return
    const ids = winnerIdsOverride ?? winners.map((w) => w.nomineeId)
    if (ids.length === 0) return

    setDownloadingPoster(cat.id)
    try {
      await downloadWinnerPoster({
        category: cat,
        winnerIds: ids,
        couples,
        votesCount: votesCountOverride ?? topScore,
        totalVotes: totalVotesOverride ?? totalCategoryVotes,
      })
    } finally {
      setDownloadingPoster(null)
    }
  }

  const handleCopyHallOfFame = async () => {
    const lines = ['🏆 *HALL DA FAMA — OSCAR DA FAMÍLIA GOMES 2026* 🎄✨', '']
    if (trophyLeaderboard.length > 0) {
      lines.push('👑 *MAIORES VENCEDORES DA NOITE:*')
      trophyLeaderboard.slice(0, 3).forEach((entry, i) => {
        const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉'
        lines.push(
          `${medal} ${entry.participant.name} — ${entry.awards} Oscar${entry.awards > 1 ? 's' : ''}`
        )
      })
      lines.push('')
    }

    for (const cat of CATEGORIES) {
      const catList = tally[cat.id] || []
      if (!catList.length) {
        lines.push(`${cat.emoji} *${cat.title}:* Sem votos`)
        continue
      }
      const best = catList[0].votes
      const names = catList
        .filter((i) => i.votes === best)
        .map((i) => resolveNomineeName(cat.kind, i.nomineeId))
      lines.push(`${cat.emoji} *${cat.title}:* ${names.join(' & ')}`)
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      setCopiedHall(true)
      window.setTimeout(() => setCopiedHall(false), 2500)
    } catch {
      // ignore
    }
  }

  const toggleMute = () => {
    soundEngine.setMuted(!muted)
  }

  const startSpeechTimer = () => {
    wrapUpPlayedRef.current = false
    setSpeechLeft(SPEECH_SECONDS)
    setSpeechActive(true)
  }

  return (
    <div className="relative min-h-dvh overflow-hidden bg-[#070608] text-[#FBF7EE] flex flex-col select-none">
      {/* Golden Stardust Canvas */}
      <GalaBackdropCanvas intensity="stage" />

      {/* Ambient Hollywood Spotlights */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div
          className="spotlight-beam-left absolute -top-24 left-[10%] h-[130vh] w-[36vw] max-w-[460px]"
          style={{
            background:
              'linear-gradient(180deg, rgba(245,223,152,0.24) 0%, rgba(212,175,55,0.06) 55%, transparent 100%)',
            clipPath: 'polygon(42% 0%, 58% 0%, 100% 100%, 0% 100%)',
          }}
        />
        <div
          className="spotlight-beam-right absolute -top-24 right-[10%] h-[130vh] w-[36vw] max-w-[460px]"
          style={{
            background:
              'linear-gradient(180deg, rgba(245,223,152,0.24) 0%, rgba(139,26,43,0.12) 55%, transparent 100%)',
            clipPath: 'polygon(42% 0%, 58% 0%, 100% 100%, 0% 100%)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 75% 50% at 50% 100%, rgba(139, 26, 43, 0.3), transparent 70%)',
          }}
        />
      </div>

      {/* Paparazzi Camera Flashes on Reveal */}
      {flashBurstKey > 0 && revealStep === 'revealed' && (
        <div key={flashBurstKey} className="pointer-events-none fixed inset-0 z-30 overflow-hidden">
          <div
            className="paparazzi-flash absolute top-[14%] left-[12%] h-40 w-40 rounded-full"
            style={{
              background: 'radial-gradient(circle, rgba(255,250,230,0.95) 0%, transparent 70%)',
            }}
          />
          <div
            className="paparazzi-flash absolute top-[20%] right-[14%] h-48 w-48 rounded-full"
            style={{
              animationDelay: '0.14s',
              background: 'radial-gradient(circle, rgba(255,244,205,0.9) 0%, transparent 70%)',
            }}
          />
          <div
            className="paparazzi-flash absolute bottom-[24%] left-[22%] h-36 w-36 rounded-full"
            style={{
              animationDelay: '0.26s',
              background: 'radial-gradient(circle, rgba(255,250,235,0.85) 0%, transparent 70%)',
            }}
          />
          <div
            className="paparazzi-flash absolute bottom-[22%] right-[20%] h-44 w-44 rounded-full"
            style={{
              animationDelay: '0.09s',
              background: 'radial-gradient(circle, rgba(245,223,152,0.88) 0%, transparent 70%)',
            }}
          />
        </div>
      )}

      {/* Top Presenter Controls Bar */}
      <header className="relative z-20 flex items-center justify-between gap-2 px-4 sm:px-6 py-3 border-b border-[#D4AF37]/18 bg-[#0A080C]/75 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#D8CBB8] transition hover:border-[#D4AF37]/50 hover:text-[#F5DF98] cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Sair
          </button>

          <button
            type="button"
            onClick={() => setNavOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/30 bg-[#1B161F] px-3 py-1.5 text-xs font-medium text-[#F5DF98] transition hover:border-[#F5DF98] cursor-pointer"
          >
            <List className="h-3.5 w-3.5" />
            Roteiro ({CATEGORIES.length})
          </button>
        </div>

        <div className="hidden lg:flex items-center gap-2 text-xs tracking-[0.22em] uppercase text-[#D4AF37] font-display font-semibold">
          <Trophy className="h-3.5 w-3.5" />
          <span>{EVENT_TITLE}</span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Live Real Music Track Player & Now Playing Badge */}
          <div className="inline-flex items-center gap-1 rounded-xl border border-[#D4AF37]/30 bg-[#17121C] p-1">
            <button
              type="button"
              onClick={() => void soundEngine.toggleBgm()}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold transition cursor-pointer ${
                audioSnap.bgmPlaying
                  ? 'bg-emerald-600 text-white'
                  : 'bg-[#2A2116] text-[#F5DF98] hover:bg-[#3A2D1C]'
              }`}
              title={audioSnap.bgmPlaying ? 'Pausar trilha sonora' : 'Tocar trilha sonora real'}
            >
              {audioSnap.bgmPlaying ? (
                <Pause className="h-3 w-3" />
              ) : (
                <Play className="h-3 w-3 fill-current" />
              )}
            </button>

            <span
              className="inline-flex items-center gap-1 px-2 text-[11px] font-medium text-[#F5DF98] max-w-[140px] sm:max-w-[190px] truncate"
              title={`Trilha atual: ${getAudioSlotMeta(audioSnap.currentBgm).label}`}
            >
              <Music className={`h-3 w-3 shrink-0 text-[#D4AF37] ${audioSnap.bgmPlaying ? 'animate-pulse' : ''}`} />
              <span className="truncate">
                {getAudioSlotMeta(audioSnap.currentBgm).emoji}{' '}
                {getAudioSlotMeta(audioSnap.currentBgm).shortLabel}
              </span>
            </span>

            <button
              type="button"
              onClick={() => void soundEngine.nextBgmTrack()}
              className="rounded-lg px-1.5 py-1 text-[#CFC3B2] hover:bg-white/10 hover:text-[#F5DF98] transition cursor-pointer"
              title="Trocar para próxima música da playlist"
            >
              <SkipForward className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowVoteCounts((v) => !v)}
            className="hidden md:inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-[#CFC3B2] hover:border-[#D4AF37]/40 cursor-pointer"
            title="Mostrar ou ocultar quantidade de votos na revelação"
          >
            {showVoteCounts ? 'Votos: Visíveis' : 'Votos: Ocultos'}
          </button>

          <button
            type="button"
            onClick={toggleMute}
            className="rounded-xl border border-white/15 bg-white/5 p-2 text-[#E5DAC8] hover:border-[#D4AF37]/50 cursor-pointer"
            title={muted ? 'Ativar áudio' : 'Silenciar áudio'}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className="rounded-xl border border-white/15 bg-white/5 p-2 text-[#E5DAC8] hover:border-[#D4AF37]/50 cursor-pointer"
            title="Tela cheia (Tecla F)"
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </button>
        </div>
      </header>

      {/* Main Stage Content */}
      <main className="relative z-10 flex flex-1 flex-col items-center justify-center px-4 sm:px-8 py-6 sm:py-8">
        {loading ? (
          <div className="text-center">
            <div className="mx-auto flex justify-center animate-pulse">
              <OscarStatuette size="lg" />
            </div>
            <p className="mt-3 font-display text-lg text-[#F5DF98]">
              Preparando os envelopes dourados...
            </p>
          </div>
        ) : screen === 'intro' ? (
          /* OPENING GALA CURTAIN */
          <div className="animate-stage-enter mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#F5DF98]/45 bg-[#1F1711]/90 px-5 py-2 text-xs sm:text-sm font-semibold uppercase tracking-[0.26em] text-[#F5DF98] shadow-xl">
              <Sparkles className="h-4 w-4 text-[#D4AF37]" />
              <span>{EVENT_SUBTITLE}</span>
              <Sparkles className="h-4 w-4 text-[#D4AF37]" />
            </div>

            <div className="mx-auto my-6 flex justify-center animate-float-slow drop-shadow-[0_0_55px_rgba(212,175,55,0.52)]">
              <OscarStatuette size="hero" />
            </div>

            <h1 className="font-display text-4xl sm:text-6xl md:text-7xl font-bold tracking-wider text-gold-gradient leading-tight">
              {EVENT_TITLE}
            </h1>

            <div className="mt-4">
              <ArtDecoDivider label="Noite de Gala" />
            </div>

            <p className="mx-auto mt-4 max-w-xl text-base sm:text-xl text-[#D9CCB9] font-serif-accent italic">
              "Uma noite de gala, risadas, emoção e troféus para celebrar nossa família!"
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-xs sm:text-sm text-[#CBBCA6]">
              <span className="rounded-full border border-[#D4AF37]/30 bg-white/5 px-4 py-1.5">
                🏆 {CATEGORIES.length} Categorias Oficiais
              </span>
              <span className="rounded-full border border-[#D4AF37]/30 bg-white/5 px-4 py-1.5">
                👨‍👩‍👧‍👦 {PARTICIPANTS.length} Indicados
              </span>
              <span className="rounded-full border border-emerald-500/30 bg-emerald-950/40 px-4 py-1.5 text-emerald-200">
                🗳️ {totalVotes} votos apurados
              </span>
            </div>

            {totalVotes === 0 && (
              <p className="mx-auto mt-5 max-w-md rounded-2xl border border-amber-400/35 bg-amber-950/40 px-4 py-3 text-xs sm:text-sm text-amber-200">
                Atenção: ainda não há votos computados na urna. Você pode votar primeiro ou
                gerar votos de teste no Painel do Organizador!
              </p>
            )}

            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => goToCategory(0)}
                className="gold-shimmer inline-flex items-center gap-3 rounded-2xl bg-gold-metallic px-9 py-4 text-lg font-bold text-[#18120B] shadow-[0_0_55px_rgba(212,175,55,0.55)] transition hover:scale-[1.03] hover:brightness-105 active:scale-[0.98] cursor-pointer"
              >
                <Sparkles className="h-5 w-5" />
                Iniciar Cerimônia
                <ArrowRight className="h-5 w-5" />
              </button>
            </div>

            <p className="mt-6 text-xs text-[#8E8172]">
              Atalhos do apresentador: <kbd className="rounded bg-white/10 px-1.5 py-0.5">Espaço</kbd>{' '}
              abre envelope / avança • <kbd className="rounded bg-white/10 px-1.5 py-0.5">←</kbd>{' '}
              <kbd className="rounded bg-white/10 px-1.5 py-0.5">→</kbd> troca categoria •{' '}
              <kbd className="rounded bg-white/10 px-1.5 py-0.5">F</kbd> tela cheia
            </p>
            <p className="mt-4 text-[11px] uppercase tracking-[0.22em] text-[#9E8E78]">
              Powered by <span className="font-display font-bold text-[#F3D478]">GEAN GOUVEIA</span>
            </p>
          </div>
        ) : screen === 'category' && currentCategory ? (
          /* CATEGORY PRESENTATION / SUSPENSE / 3D ENVELOPE / WINNER REVEAL */
          <div
            key={currentCategory.id}
            className="animate-stage-enter mx-auto w-full max-w-5xl text-center"
          >
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/40 bg-[#1B141A]/90 px-4 py-1.5 text-xs sm:text-sm font-semibold uppercase tracking-[0.22em] text-[#F3D478]">
                {currentCategory.isGrandFinale && (
                  <Crown className="h-4 w-4 text-[#F5DF98]" />
                )}
                <span>
                  Categoria {currentCategory.order} de {CATEGORIES.length}
                </span>
              </span>
              <span
                className={`inline-flex items-center rounded-full border px-3.5 py-1.5 text-xs font-semibold ${VIBE_META[currentCategory.vibe].badgeClass}`}
              >
                {VIBE_META[currentCategory.vibe].label}
              </span>
            </div>

            <div className="mt-3 text-5xl sm:text-6xl">{currentCategory.emoji}</div>

            <h1 className="mt-2 font-display text-3xl sm:text-5xl md:text-6xl font-bold text-gold-gradient leading-tight px-2">
              {currentCategory.title}
            </h1>
            <p className="mx-auto mt-2 max-w-2xl text-sm sm:text-lg text-[#D5C8B5] font-serif-accent italic">
              {currentCategory.subtitle}
            </p>

            {/* STEP 1: ANNOUNCED */}
            {revealStep === 'announced' && (
              <div className="mt-7 sm:mt-9">
                {displayedFinalists.length > 0 ? (
                  <div>
                    <p className="text-xs uppercase tracking-[0.24em] text-[#B5A796] mb-5">
                      ✦{' '}
                      {displayedFinalists.length === 1
                        ? 'Indicado Mais Votado'
                        : `Os ${displayedFinalists.length} Indicados Mais Votados`}{' '}
                      ✦
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-5 sm:gap-8">
                      {displayedFinalists.map((entry) => {
                        const person =
                          currentCategory.kind === 'person'
                            ? getParticipantById(entry.nomineeId)
                            : null
                        const couple =
                          currentCategory.kind === 'couple'
                            ? parseDynamicCoupleId(entry.nomineeId, couples)
                            : null

                        return (
                          <div
                            key={entry.nomineeId}
                            className="gala-card flex flex-col items-center rounded-2xl px-6 py-5 sm:px-8 sm:py-6 min-w-[145px] sm:min-w-[185px] transition hover:border-[#F3D478]/55"
                          >
                            {person ? (
                              <ParticipantAvatar participant={person} size="lg" />
                            ) : couple ? (
                              <CoupleAvatar couple={couple} size="lg" />
                            ) : null}
                            <span className="mt-3.5 font-semibold text-base sm:text-lg text-[#FBF7EE]">
                              {resolveNomineeName(currentCategory.kind, entry.nomineeId)}
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-amber-200/80">
                    Nenhum voto registrado nesta categoria ainda.
                  </p>
                )}

                <div className="mt-9">
                  <button
                    type="button"
                    onClick={startSuspense}
                    className="gold-shimmer inline-flex items-center gap-3 rounded-2xl bg-gold-metallic px-9 py-4 text-lg sm:text-xl font-bold text-[#18120B] shadow-[0_0_55px_rgba(212,175,55,0.52)] transition hover:scale-[1.03] active:scale-[0.98] cursor-pointer"
                  >
                    <Award className="h-6 w-6" />
                    E o Oscar vai para...
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2 & 3: SUSPENSE SHAKE + 3D ENVELOPE FLAP OPENING */}
            {(revealStep === 'suspense' || revealStep === 'opening') && (
              <div className="mt-10 flex flex-col items-center perspective-1000">
                <button
                  type="button"
                  onClick={triggerRevealNow}
                  className={`relative flex h-44 w-72 max-w-[88vw] sm:h-56 sm:w-96 flex-col items-center justify-center rounded-3xl border-2 border-[#FFF0B8] bg-gradient-to-br from-[#F6E19B] via-[#D4AF37] to-[#8F6818] shadow-[0_0_105px_rgba(212,175,55,0.72)] cursor-pointer ${
                    revealStep === 'suspense' ? 'animate-envelope-suspense' : ''
                  }`}
                  title="Clique para revelar agora"
                >
                  {/* Inner Winner Card rising up during 'opening' */}
                  {revealStep === 'opening' && (
                    <div className="animate-card-rise absolute inset-x-5 top-2 z-10 rounded-2xl border border-[#F5DF98] bg-[#140E16] px-4 py-5 text-center shadow-2xl">
                      <p className="font-display text-xs uppercase tracking-[0.26em] text-[#D4AF37]">
                        ★ E o Oscar vai para... ★
                      </p>
                      <p className="mt-2 font-display text-2xl font-bold text-gold-gradient">
                        ✨ ✨ ✨
                      </p>
                    </div>
                  )}

                  {/* Top Triangular 3D Flap */}
                  <div
                    className={`absolute inset-x-0 top-0 h-28 origin-top rounded-t-3xl border-b-2 border-[#7E5810]/40 bg-gradient-to-b from-[#FFF3C7] to-[#DFB94C] shadow-md ${
                      revealStep === 'opening' ? 'animate-flap-open z-0' : 'z-20'
                    }`}
                    style={{
                      clipPath: 'polygon(0 0, 100% 0, 50% 92%)',
                    }}
                  />

                  {/* Wax Seal Emblem */}
                  <div
                    className={`relative z-30 flex h-16 w-16 items-center justify-center rounded-full border-2 border-[#F8E7B0] bg-[#8B1A2B] shadow-xl transition-opacity duration-300 ${
                      revealStep === 'opening' ? 'opacity-0 scale-75' : 'opacity-100'
                    }`}
                  >
                    <Trophy className="h-8 w-8 text-[#F5DF98]" />
                  </div>
                  <span className="relative z-20 mt-3 font-display text-sm sm:text-base font-bold uppercase tracking-[0.22em] text-[#261A06]">
                    Envelope Oficial
                  </span>
                </button>

                <p className="mt-6 font-display text-xl sm:text-2xl tracking-[0.18em] uppercase text-[#F5DF98] animate-pulse">
                  {revealStep === 'opening'
                    ? '✨ Abrindo o envelope oficial...'
                    : '🥁 Rufem os tambores...'}
                </p>
              </div>
            )}

            {/* STEP 4: REVEALED — WINNER SPOTLIGHT + POSTER DOWNLOAD + PODIUM + SPEECH TIMER */}
            {revealStep === 'revealed' && (
              <div className="animate-winner-reveal mt-7">
                {winners.length === 0 ? (
                  <div className="gala-card mx-auto max-w-md rounded-3xl p-8">
                    <p className="text-lg text-[#CFC3B2]">
                      Esta categoria ainda não recebeu votos.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center">
                    {winners.length > 1 && (
                      <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#F5DF98]/60 bg-[#8B1A2B] px-5 py-1.5 text-xs sm:text-sm font-bold uppercase tracking-[0.2em] text-[#FFF3C4] shadow-lg">
                        <Sparkles className="h-4 w-4" />
                        Empate Histórico! ({winners.length} Vencedores)
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-center gap-6 sm:gap-10">
                      {winners.map((win) => {
                        const person =
                          currentCategory.kind === 'person'
                            ? getParticipantById(win.nomineeId)
                            : null
                        const couple =
                          currentCategory.kind === 'couple'
                            ? parseDynamicCoupleId(win.nomineeId, couples)
                            : null
                        const pct =
                          totalCategoryVotes > 0
                            ? Math.round((win.votes / totalCategoryVotes) * 100)
                            : 0

                        return (
                          <div
                            key={win.nomineeId}
                            className="gala-card relative flex flex-col items-center rounded-3xl border-2 border-[#F5DF98]/80 px-5 py-6 sm:px-12 sm:py-9 max-w-full shadow-[0_0_95px_-10px_rgba(212,175,55,0.6)]"
                          >
                            <div className="absolute -top-5 flex items-center gap-1.5 rounded-full bg-gold-metallic px-5 py-1.5 text-xs font-extrabold uppercase tracking-[0.18em] text-[#18120B] shadow-lg">
                              <Trophy className="h-3.5 w-3.5" />
                              Vencedor{winners.length > 1 ? ' Empatado' : ''}
                            </div>

                            <div className="mt-2">
                              {person ? (
                                <ParticipantAvatar participant={person} size="stage" highlight />
                              ) : couple ? (
                                <CoupleAvatar couple={couple} size="stage" highlight />
                              ) : null}
                            </div>

                            <h2 className="mt-5 font-display text-3xl sm:text-5xl font-bold text-gold-gradient">
                              {resolveNomineeName(currentCategory.kind, win.nomineeId)}
                            </h2>

                            {showVoteCounts && (
                              <div className="mt-3 flex flex-col items-center gap-2.5 max-w-md">
                                <p className="rounded-full border border-[#D4AF37]/30 bg-white/5 px-4 py-1 text-xs sm:text-sm text-[#E9D59B]">
                                  {win.votes} voto{win.votes === 1 ? '' : 's'} ({pct}% da
                                  família)
                                </p>

                                {win.voterIds.length > 0 && (
                                  <div className="flex flex-col items-center gap-1.5">
                                    <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.18em] text-[#B5A796]">
                                      👀 Quem votou:
                                    </span>
                                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                                      {win.voterIds.map((vid) => {
                                        const voterPerson = getParticipantById(vid)
                                        if (!voterPerson) return null
                                        return (
                                          <span
                                            key={vid}
                                            className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/35 bg-[#1B1520]/90 pl-1 pr-2.5 py-0.5 text-xs font-medium text-[#FBF2D5] shadow-sm"
                                          >
                                            <img
                                              src={voterPerson.photo}
                                              alt={voterPerson.name}
                                              style={{
                                                objectPosition:
                                                  voterPerson.photoPosition || '50% 20%',
                                              }}
                                              className="h-5 w-5 rounded-full object-cover border border-[#D4AF37]/60"
                                            />
                                            <span>{voterPerson.name}</span>
                                          </span>
                                        )
                                      })}
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>

                    {/* Speech Timer, Official Poster Download & Podium Bar */}
                    <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={
                          speechActive ? () => setSpeechActive(false) : startSpeechTimer
                        }
                        className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold transition cursor-pointer ${
                          speechActive
                            ? speechLeft <= 5
                              ? 'bg-rose-600 text-white animate-pulse'
                              : 'border border-[#F5DF98] bg-[#2D2214] text-[#F8E7B0]'
                            : 'border border-[#D4AF37]/35 bg-[#19141C] text-[#F5DF98] hover:border-[#F5DF98]'
                        }`}
                      >
                        <Mic className="h-4 w-4" />
                        {speechActive
                          ? speechLeft <= 5
                            ? `🎻 Orquestra tocando! ${speechLeft}s`
                            : `Discurso: ${speechLeft}s (Pausar)`
                          : speechLeft === 0
                            ? '⏱️ Tempo esgotado! Reiniciar'
                            : `Discurso (${SPEECH_SECONDS}s)`}
                      </button>

                      <button
                        type="button"
                        disabled={downloadingPoster === currentCategory.id}
                        onClick={() => void handleDownloadPoster()}
                        className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-950/50 px-4 py-2.5 text-xs sm:text-sm font-semibold text-emerald-200 transition hover:bg-emerald-900/60 cursor-pointer"
                        title="Baixar pôster oficial 1080x1350 para mandar no WhatsApp / Stories"
                      >
                        <Download className="h-4 w-4" />
                        {downloadingPoster === currentCategory.id
                          ? 'Gerando Pôster...'
                          : 'Baixar Card do Vencedor'}
                      </button>

                      {currentTally.length > winners.length && (
                        <button
                          type="button"
                          onClick={() => setShowPodium((p) => !p)}
                          className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs sm:text-sm font-medium text-[#E5DAC8] hover:border-[#D4AF37]/45 cursor-pointer"
                        >
                          <Award className="h-4 w-4 text-[#D4AF37]" />
                          {showPodium ? 'Ocultar Pódio' : 'Ver Top 3'}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={resetCategoryUI}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-xs font-medium text-[#BFB3A2] hover:bg-white/10 cursor-pointer"
                        title="Repetir revelação desta categoria"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Repetir
                      </button>
                    </div>

                    {/* Optional Top 3 Podium Breakdown */}
                    {showPodium && (
                      <div className="mt-5 gala-card w-full max-w-xl rounded-2xl p-4 text-left space-y-2.5">
                        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#D4AF37] text-center">
                          Ranking Completo (Top 3)
                        </p>
                        {currentTally.slice(0, 3).map((item, idx) => {
                          const pct =
                            totalCategoryVotes > 0
                              ? Math.round((item.votes / totalCategoryVotes) * 100)
                              : 0
                          const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : '🥉'
                          const voterNames = item.voterIds
                            .map((vid) => getParticipantById(vid)?.name)
                            .filter(Boolean)
                          return (
                            <div
                              key={item.nomineeId}
                              className="rounded-xl bg-white/[0.04] px-3.5 py-2.5 text-sm"
                            >
                              <div className="flex items-center justify-between gap-3">
                                <span className="font-semibold text-[#FBF7EE]">
                                  {medal}{' '}
                                  {resolveNomineeName(currentCategory.kind, item.nomineeId)}
                                </span>
                                <span className="text-xs text-[#E9D59B]">
                                  {item.votes} voto{item.votes === 1 ? '' : 's'} ({pct}%)
                                </span>
                              </div>
                              {voterNames.length > 0 && (
                                <p className="mt-1 text-[11px] text-[#B5A796]">
                                  👀 Votaram: {voterNames.join(', ')}
                                </p>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : screen === 'ranking' ? (
          /* DEDICATED INDIVIDUAL AWARDS RANKING PODIUM */
          <div className="animate-stage-enter mx-auto w-full max-w-5xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#F5DF98]/55 bg-[#2A1E11] px-5 py-1.5 text-xs sm:text-sm font-bold uppercase tracking-[0.22em] text-[#F5DF98] shadow-lg">
              <Crown className="h-4 w-4 text-[#D4AF37]" />
              Ranking Oficial de Prêmios Individuais
            </div>

            <h1 className="mt-3 font-display text-3xl sm:text-5xl md:text-6xl font-bold text-gold-gradient leading-tight">
              Maiores Vencedores da Noite
            </h1>
            <p className="mt-2 text-sm sm:text-base text-[#D5C8B5] font-serif-accent italic">
              Quem mais subiu ao palco para levantar a estatueta individual no Oscar da Família!
            </p>

            {trophyLeaderboard.length === 0 ? (
              <div className="mt-8 gala-card mx-auto max-w-md rounded-3xl p-8">
                <p className="text-base text-[#CFC3B2]">
                  Ainda não há votos apurados para montar o ranking individual.
                </p>
              </div>
            ) : (
              <>
                {/* Elevated Podium Top 3 (2nd | 1st | 3rd) */}
                <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 items-end gap-4 sm:gap-5">
                  {[
                    { entry: trophyLeaderboard[1], place: 2, medal: '🥈', orderClass: 'order-2 sm:order-1' },
                    { entry: trophyLeaderboard[0], place: 1, medal: '🥇', orderClass: 'order-1 sm:order-2' },
                    { entry: trophyLeaderboard[2], place: 3, medal: '🥉', orderClass: 'order-3' },
                  ]
                    .filter((slot) => Boolean(slot.entry))
                    .map(({ entry, place, medal, orderClass }) => (
                      <div
                        key={entry.participant.id}
                        className={`${orderClass} gala-card relative flex flex-col items-center rounded-3xl p-5 sm:p-6 ${
                          place === 1
                            ? 'border-2 border-[#F5DF98] bg-gradient-to-b from-[#3A2B14] via-[#1F171A] to-[#130E15] shadow-[0_0_70px_-10px_rgba(212,175,55,0.55)] sm:pb-8 sm:-translate-y-3'
                            : 'border border-[#D4AF37]/35'
                        }`}
                      >
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1 text-xs font-extrabold uppercase tracking-[0.16em] mb-3 ${
                            place === 1
                              ? 'bg-gold-metallic text-[#18120B] shadow'
                              : 'border border-[#D4AF37]/35 bg-[#201820] text-[#F5DF98]'
                          }`}
                        >
                          {medal} {place}º Lugar
                        </span>

                        <ParticipantAvatar
                          participant={entry.participant}
                          size={place === 1 ? 'xl' : 'lg'}
                          highlight={place === 1}
                        />

                        <h2
                          className={`mt-3.5 font-display font-bold ${
                            place === 1
                              ? 'text-2xl sm:text-3xl text-gold-gradient'
                              : 'text-xl sm:text-2xl text-[#FBF7EE]'
                          }`}
                        >
                          {entry.participant.name}
                        </h2>

                        <p className="mt-1 rounded-full border border-[#D4AF37]/40 bg-black/35 px-3.5 py-1 text-xs sm:text-sm font-bold text-[#F5DF98]">
                          🏆 {entry.awards} prêmio{entry.awards > 1 ? 's' : ''} individua
                          {entry.awards > 1 ? 'is' : 'l'}
                        </p>

                        <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                          {entry.categoriesWon.map((cat) => (
                            <span
                              key={cat.id}
                              className="rounded-lg border border-white/10 bg-white/[0.05] px-2 py-0.5 text-[11px] text-[#E5DAC8]"
                            >
                              {cat.emoji} {cat.title}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                </div>

                {/* Full Individual Ranking Breakdown */}
                <div className="mt-7 gala-card rounded-3xl p-4 sm:p-6 text-left">
                  <p className="font-display text-xs sm:text-sm uppercase tracking-[0.2em] text-[#F3D478] font-bold mb-4 text-center">
                    ✦ Classificação Completa — Prêmios Individuais ✦
                  </p>
                  <div className="space-y-2.5">
                    {trophyLeaderboard.map((entry, idx) => {
                      const rankBadge =
                        idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}º`
                      return (
                        <div
                          key={entry.participant.id}
                          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl px-4 py-3 ${
                            idx === 0
                              ? 'border border-[#F5DF98]/55 bg-[#2B2013]/85'
                              : 'border border-white/8 bg-white/[0.03]'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-8 text-center font-display text-base font-bold text-[#F5DF98] shrink-0">
                              {rankBadge}
                            </span>
                            <ParticipantAvatar
                              participant={entry.participant}
                              size="sm"
                              highlight={idx === 0}
                            />
                            <div className="min-w-0">
                              <p className="font-display text-base sm:text-lg font-bold text-[#FBF7EE]">
                                {entry.participant.name}
                              </p>
                              <p className="text-xs text-[#CFC3B2] truncate">
                                {entry.categoriesWon
                                  .map((c) => `${c.emoji} ${c.title}`)
                                  .join(' • ')}
                              </p>
                            </div>
                          </div>

                          <span className="shrink-0 self-start sm:self-center rounded-full bg-gold-metallic px-3.5 py-1 text-xs font-extrabold text-[#18120B]">
                            🏆 {entry.awards} Oscar{entry.awards > 1 ? 's' : ''}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </>
            )}

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => goToCategory(CATEGORIES.length + 1)}
                className="gold-shimmer inline-flex items-center gap-2 rounded-2xl bg-gold-metallic px-7 py-3.5 text-sm sm:text-base font-bold text-[#18120B] shadow-lg transition hover:brightness-105 cursor-pointer"
              >
                Ver Hall da Fama Completo (25 Categorias)
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : (
          /* GRAND FINALE — HALL OF FAME (ALL 25 CATEGORIES) */
          <div className="animate-stage-enter mx-auto w-full max-w-6xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#F5DF98]/45 bg-[#241B12] px-5 py-1.5 text-xs font-bold uppercase tracking-[0.22em] text-[#F5DF98]">
              <Crown className="h-4 w-4 text-[#D4AF37]" />
              Encerramento Oficial
            </div>
            <h1 className="mt-3 font-display text-3xl sm:text-5xl font-bold text-gold-gradient">
              Hall da Fama — Oscar da Família Gomes 2026
            </h1>
            <p className="mt-2 text-sm sm:text-base text-[#D1C4B2]">
              Parabéns a todos os vencedores e um Feliz Natal cheio de amor e alegria! 🎄🥂
            </p>

            {/* Quadro de Estatuetas — Top Winners of the Night */}
            {trophyLeaderboard.length > 0 && (
              <div className="mt-7 gala-card rounded-3xl p-5 sm:p-6 border-[#F5DF98]/45">
                <p className="font-display text-xs sm:text-sm uppercase tracking-[0.22em] text-[#F3D478] font-bold mb-4">
                  👑 Quadro de Estatuetas — Maiores Vencedores da Noite
                </p>
                <div className="flex flex-wrap items-end justify-center gap-4 sm:gap-6">
                  {trophyLeaderboard.slice(0, 5).map((entry, idx) => (
                    <div
                      key={entry.participant.id}
                      className={`flex flex-col items-center rounded-2xl px-4 py-3.5 min-w-[118px] ${
                        idx === 0
                          ? 'border-2 border-[#F5DF98] bg-gradient-to-b from-[#3A2B14] to-[#1A1318] shadow-[0_0_35px_rgba(212,175,55,0.4)] scale-105'
                          : 'border border-[#D4AF37]/25 bg-white/[0.03]'
                      }`}
                    >
                      <span className="text-lg mb-1">
                        {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : '⭐'}
                      </span>
                      <ParticipantAvatar
                        participant={entry.participant}
                        size={idx === 0 ? 'md' : 'sm'}
                        highlight={idx === 0}
                      />
                      <span className="mt-2 font-semibold text-sm text-[#FBF7EE]">
                        {entry.participant.name}
                      </span>
                      <span className="mt-0.5 text-xs font-bold text-[#F5DF98]">
                        {entry.awards} Oscar{entry.awards > 1 ? 's' : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleCopyHallOfFame}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white shadow-lg transition hover:bg-emerald-500 cursor-pointer"
              >
                {copiedHall ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copiedHall
                  ? 'Resumo copiado!'
                  : 'Copiar Lista de Vencedores p/ WhatsApp'}
              </button>
              <button
                type="button"
                onClick={() => fireOscarConfetti(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-gold-metallic px-5 py-3 text-sm font-bold text-[#18120B] shadow-lg cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                Mais Confetes!
              </button>
            </div>

            <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-left">
              {CATEGORIES.map((cat) => {
                const catList = tally[cat.id] || []
                const best = catList[0]?.votes ?? 0
                const catTotal = catList.reduce((s, i) => s + i.votes, 0)
                const catWinners =
                  best > 0 ? catList.filter((i) => i.votes === best) : []

                return (
                  <div
                    key={cat.id}
                    className={`gala-card rounded-2xl p-4 flex items-center justify-between gap-3 ${
                      cat.isGrandFinale ? 'border-[#F5DF98]/55' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {catWinners.length === 1 && cat.kind === 'person' ? (
                        (() => {
                          const p = getParticipantById(catWinners[0].nomineeId)
                          return p ? (
                            <ParticipantAvatar participant={p} size="sm" highlight />
                          ) : null
                        })()
                      ) : catWinners.length === 1 && cat.kind === 'couple' ? (
                        (() => {
                          const c = parseDynamicCoupleId(catWinners[0].nomineeId, couples)
                          return c ? <CoupleAvatar couple={c} size="sm" highlight /> : null
                        })()
                      ) : (
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#D4AF37]/40 bg-[#231B14] text-2xl">
                          {cat.emoji}
                        </div>
                      )}

                      <div className="min-w-0">
                        <p className="text-[11px] uppercase tracking-wider text-[#B5A796] truncate">
                          {cat.emoji} {cat.title}
                        </p>
                        <p className="font-display text-base font-bold text-[#F8E7B0] truncate">
                          {catWinners.length > 0
                            ? catWinners
                                .map((w) => resolveNomineeName(cat.kind, w.nomineeId))
                                .join(' & ')
                            : 'Sem votos'}
                        </p>
                      </div>
                    </div>

                    {catWinners.length > 0 && (
                      <button
                        type="button"
                        disabled={downloadingPoster === cat.id}
                        onClick={() =>
                          void handleDownloadPoster(
                            cat,
                            catWinners.map((w) => w.nomineeId),
                            best,
                            catTotal
                          )
                        }
                        className="shrink-0 rounded-lg border border-[#D4AF37]/30 bg-white/5 p-2 text-[#F5DF98] hover:border-[#F5DF98] hover:bg-[#2A2116] cursor-pointer"
                        title="Baixar card PNG deste vencedor"
                      >
                        <Download className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </main>

      {/* Bottom Stage Navigation + Live Presenter Soundboard */}
      <footer className="relative z-20 border-t border-[#D4AF37]/15 bg-[#0A080C]/88 px-3 sm:px-6 pt-3 safe-bottom backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
          {/* Left Navigation */}
          <div className="flex items-center gap-2">
            {screen !== 'intro' && (
              <button
                type="button"
                onClick={() =>
                  screen === 'finale'
                    ? goToCategory(CATEGORIES.length)
                    : screen === 'ranking'
                      ? goToCategory(CATEGORIES.length - 1)
                      : goToCategory(categoryIdx - 1)
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs sm:text-sm font-medium text-[#E5DAC8] hover:bg-white/10 cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
                <span className="hidden sm:inline">
                  {screen === 'finale'
                    ? 'Ranking Individual'
                    : screen === 'ranking'
                      ? 'Última Categoria'
                      : categoryIdx === 0
                        ? 'Abertura'
                        : 'Anterior'}
                </span>
              </button>
            )}
          </div>

          {/* Center: Live Presenter Soundboard */}
          <div className="flex items-center gap-1.5 rounded-2xl border border-[#D4AF37]/25 bg-[#16111A] px-2.5 py-1.5">
            <span className="hidden lg:inline text-[10px] uppercase tracking-[0.2em] text-[#A89B8B] px-1.5">
              Mesa de Som
            </span>
            <button
              type="button"
              onClick={() => soundEngine.playApplause()}
              className="rounded-lg bg-white/5 px-2.5 py-1 text-xs font-medium text-[#F5DF98] hover:bg-[#D4AF37]/25 transition cursor-pointer"
              title="Tocar aplausos"
            >
              👏 Aplausos
            </button>
            <button
              type="button"
              onClick={() => soundEngine.playBaDumTss()}
              className="rounded-lg bg-white/5 px-2.5 py-1 text-xs font-medium text-[#F5DF98] hover:bg-[#D4AF37]/25 transition cursor-pointer"
              title="Tocar Tum-Dum-Tss!"
            >
              🥁 Tum-Dum-Tss
            </button>
            <button
              type="button"
              onClick={() => soundEngine.playDramaticChord()}
              className="rounded-lg bg-white/5 px-2.5 py-1 text-xs font-medium text-[#F5DF98] hover:bg-[#D4AF37]/25 transition cursor-pointer"
              title="Tocar acorde de suspense"
            >
              😱 Suspense
            </button>
            <button
              type="button"
              onClick={() => fireOscarConfetti(false)}
              className="rounded-lg bg-white/5 px-2.5 py-1 text-xs font-medium text-[#F5DF98] hover:bg-[#D4AF37]/25 transition cursor-pointer"
              title="Disparar confetes"
            >
              🎉 Confete
            </button>
          </div>

          {/* Right Navigation */}
          <div className="flex items-center gap-2">
            {screen === 'category' ? (
              <button
                type="button"
                onClick={() => goToCategory(categoryIdx + 1)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gold-metallic px-4 py-2 text-xs sm:text-sm font-bold text-[#18120B] shadow transition hover:brightness-105 cursor-pointer"
              >
                <span>
                  {categoryIdx === CATEGORIES.length - 1 ? 'Ranking Individual' : 'Próxima'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : screen === 'ranking' ? (
              <button
                type="button"
                onClick={() => goToCategory(CATEGORIES.length + 1)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gold-metallic px-4 py-2 text-xs sm:text-sm font-bold text-[#18120B] shadow transition hover:brightness-105 cursor-pointer"
              >
                <span>Hall da Fama</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : screen === 'finale' ? (
              <button
                type="button"
                onClick={() => goToCategory(-1)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/35 bg-[#1B151D] px-3.5 py-2 text-xs sm:text-sm font-medium text-[#F5DF98] cursor-pointer"
              >
                Abertura
              </button>
            ) : (
              <span className="text-[11px] text-[#8E8172] hidden sm:inline">
                Pronto p/ TV
              </span>
            )}
          </div>
        </div>
      </footer>

      {/* Presenter Category Jump Drawer */}
      {navOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-start bg-black/75 backdrop-blur-sm"
          onClick={() => setNavOpen(false)}
        >
          <div
            className="flex h-full w-full max-w-sm flex-col border-r border-[#D4AF37]/25 bg-[#120E15] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <h3 className="font-display text-lg font-bold text-[#F5DF98]">
                Roteiro da Cerimônia
              </h3>
              <button
                type="button"
                onClick={() => setNavOpen(false)}
                className="rounded-lg p-1.5 text-[#CFC3B2] hover:bg-white/10 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-3 flex-1 overflow-y-auto space-y-1.5 pr-1">
              <button
                type="button"
                onClick={() => {
                  goToCategory(-1)
                  setNavOpen(false)
                }}
                className={`w-full rounded-xl px-3 py-2.5 text-left text-xs sm:text-sm font-medium cursor-pointer ${
                  screen === 'intro'
                    ? 'border border-[#F5DF98] bg-[#2D2214] text-[#FBF7EE]'
                    : 'bg-white/[0.03] text-[#CBBCA6] hover:bg-white/[0.08]'
                }`}
              >
                🎬 Abertura da Cerimônia
              </button>

              {CATEGORIES.map((cat, idx) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    goToCategory(idx)
                    setNavOpen(false)
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs sm:text-sm cursor-pointer ${
                    screen === 'category' && categoryIdx === idx
                      ? 'border border-[#F5DF98] bg-[#2D2214] text-[#FBF7EE]'
                      : 'bg-white/[0.03] text-[#CBBCA6] hover:bg-white/[0.08]'
                  }`}
                >
                  <span className="truncate">
                    {cat.emoji} {cat.order}. {cat.title}
                  </span>
                </button>
              ))}

              <button
                type="button"
                onClick={() => {
                  goToCategory(CATEGORIES.length)
                  setNavOpen(false)
                }}
                className={`w-full rounded-xl px-3 py-2.5 text-left text-xs sm:text-sm font-medium cursor-pointer ${
                  screen === 'ranking'
                    ? 'border border-[#F5DF98] bg-[#2D2214] text-[#FBF7EE]'
                    : 'bg-white/[0.03] text-[#CBBCA6] hover:bg-white/[0.08]'
                }`}
              >
                🥇 Ranking Individual (Maiores Vencedores)
              </button>

              <button
                type="button"
                onClick={() => {
                  goToCategory(CATEGORIES.length + 1)
                  setNavOpen(false)
                }}
                className={`w-full rounded-xl px-3 py-2.5 text-left text-xs sm:text-sm font-medium cursor-pointer ${
                  screen === 'finale'
                    ? 'border border-[#F5DF98] bg-[#2D2214] text-[#FBF7EE]'
                    : 'bg-white/[0.03] text-[#CBBCA6] hover:bg-white/[0.08]'
                }`}
              >
                👑 Hall da Fama (Todas as 25 Categorias)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
