import { useEffect, useRef, useState } from 'react'
import {
  CalendarClock,
  CheckCircle2,
  Clock,
  Crown,
  HelpCircle,
  Lock,
  Music,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
  Tv,
  X,
} from 'lucide-react'
import {
  CATEGORIES,
  EVENT_SUBTITLE,
  EVENT_TITLE,
  PARTICIPANTS,
  type Participant,
} from '../data/oscarData'
import {
  getBackendMode,
  isVotingCurrentlyOpen,
  type VoterProgress,
  type VotingSchedule,
} from '../services/voteService'
import { soundEngine, type AudioEngineSnapshot } from '../utils/soundEffects'
import { GalaBackdropCanvas } from './GalaBackdropCanvas'
import { HowToVoteModal } from './HowToVoteModal'
import { ArtDecoDivider, OscarStatuette } from './OscarEmblem'
import { ParticipantAvatar } from './ParticipantAvatar'

interface VoterSelectionProps {
  progressMap: Record<string, VoterProgress>
  votingSchedule: VotingSchedule
  clockOffsetMs: number
  onConfirmVoter: (participant: Participant) => Promise<void>
  onOpenAdmin: () => void
  onOpenCeremony: () => void
  busyVoterId: string | null
  errorMessage: string | null
  onClearError: () => void
}

function formatCountdown(msRemaining: number) {
  const totalSec = Math.max(0, Math.floor(msRemaining / 1000))
  const days = Math.floor(totalSec / 86400)
  const hours = Math.floor((totalSec % 86400) / 3600)
  const minutes = Math.floor((totalSec % 3600) / 60)
  const seconds = totalSec % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return { days, hours: pad(hours), minutes: pad(minutes), seconds: pad(seconds) }
}

export function VoterSelection({
  progressMap,
  votingSchedule,
  clockOffsetMs,
  onConfirmVoter,
  onOpenAdmin,
  onOpenCeremony,
  busyVoterId,
  errorMessage,
  onClearError,
}: VoterSelectionProps) {
  const [pendingParticipant, setPendingParticipant] = useState<Participant | null>(null)
  const [guideStep, setGuideStep] = useState<number | null>(null)
  const [nowMs, setNowMs] = useState(() => Date.now() + clockOffsetMs)
  const [lockedNotice, setLockedNotice] = useState<string | null>(null)
  const [audioSnap, setAudioSnap] = useState<AudioEngineSnapshot>(() =>
    soundEngine.getSnapshot()
  )
  const userPausedWaitingJazzRef = useRef(false)
  const votersGridRef = useRef<HTMLDivElement | null>(null)
  const backendMode = getBackendMode()

  useEffect(() => {
    return soundEngine.subscribe(setAudioSnap)
  }, [])

  useEffect(() => {
    setNowMs(Date.now() + clockOffsetMs)
    const timer = window.setInterval(() => {
      setNowMs(Date.now() + clockOffsetMs)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [clockOffsetMs])

  const windowStatus = isVotingCurrentlyOpen(votingSchedule, nowMs)
  const opensAtMs = new Date(votingSchedule.opensAt).getTime()
  const remainingMs = Math.max(0, opensAtMs - nowMs)
  const countdown = formatCountdown(remainingMs)
  const isWaitingBeforeOpen = !windowStatus.open && windowStatus.reason === 'not_open_yet'

  // Automatically play classic jazz while waiting for 24/12 19:30 opening
  // (tries immediately and also gracefully unlocks on the first touch/click if browser blocks autoplay)
  useEffect(() => {
    if (!isWaitingBeforeOpen) return

    let cancelled = false

    const startWaitingJazz = () => {
      if (cancelled || userPausedWaitingJazzRef.current || soundEngine.isMuted()) return
      if (!soundEngine.getSnapshot().bgmPlaying) {
        void soundEngine.playBgm('bgm_gala')
      }
    }

    startWaitingJazz()

    const onFirstInteraction = () => {
      startWaitingJazz()
    }

    window.addEventListener('pointerdown', onFirstInteraction, { once: true })
    window.addEventListener('keydown', onFirstInteraction, { once: true })

    return () => {
      cancelled = true
      window.removeEventListener('pointerdown', onFirstInteraction)
      window.removeEventListener('keydown', onFirstInteraction)
    }
  }, [isWaitingBeforeOpen])

  const handleToggleWaitingJazz = () => {
    if (audioSnap.bgmPlaying) {
      userPausedWaitingJazzRef.current = true
      soundEngine.stopBgm()
    } else {
      userPausedWaitingJazzRef.current = false
      if (soundEngine.isMuted()) soundEngine.setMuted(false)
      void soundEngine.playBgm('bgm_gala')
    }
  }

  const completedCount = PARTICIPANTS.filter((p) => progressMap[p.id]?.completed).length
  const totalVoters = PARTICIPANTS.length
  const completionPct = Math.round((completedCount / totalVoters) * 100)

  const handleConfirm = async () => {
    if (!pendingParticipant) return
    const target = pendingParticipant
    setPendingParticipant(null)
    await onConfirmVoter(target)
  }

  return (
    <div className="relative min-h-dvh gala-backdrop flex flex-col">
      <GalaBackdropCanvas intensity="subtle" />

      {/* Decorative top gold hairline */}
      <div className="relative z-10 h-[3px] w-full bg-gold-metallic opacity-95" />

      {/* Creator Signature — Top-Right Corner */}
      <div className="relative sm:absolute sm:top-4 sm:right-6 z-20 flex justify-end px-4 pt-3 sm:p-0">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/35 bg-[#151019]/85 px-3.5 py-1.5 backdrop-blur-md shadow-[0_6px_24px_rgba(0,0,0,0.45)]">
          <span className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-[0.22em] text-[#B5A796]">
            Powered by
          </span>
          <span className="font-display text-[11px] sm:text-xs font-bold tracking-[0.16em] text-gold-gradient">
            GEAN GOUVEIA
          </span>
        </div>
      </div>

      <header className="relative z-10 mx-auto w-full max-w-5xl px-4 pt-4 pb-6 sm:pt-11 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/40 bg-[#19141C]/90 px-4 py-1.5 text-[11px] sm:text-xs font-semibold tracking-[0.22em] uppercase text-[#F5DF98] shadow-lg mb-4">
          <Sparkles className="h-3.5 w-3.5 text-[#D4AF37]" />
          <span>{EVENT_SUBTITLE}</span>
          <Sparkles className="h-3.5 w-3.5 text-[#D4AF37]" />
        </div>

        <div className="mx-auto mb-3 flex justify-center animate-float-slow drop-shadow-[0_0_32px_rgba(212,175,55,0.42)]">
          <OscarStatuette size="hero" />
        </div>

        <h1 className="font-display text-3xl sm:text-5xl md:text-6xl font-bold tracking-wider text-gold-gradient drop-shadow-sm">
          {EVENT_TITLE}
        </h1>

        <div className="mt-3">
          <ArtDecoDivider label="Tapete Vermelho Oficial" />
        </div>

        <p className="mx-auto mt-3.5 max-w-xl text-sm sm:text-base text-[#D7CBB8] leading-relaxed">
          Vote secretamente nos destaques do ano em{' '}
          <strong className="text-[#F8E7B0]">{CATEGORIES.length} categorias</strong>! Cada
          voto entra ao vivo na urna oficial e só é revelado no grande telão da festa.
        </p>

        {/* Scheduled Countdown OR Live Participation Velvet Banner */}
        {!windowStatus.open && windowStatus.reason === 'not_open_yet' ? (
          <div className="mx-auto mt-6 max-w-2xl rounded-3xl border border-[#F5DF98]/45 bg-gradient-to-b from-[#2A1D12]/92 via-[#191219]/95 to-[#130E15]/95 px-5 py-5 shadow-[0_0_50px_-15px_rgba(212,175,55,0.4)]">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/40 bg-[#231910] px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F5DF98]">
              <CalendarClock className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>Votação Oficial Abre em 24/12 às 19:30</span>
            </div>

            <div className="mt-4 flex items-center justify-center gap-1.5 sm:gap-3.5">
              {countdown.days > 0 && (
                <div className="flex flex-col items-center rounded-2xl border border-[#D4AF37]/30 bg-black/45 px-2.5 sm:px-3.5 py-2 sm:py-2.5 min-w-[54px] sm:min-w-[68px]">
                  <span className="font-display text-xl sm:text-3xl font-bold text-gold-gradient">
                    {String(countdown.days).padStart(2, '0')}
                  </span>
                  <span className="text-[9px] sm:text-[10px] uppercase tracking-widest text-[#B5A796]">
                    Dia{countdown.days > 1 ? 's' : ''}
                  </span>
                </div>
              )}
              <div className="flex flex-col items-center rounded-2xl border border-[#D4AF37]/30 bg-black/45 px-2.5 sm:px-3.5 py-2 sm:py-2.5 min-w-[54px] sm:min-w-[68px]">
                <span className="font-display text-xl sm:text-3xl font-bold text-gold-gradient">
                  {countdown.hours}
                </span>
                <span className="text-[9px] sm:text-[10px] uppercase tracking-widest text-[#B5A796]">
                  Horas
                </span>
              </div>
              <span className="font-display text-xl sm:text-2xl font-bold text-[#D4AF37]">:</span>
              <div className="flex flex-col items-center rounded-2xl border border-[#D4AF37]/30 bg-black/45 px-2.5 sm:px-3.5 py-2 sm:py-2.5 min-w-[54px] sm:min-w-[68px]">
                <span className="font-display text-xl sm:text-3xl font-bold text-gold-gradient">
                  {countdown.minutes}
                </span>
                <span className="text-[9px] sm:text-[10px] uppercase tracking-widest text-[#B5A796]">
                  Min
                </span>
              </div>
              <span className="font-display text-xl sm:text-2xl font-bold text-[#D4AF37]">:</span>
              <div className="flex flex-col items-center rounded-2xl border border-[#D4AF37]/30 bg-black/45 px-2.5 sm:px-3.5 py-2 sm:py-2.5 min-w-[54px] sm:min-w-[68px]">
                <span className="font-display text-xl sm:text-3xl font-bold text-gold-gradient">
                  {countdown.seconds}
                </span>
                <span className="text-[9px] sm:text-[10px] uppercase tracking-widest text-[#B5A796]">
                  Seg
                </span>
              </div>
            </div>

            <p className="mt-3.5 text-xs text-[#CFC3B2]">
              A cabine abre automaticamente às <strong>19:30</strong>! Enquanto isso, já confira
              os indicados abaixo e veja o <strong>Guia Interativo</strong> 🎄✨
            </p>

            {/* Classic Jazz Waiting Lounge Control */}
            <div className="mt-4 flex justify-center">
              <button
                type="button"
                onClick={handleToggleWaitingJazz}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition cursor-pointer ${
                  audioSnap.bgmPlaying
                    ? 'border border-[#F5DF98]/55 bg-[#2F2314] text-[#FFF1C2] shadow-[0_0_24px_rgba(212,175,55,0.3)]'
                    : 'border border-[#D4AF37]/40 bg-black/45 text-[#E9D59B] hover:border-[#F5DF98] hover:bg-[#241B12]'
                }`}
              >
                {audioSnap.bgmPlaying ? (
                  <>
                    <Pause className="h-3.5 w-3.5 text-[#F5DF98]" />
                    <Music className="h-3.5 w-3.5 text-[#D4AF37] animate-pulse" />
                    <span>🎷 Tocando Jazz Clássico de Gala • Pausar</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 fill-current text-[#F5DF98]" />
                    <span>🎷 Tocar Jazz Clássico enquanto aguarda</span>
                  </>
                )}
              </button>
            </div>
          </div>
        ) : !windowStatus.open && windowStatus.reason === 'closed' ? (
          <div className="mx-auto mt-6 max-w-2xl rounded-2xl velvet-ribbon px-5 py-4 text-center">
            <p className="inline-flex items-center gap-2 font-display text-sm sm:text-base font-bold text-[#FFF3C9]">
              <Lock className="h-4 w-4 text-[#F5DF98]" />
              Votação Oficial Encerrada — Todos de olho no Telão da Cerimônia! 🏆
            </p>
            <p className="mt-1 text-xs text-[#F2DEC2]">
              {completedCount} de {totalVoters} envelopes lacrados na urna oficial.
            </p>
          </div>
        ) : (
          <div className="mx-auto mt-6 max-w-2xl rounded-2xl velvet-ribbon px-4 py-3.5 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
              <span className="inline-flex items-center gap-2 font-semibold text-[#FFF3C9]">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_10px_#34d399]" />
                Urna {backendMode === 'local' ? 'Local de Teste' : 'Ao Vivo'} • {completedCount}{' '}
                de {totalVoters} envelopes lacrados
              </span>
              <span className="font-display font-bold text-[#F5DF98]">{completionPct}%</span>
            </div>
            <div className="mt-2.5 h-2 w-full rounded-full bg-black/40 overflow-hidden p-[1px]">
              <div
                className="h-full rounded-full bg-gold-metallic transition-all duration-500"
                style={{ width: `${Math.max(completionPct, completedCount > 0 ? 4 : 0)}%` }}
              />
            </div>
          </div>
        )}

        {/* Quick rules pills + Interactive How-To-Vote CTA */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/25 bg-[#17131A]/90 px-3.5 py-1.5 text-[#E8DCC8]">
            <Lock className="h-3.5 w-3.5 text-[#D4AF37]" />
            Voto 100% secreto
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/25 bg-[#17131A]/90 px-3.5 py-1.5 text-[#E8DCC8]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#D4AF37]" />
            1 voto por pessoa • Autovoto bloqueado
          </span>
          <button
            type="button"
            onClick={() => setGuideStep(0)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#F5DF98]/55 bg-[#2A2013] px-4 py-1.5 font-semibold text-[#F8E7B0] shadow-md transition hover:bg-[#3A2B16] hover:scale-[1.02] cursor-pointer"
          >
            <HelpCircle className="h-3.5 w-3.5 text-[#F3D478]" />
            Como funciona? (Guia interativo)
          </button>
        </div>

        {/* Visual 4-Step Mini Strip (tap any step to open interactive walkthrough) */}
        <div className="mx-auto mt-5 grid max-w-3xl grid-cols-2 sm:grid-cols-4 gap-2 text-left">
          {[
            { num: '1', icon: '👤', title: 'Escolha seu nome', desc: 'Toque na sua foto abaixo' },
            { num: '2', icon: '🗳️', title: `Vote nas ${CATEGORIES.length}`, desc: 'Salva na hora (sem autovoto)' },
            { num: '3', icon: '🔒', title: 'Lacre o envelope', desc: 'Revise e confirme no final' },
            { num: '4', icon: '🏆', title: 'Grande Telão!', desc: 'Revelação ao vivo no Natal' },
          ].map((item, idx) => (
            <button
              key={item.num}
              type="button"
              onClick={() => setGuideStep(idx)}
              className="group flex items-start gap-2.5 rounded-2xl border border-[#D4AF37]/20 bg-[#151118]/85 px-3 py-2.5 transition hover:border-[#F5DF98]/55 hover:bg-[#201924] cursor-pointer"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/35 bg-[#241B12] text-sm">
                {item.icon}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#F8E7B0] group-hover:text-white truncate">
                  {item.num}. {item.title}
                </p>
                <p className="text-[11px] text-[#A89B8B] leading-snug">{item.desc}</p>
              </div>
            </button>
          ))}
        </div>
      </header>

      <main ref={votersGridRef} className="relative z-10 mx-auto w-full max-w-5xl flex-1 px-4 pb-12">
        {(errorMessage || lockedNotice) && (
          <div className="mb-6 flex items-start justify-between gap-3 rounded-2xl border border-amber-400/45 bg-amber-950/60 px-4 py-3.5 text-sm text-amber-100 shadow-lg">
            <p className="leading-relaxed">{errorMessage || lockedNotice}</p>
            <button
              type="button"
              onClick={() => {
                onClearError()
                setLockedNotice(null)
              }}
              className="rounded-lg p-1 text-amber-200 hover:bg-amber-900/60 cursor-pointer"
              aria-label="Fechar aviso"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-semibold text-[#F8E7B0] tracking-wide">
              {windowStatus.open ? 'Quem vai votar agora?' : 'Indicados Oficiais da Noite'}
            </h2>
            <p className="text-xs sm:text-sm text-[#A69A8A]">
              {windowStatus.open
                ? 'Toque no seu nome abaixo para abrir sua cabine secreta'
                : windowStatus.reason === 'closed'
                  ? 'A urna já está lacrada aguardando o grande anúncio no telão!'
                  : 'As cabines abrem automaticamente em 24/12 às 19:30'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5 sm:gap-4">
          {PARTICIPANTS.map((participant) => {
            const prog = progressMap[participant.id]
            const isCompleted = Boolean(prog?.completed)
            const votesCount = prog?.votesCount ?? 0
            const isInProgress = !isCompleted && votesCount > 0
            const isBusy = busyVoterId === participant.id

            return (
              <button
                key={participant.id}
                type="button"
                disabled={Boolean(busyVoterId)}
                onClick={() => {
                  onClearError()
                  setLockedNotice(null)
                  if (!windowStatus.open) {
                    setLockedNotice(
                      windowStatus.reason === 'closed'
                        ? '🔒 A votação oficial já foi encerrada! Agora é hora de acompanhar o Telão da Cerimônia.'
                        : '⏳ Segura a ansiedade! A votação oficial abre em 24/12/2026 às 19:30 (horário de Brasília). 🎄✨'
                    )
                    return
                  }
                  setPendingParticipant(participant)
                }}
                className={`group gala-card relative flex flex-col items-center rounded-2xl p-4 sm:p-5 text-center transition-all duration-200 cursor-pointer hover:-translate-y-1 hover:border-[#F3D478]/65 hover:shadow-[0_14px_34px_-12px_rgba(212,175,55,0.28)] active:scale-[0.98] disabled:opacity-60 ${
                  isCompleted ? 'border-emerald-500/35' : ''
                }`}
              >
                <ParticipantAvatar
                  participant={participant}
                  size="lg"
                  highlight={isCompleted}
                />

                <span className="mt-3.5 font-semibold text-sm sm:text-base text-[#FBF7EE] group-hover:text-[#F5DF98] transition-colors">
                  {participant.name}
                </span>

                <div className="mt-2">
                  {isBusy ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#D4AF37]/20 px-2.5 py-0.5 text-[11px] font-medium text-[#F5DF98]">
                      Abrindo cabine...
                    </span>
                  ) : isCompleted ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-950/60 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" />
                      Já votou
                    </span>
                  ) : !windowStatus.open ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#D4AF37]/30 bg-[#221A14] px-2.5 py-0.5 text-[11px] font-medium text-[#E9D59B]">
                      <Lock className="h-3 w-3 text-[#D4AF37]" />
                      {windowStatus.reason === 'closed' ? 'Urna encerrada' : 'Abre às 19:30'}
                    </span>
                  ) : isInProgress ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-950/50 px-2.5 py-0.5 text-[11px] font-medium text-amber-200">
                      <Clock className="h-3 w-3" />
                      {votesCount}/{CATEGORIES.length} votos
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#D4AF37]/25 bg-[#231D26] px-2.5 py-0.5 text-[11px] font-medium text-[#CBBCA6] group-hover:border-[#D4AF37]/60 group-hover:text-[#F5DF98]">
                      Entrar para votar
                    </span>
                  )}
                </div>
              </button>
            )
          })}
        </div>
      </main>

      {/* Discreet Organizer & Ceremony Footer */}
      <footer className="relative z-10 border-t border-[#D4AF37]/15 bg-[#0D0A0F]/92 py-5 px-4">
        <div className="mx-auto flex max-w-5xl flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#9B8F80]">
          <p>
            🎄 {EVENT_TITLE} • Powered by{' '}
            <strong className="font-display text-[#E9D59B] tracking-wider">
              GEAN GOUVEIA
            </strong>
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/30 bg-[#18131B] px-3.5 py-2 font-medium text-[#E9D59B] transition hover:border-[#F3D478] hover:bg-[#231B26] cursor-pointer"
            >
              <Crown className="h-3.5 w-3.5 text-[#D4AF37]" />
              Painel do Organizador
            </button>
            <button
              type="button"
              onClick={onOpenCeremony}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#8B1A2B]/60 bg-gradient-to-r from-[#5A111D] to-[#7A1828] px-3.5 py-2 font-medium text-[#FBF2D5] transition hover:brightness-115 cursor-pointer"
            >
              <Tv className="h-3.5 w-3.5 text-[#F5DF98]" />
              Telão da Cerimônia
            </button>
          </div>
        </div>
      </footer>

      {/* Interactive How-To-Vote Walkthrough Modal */}
      {guideStep !== null && (
        <HowToVoteModal
          initialStep={guideStep}
          onClose={() => setGuideStep(null)}
          onStartVoting={() => {
            setGuideStep(null)
            votersGridRef.current?.scrollIntoView({ behavior: 'smooth' })
          }}
        />
      )}

      {/* Confirmation Modal */}
      {pendingParticipant && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setPendingParticipant(null)}
        >
          <div
            className="gala-card w-full max-w-sm max-h-[92dvh] overflow-y-auto rounded-3xl p-6 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-center">
              <ParticipantAvatar participant={pendingParticipant} size="xl" highlight />
            </div>
            <p className="mt-4 text-xs uppercase tracking-[0.2em] text-[#D4AF37] font-semibold">
              Confirmação de Identidade
            </p>
            <h3 className="mt-1 font-display text-2xl font-bold text-[#FBF7EE]">
              Você é {pendingParticipant.name}?
            </h3>
            <p className="mt-2.5 text-sm text-[#C4B7A4] leading-relaxed">
              Seu nome serve apenas para garantir <strong>1 voto por pessoa</strong> e
              bloquear o autovoto. Suas escolhas são <strong>100% secretas</strong>!
            </p>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleConfirm}
                className="gold-shimmer w-full rounded-xl bg-gold-metallic px-5 py-3.5 font-semibold text-[#18120B] shadow-lg transition hover:brightness-105 active:scale-[0.98] cursor-pointer"
              >
                Sim, sou {pendingParticipant.name} — Entrar
              </button>
              <button
                type="button"
                onClick={() => setPendingParticipant(null)}
                className="w-full rounded-xl border border-white/10 bg-white/5 px-5 py-3 text-sm font-medium text-[#CFC3B2] transition hover:bg-white/10 cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
