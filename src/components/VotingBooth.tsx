import { useEffect, useMemo, useRef, useState } from 'react'
import confetti from 'canvas-confetti'
import {
  ArrowLeft,
  ArrowRight,
  Ban,
  Check,
  CheckCircle2,
  Heart,
  LayoutGrid,
  Lock,
  LogOut,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import {
  CATEGORIES,
  PARTICIPANTS,
  VIBE_META,
  buildDynamicCoupleId,
  getParticipantById,
  parseDynamicCoupleId,
  type CoupleNominee,
  type Participant,
} from '../data/oscarData'
import { castVote, completeVoterBallot } from '../services/voteService'
import { soundEngine } from '../utils/soundEffects'
import { GalaBackdropCanvas } from './GalaBackdropCanvas'
import { OscarStatuette } from './OscarEmblem'
import { CoupleAvatar, ParticipantAvatar } from './ParticipantAvatar'

interface VotingBoothProps {
  voter: Participant
  initialVotes: Record<string, string>
  initialCompleted: boolean
  couples: CoupleNominee[]
  onVotesChanged: () => void
  onExit: () => void
}

export function VotingBooth({
  voter,
  initialVotes,
  initialCompleted,
  couples,
  onVotesChanged,
  onExit,
}: VotingBoothProps) {
  const [votes, setVotes] = useState<Record<string, string>>(initialVotes)
  const [completed, setCompleted] = useState<boolean>(initialCompleted)

  // Start at the first unanswered category so returning voters pick up right where they left off
  const firstUnansweredIndex = useMemo(() => {
    const idx = CATEGORIES.findIndex((c) => !initialVotes[c.id])
    return idx === -1 ? CATEGORIES.length : idx // CATEGORIES.length = Review screen
  }, [initialVotes])

  const [currentIndex, setCurrentIndex] = useState<number>(
    initialCompleted ? CATEGORIES.length : firstUnansweredIndex
  )
  const [saving, setSaving] = useState(false)
  const [saveToast, setSaveToast] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [autoAdvance, setAutoAdvance] = useState(true)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [muted, setMuted] = useState(soundEngine.isMuted())
  const [sealing, setSealing] = useState(false)

  // State for custom 2-person couple builder (used when no official couples list is configured yet)
  const [couplePickFirst, setCouplePickFirst] = useState<string | null>(null)
  const [couplePickSecond, setCouplePickSecond] = useState<string | null>(null)

  const autoAdvanceTimer = useRef<number | null>(null)

  const isReviewStep = currentIndex >= CATEGORIES.length
  const currentCategory = !isReviewStep ? CATEGORIES[currentIndex] : null

  const answeredCount = CATEGORIES.filter((c) => Boolean(votes[c.id])).length
  const progressPercent = Math.round((answeredCount / CATEGORIES.length) * 100)

  // Sync dynamic couple pickers when opening the "Casal do ano" category
  useEffect(() => {
    if (currentCategory?.kind === 'couple' && couples.length === 0) {
      const existing = votes[currentCategory.id]
      const parsed = existing ? parseDynamicCoupleId(existing, couples) : null
      if (parsed) {
        setCouplePickFirst(parsed.memberIds[0])
        setCouplePickSecond(parsed.memberIds[1])
      } else {
        setCouplePickFirst(null)
        setCouplePickSecond(null)
      }
    }
  }, [currentCategory, couples, votes])

  useEffect(() => {
    return () => {
      if (autoAdvanceTimer.current) {
        window.clearTimeout(autoAdvanceTimer.current)
      }
    }
  }, [])

  const toggleMute = () => {
    const next = !muted
    setMuted(next)
    soundEngine.setMuted(next)
  }

  const handleSelectNominee = async (categoryId: string, nomineeId: string) => {
    if (completed || saving) return
    setErrorMsg(null)

    if (autoAdvanceTimer.current) {
      window.clearTimeout(autoAdvanceTimer.current)
    }

    setSaving(true)
    const previousChoice = votes[categoryId]
    setVotes((prev) => ({ ...prev, [categoryId]: nomineeId }))

    const result = await castVote(voter.id, categoryId, nomineeId)
    setSaving(false)

    if (!result.ok) {
      setVotes((prev) => {
        const copy = { ...prev }
        if (previousChoice) copy[categoryId] = previousChoice
        else delete copy[categoryId]
        return copy
      })
      setErrorMsg(result.error || 'Erro ao salvar voto. Tente novamente.')
      return
    }

    soundEngine.playVoteChime()
    setSaveToast('Voto salvo na urna!')
    window.setTimeout(() => setSaveToast(null), 1600)
    onVotesChanged()

    if (autoAdvance) {
      autoAdvanceTimer.current = window.setTimeout(() => {
        setCurrentIndex((prev) => Math.min(CATEGORIES.length, prev + 1))
        window.scrollTo({ top: 0, behavior: 'smooth' })
      }, 520)
    }
  }

  const handleSealBallot = async () => {
    if (answeredCount < CATEGORIES.length) {
      const missingIdx = CATEGORIES.findIndex((c) => !votes[c.id])
      if (missingIdx >= 0) {
        setCurrentIndex(missingIdx)
        setErrorMsg('Responda todas as categorias antes de lacrar seu envelope!')
      }
      return
    }

    setSealing(true)
    setErrorMsg(null)
    const res = await completeVoterBallot(voter.id)
    setSealing(false)

    if (!res.ok) {
      setErrorMsg(res.error || 'Erro ao finalizar votação.')
      return
    }

    setCompleted(true)
    soundEngine.playBallotSealed()
    onVotesChanged()

    void confetti({
      particleCount: 110,
      spread: 75,
      origin: { y: 0.6 },
      colors: ['#D4AF37', '#F5DF98', '#8B1A2B', '#FFFFFF'],
    })
  }

  const eligiblePeople = useMemo(
    () => PARTICIPANTS.filter((p) => p.id !== voter.id),
    [voter.id]
  )

  const handleToggleDynamicCoupleMember = (personId: string) => {
    if (personId === voter.id) return
    if (couplePickFirst === personId) {
      setCouplePickFirst(couplePickSecond)
      setCouplePickSecond(null)
      return
    }
    if (couplePickSecond === personId) {
      setCouplePickSecond(null)
      return
    }
    if (!couplePickFirst) {
      setCouplePickFirst(personId)
    } else if (!couplePickSecond) {
      setCouplePickSecond(personId)
    } else {
      setCouplePickFirst(couplePickSecond)
      setCouplePickSecond(personId)
    }
  }

  // Sealed Ballot Thank You Screen — Heartfelt Christmas Message
  if (completed) {
    return (
      <div className="relative min-h-dvh gala-backdrop flex flex-col items-center justify-center px-4 py-10 text-center">
        <GalaBackdropCanvas intensity="stage" />
        <div className="relative z-10 gala-card w-full max-w-lg rounded-3xl p-7 sm:p-9 shadow-2xl border-[#F5DF98]/50">
          <div className="mx-auto flex justify-center animate-float-slow drop-shadow-[0_0_30px_rgba(212,175,55,0.45)]">
            <OscarStatuette size="lg" />
          </div>

          <div className="mt-4 flex justify-center">
            <ParticipantAvatar participant={voter} size="lg" highlight />
          </div>

          <p className="mt-4 text-xs font-semibold uppercase tracking-[0.22em] text-[#D4AF37]">
            ✨ Envelope Dourado Lacrado ✨
          </p>
          <h1 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold text-gold-gradient leading-snug">
            Obrigado por votar e por ter vindo, {voter.name}!
          </h1>

          {/* Warm Affectionate Christmas Card */}
          <div className="mt-5 rounded-2xl border border-[#F5DF98]/35 bg-gradient-to-b from-[#3A141D]/75 via-[#211319]/90 to-[#140F16]/95 p-5 shadow-inner">
            <p className="font-serif-accent italic text-base sm:text-lg text-[#FFF3D1] leading-relaxed">
              &ldquo;Estamos muito felizes por você estar aqui nesta noite tão especial!
              Cada risada, abraço e momento ao seu lado torna o nosso Natal ainda mais
              bonito e inesquecível.&rdquo;
            </p>
            <p className="mt-3 text-xs sm:text-sm text-[#E7D8C3] leading-relaxed">
              Seus <strong>{CATEGORIES.length} votos secretos</strong> já entraram na urna
              oficial do Oscar da Família Gomes. Que essa noite seja cheia de amor, alegria e boas
              memórias em família — agora prepare o coração para a grande premiação no telão!
              🎄💛🥂
            </p>
          </div>

          <div className="mt-5 rounded-2xl border border-[#D4AF37]/25 bg-[#120F14] p-3.5 text-xs text-[#A89B8B]">
            <p className="flex items-center justify-center gap-1.5 font-medium text-[#E9D59B]">
              <Lock className="h-3.5 w-3.5 text-[#D4AF37]" />
              Sigilo absoluto garantido
            </p>
            <p className="mt-1">
              Ninguém consegue ver em quem você votou — apenas a contagem final na hora da
              cerimônia.
            </p>
          </div>

          <button
            type="button"
            onClick={onExit}
            className="gold-shimmer mt-6 w-full rounded-xl bg-gold-metallic px-5 py-3.5 font-bold text-[#18120B] shadow-lg transition hover:brightness-105 cursor-pointer"
          >
            Voltar para a Tela Inicial
          </button>

          <p className="mt-4 text-[11px] text-[#8E8172]">
            Feliz Natal! 🎄 • Powered by{' '}
            <span className="font-display text-[#D4AF37]">GEAN GOUVEIA</span>
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-dvh gala-backdrop flex flex-col">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 border-b border-[#D4AF37]/20 bg-[#0C090E]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-4 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <ParticipantAvatar participant={voter} size="xs" highlight />
            <div className="min-w-0">
              <p className="truncate text-xs sm:text-sm font-semibold text-[#FBF7EE]">
                {voter.name}
              </p>
              <p className="text-[11px] text-[#B5A796] flex items-center gap-1">
                {saveToast ? (
                  <span className="text-emerald-300 font-medium">{saveToast}</span>
                ) : (
                  <span>
                    {answeredCount}/{CATEGORIES.length} categorias ({progressPercent}%)
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={toggleMute}
              className="rounded-xl border border-white/10 bg-white/5 p-2 text-[#D9CCB9] transition hover:border-[#D4AF37]/40 hover:text-[#F5DF98] cursor-pointer"
              title={muted ? 'Ativar sons' : 'Silenciar sons'}
              aria-label={muted ? 'Ativar sons' : 'Silenciar sons'}
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/30 bg-[#1B161F] px-3 py-2 text-xs font-medium text-[#F5DF98] transition hover:border-[#F3D478] cursor-pointer"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Categorias</span>
              <span>
                {answeredCount}/{CATEGORIES.length}
              </span>
            </button>

            <button
              type="button"
              onClick={onExit}
              className="rounded-xl border border-white/10 bg-white/5 p-2 text-[#CBBCA6] transition hover:bg-white/10 cursor-pointer"
              title="Sair da cabine"
              aria-label="Sair da cabine"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Golden Progress Bar */}
        <div className="h-1 w-full bg-[#1C1620]">
          <div
            className="h-full bg-gold-metallic transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 pt-5 pb-28">
        {errorMsg && (
          <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-rose-500/45 bg-rose-950/60 px-4 py-3 text-sm text-rose-100">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="p-1 text-rose-200 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {!isReviewStep && currentCategory ? (
          <div key={currentCategory.id} className="animate-stage-enter">
            {/* Category Hero Banner */}
            <div
              className={`gala-card rounded-3xl p-5 sm:p-7 text-center mb-6 ${
                currentCategory.isGrandFinale
                  ? 'border-[#F3D478]/65 shadow-[0_0_55px_-12px_rgba(212,175,55,0.42)]'
                  : ''
              }`}
            >
              <div className="flex flex-wrap items-center justify-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/35 bg-[#1E1822] px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F3D478]">
                  {currentCategory.isGrandFinale && (
                    <Sparkles className="h-3.5 w-3.5 text-[#F5DF98]" />
                  )}
                  <span>
                    Categoria {currentCategory.order} de {CATEGORIES.length}
                  </span>
                </span>
                <span
                  className={`inline-flex items-center rounded-full border px-3 py-1 text-[11px] font-semibold ${VIBE_META[currentCategory.vibe].badgeClass}`}
                >
                  {VIBE_META[currentCategory.vibe].label}
                </span>
              </div>

              <div className="mt-3 text-4xl sm:text-5xl select-none">
                {currentCategory.emoji}
              </div>

              <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-gold-gradient leading-tight">
                {currentCategory.title}
              </h1>
              <p className="mx-auto mt-2 max-w-lg text-sm text-[#CFC3B2] font-serif-accent italic">
                {currentCategory.subtitle}
              </p>

              <div className="mt-4 flex items-center justify-center gap-4 text-xs text-[#A89B8B]">
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={autoAdvance}
                    onChange={(e) => setAutoAdvance(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#D4AF37] rounded cursor-pointer"
                  />
                  Avançar automaticamente ao votar
                </label>
              </div>
            </div>

            {/* Nominees Area */}
            {currentCategory.kind === 'person' ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
                {eligiblePeople.map((person) => {
                  const isSelected = votes[currentCategory.id] === person.id
                  return (
                    <button
                      key={person.id}
                      type="button"
                      disabled={saving}
                      onClick={() => handleSelectNominee(currentCategory.id, person.id)}
                      className={`group relative flex flex-col items-center rounded-2xl p-4 text-center transition-all duration-200 cursor-pointer active:scale-[0.97] ${
                        isSelected
                          ? 'border-2 border-[#F5DF98] bg-gradient-to-b from-[#332715] to-[#1A141D] shadow-[0_0_28px_-6px_rgba(212,175,55,0.55)] -translate-y-0.5'
                          : 'gala-card hover:-translate-y-0.5 hover:border-[#D4AF37]/60'
                      }`}
                    >
                      {isSelected && (
                        <span className="absolute top-2.5 right-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-gold-metallic text-[#17120A] shadow">
                          <Check className="h-4 w-4 stroke-[3]" />
                        </span>
                      )}

                      <ParticipantAvatar
                        participant={person}
                        size="lg"
                        highlight={isSelected}
                      />

                      <span
                        className={`mt-3 font-semibold text-sm sm:text-base transition-colors ${
                          isSelected
                            ? 'text-[#F8E7B0]'
                            : 'text-[#FBF7EE] group-hover:text-[#F5DF98]'
                        }`}
                      >
                        {person.name}
                      </span>

                      <span className="mt-1 text-[11px] text-[#A89B8B]">
                        {isSelected ? 'Seu voto escolhido' : 'Toque para votar'}
                      </span>
                    </button>
                  )
                })}

                {/* Voter's own card explicitly disabled to avoid confusion */}
                <div
                  className="relative flex flex-col items-center rounded-2xl border border-white/10 bg-[#120F14]/70 p-4 text-center opacity-55 select-none"
                  title="Autovoto bloqueado"
                >
                  <span className="absolute top-2.5 right-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-white/10 text-[#A89B8B]">
                    <Ban className="h-3.5 w-3.5" />
                  </span>
                  <ParticipantAvatar participant={voter} size="lg" dimmed />
                  <span className="mt-3 font-semibold text-sm sm:text-base text-[#A89B8B]">
                    {voter.name}
                  </span>
                  <span className="mt-1 text-[11px] text-rose-300/80">
                    Você • Autovoto bloqueado
                  </span>
                </div>
              </div>
            ) : couples.length > 0 ? (
              /* Configured Official Couples Grid */
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {couples.map((couple) => {
                  const includesVoter = couple.memberIds.includes(voter.id)
                  const isSelected = votes[currentCategory.id] === couple.id

                  if (includesVoter) {
                    return (
                      <div
                        key={couple.id}
                        className="flex flex-col items-center rounded-2xl border border-white/10 bg-[#120F14]/70 p-5 text-center opacity-55 select-none"
                      >
                        <CoupleAvatar couple={couple} size="lg" />
                        <span className="mt-4 font-semibold text-base text-[#A89B8B]">
                          {couple.name}
                        </span>
                        <span className="mt-1 text-xs text-rose-300/80">
                          Seu casal • Autovoto bloqueado
                        </span>
                      </div>
                    )
                  }

                  return (
                    <button
                      key={couple.id}
                      type="button"
                      disabled={saving}
                      onClick={() => handleSelectNominee(currentCategory.id, couple.id)}
                      className={`group relative flex flex-col items-center rounded-2xl p-5 text-center transition-all duration-200 cursor-pointer active:scale-[0.98] ${
                        isSelected
                          ? 'border-2 border-[#F5DF98] bg-gradient-to-b from-[#332715] to-[#1A141D] shadow-[0_0_28px_-6px_rgba(212,175,55,0.55)]'
                          : 'gala-card hover:-translate-y-0.5 hover:border-[#D4AF37]/60'
                      }`}
                    >
                      {isSelected && (
                        <span className="absolute top-3 right-3 flex h-7 w-7 items-center justify-center rounded-full bg-gold-metallic text-[#17120A] shadow">
                          <Check className="h-4 w-4 stroke-[3]" />
                        </span>
                      )}
                      <CoupleAvatar couple={couple} size="lg" highlight={isSelected} />
                      <span className="mt-4 font-display text-lg font-bold text-[#FBF7EE] group-hover:text-[#F5DF98]">
                        {couple.name}
                      </span>
                      <span className="mt-1 text-xs text-[#A89B8B]">
                        {isSelected ? 'Casal escolhido ✓' : 'Toque para votar neste casal'}
                      </span>
                    </button>
                  )
                })}
              </div>
            ) : (
              /* Fallback Dynamic 2-Person Couple Builder when official couples haven't been registered yet */
              <div className="gala-card rounded-3xl p-5 sm:p-6">
                <div className="text-center mb-5">
                  <p className="text-sm font-semibold text-[#F5DF98]">
                    Escolha as 2 pessoas que formam o Casal do Ano
                  </p>
                  <p className="mt-1 text-xs text-[#A89B8B]">
                    (Assim que o organizador cadastrar a lista oficial de casais, os cards
                    prontos aparecerão aqui automaticamente.)
                  </p>

                  {couplePickFirst && couplePickSecond && (
                    <div className="mt-5 flex flex-col items-center">
                      <CoupleAvatar
                        couple={{
                          id: buildDynamicCoupleId(couplePickFirst, couplePickSecond),
                          name: `${getParticipantById(couplePickFirst)?.name} & ${getParticipantById(couplePickSecond)?.name}`,
                          memberIds: [couplePickFirst, couplePickSecond],
                        }}
                        size="lg"
                        highlight
                      />
                      <p className="mt-3 font-display text-lg font-bold text-[#F8E7B0]">
                        {getParticipantById(couplePickFirst)?.name} &{' '}
                        {getParticipantById(couplePickSecond)?.name}
                      </p>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() =>
                          handleSelectNominee(
                            currentCategory.id,
                            buildDynamicCoupleId(couplePickFirst, couplePickSecond)
                          )
                        }
                        className="mt-3 inline-flex items-center gap-2 rounded-xl bg-gold-metallic px-5 py-2.5 text-sm font-semibold text-[#18120B] shadow-lg transition hover:brightness-105 cursor-pointer"
                      >
                        <Heart className="h-4 w-4 fill-current" />
                        Confirmar Voto neste Casal
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                  {eligiblePeople.map((person) => {
                    const isPicked =
                      couplePickFirst === person.id || couplePickSecond === person.id
                    return (
                      <button
                        key={person.id}
                        type="button"
                        onClick={() => handleToggleDynamicCoupleMember(person.id)}
                        className={`flex flex-col items-center rounded-xl p-2.5 text-center transition cursor-pointer ${
                          isPicked
                            ? 'border-2 border-[#F5DF98] bg-[#302415]'
                            : 'border border-white/10 bg-[#151118] hover:border-[#D4AF37]/50'
                        }`}
                      >
                        <ParticipantAvatar
                          participant={person}
                          size="sm"
                          highlight={isPicked}
                        />
                        <span className="mt-1.5 text-xs font-medium text-[#FBF7EE] truncate max-w-full">
                          {person.name}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Review & Seal Ballot Screen */
          <div className="gala-card rounded-3xl p-5 sm:p-8">
            <div className="text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#F5DF98]/50 bg-[#251C12]">
                <CheckCircle2 className="h-7 w-7 text-[#F3D478]" />
              </div>
              <h2 className="mt-3 font-display text-2xl sm:text-3xl font-bold text-gold-gradient">
                Revise Seu Envelope Secreto
              </h2>
              <p className="mt-2 text-sm text-[#CFC3B2]">
                {answeredCount === CATEGORIES.length
                  ? 'Todas as 25 categorias foram preenchidas! Confira suas escolhas e lacre seu voto.'
                  : `Ainda faltam ${CATEGORIES.length - answeredCount} categoria(s) para completar.`}
              </p>
            </div>

            <div className="mt-6 divide-y divide-white/8 rounded-2xl border border-[#D4AF37]/20 bg-[#110D14]/85 overflow-hidden">
              {CATEGORIES.map((cat, idx) => {
                const chosenId = votes[cat.id]
                const chosenPerson =
                  cat.kind === 'person' && chosenId ? getParticipantById(chosenId) : null
                const chosenCouple =
                  cat.kind === 'couple' && chosenId
                    ? parseDynamicCoupleId(chosenId, couples)
                    : null

                return (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                  >
                    <div className="min-w-0 flex items-center gap-2.5">
                      <span className="text-lg shrink-0">{cat.emoji}</span>
                      <div className="min-w-0">
                        <p className="font-medium text-[#FBF7EE] leading-snug">
                          {cat.order}. {cat.title}
                        </p>
                        {chosenPerson ? (
                          <p className="text-xs text-[#F3D478] font-medium">
                            Voto: {chosenPerson.name}
                          </p>
                        ) : chosenCouple ? (
                          <p className="text-xs text-[#F3D478] font-medium">
                            Voto: {chosenCouple.name}
                          </p>
                        ) : (
                          <p className="text-xs text-rose-300">Pendente</p>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setCurrentIndex(idx)
                        window.scrollTo({ top: 0, behavior: 'smooth' })
                      }}
                      className="shrink-0 rounded-lg border border-[#D4AF37]/30 bg-[#1D1721] px-3 py-1.5 text-xs font-medium text-[#F5DF98] transition hover:border-[#F3D478] cursor-pointer"
                    >
                      {chosenId ? 'Alterar' : 'Votar'}
                    </button>
                  </div>
                )
              })}
            </div>

            <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                disabled={sealing}
                onClick={handleSealBallot}
                className="gold-shimmer w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-2xl bg-gold-metallic px-8 py-4 text-base font-bold text-[#18120B] shadow-[0_0_32px_rgba(212,175,55,0.4)] transition hover:brightness-105 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
              >
                <Lock className="h-5 w-5" />
                {sealing
                  ? 'Lacrando envelope...'
                  : answeredCount === CATEGORIES.length
                    ? 'Lacrar Meu Envelope Secreto'
                    : `Completar ${CATEGORIES.length - answeredCount} pendente(s)`}
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Fixed Bottom Navigation Controls */}
      <div className="fixed bottom-0 inset-x-0 z-30 border-t border-[#D4AF37]/20 bg-[#0D0A0F]/95 px-4 pt-3 safe-bottom backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
          <button
            type="button"
            disabled={currentIndex === 0}
            onClick={() => {
              setCurrentIndex((i) => Math.max(0, i - 1))
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-[#E5DAC8] transition hover:bg-white/10 disabled:opacity-35 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            Anterior
          </button>

          {!isReviewStep ? (
            <button
              type="button"
              onClick={() => {
                setCurrentIndex((i) => Math.min(CATEGORIES.length, i + 1))
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gold-metallic px-5 py-2.5 text-sm font-bold text-[#18120B] shadow transition hover:brightness-105 cursor-pointer"
            >
              {currentIndex === CATEGORIES.length - 1 ? 'Revisar Votos' : 'Próxima'}
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSealBallot}
              disabled={sealing}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gold-metallic px-5 py-2.5 text-sm font-bold text-[#18120B] shadow transition hover:brightness-105 cursor-pointer"
            >
              <Lock className="h-4 w-4" />
              Finalizar e Lacrar
            </button>
          )}
        </div>
      </div>

      {/* Category Jump Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="flex h-full w-full max-w-sm flex-col border-l border-[#D4AF37]/25 bg-[#120E15] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <div>
                <h3 className="font-display text-lg font-bold text-[#F5DF98]">
                  Todas as Categorias
                </h3>
                <p className="text-xs text-[#A89B8B]">
                  {answeredCount} de {CATEGORIES.length} respondidas
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg p-1.5 text-[#CFC3B2] hover:bg-white/10 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-3 flex-1 overflow-y-auto space-y-1.5 pr-1">
              {CATEGORIES.map((cat, idx) => {
                const isDone = Boolean(votes[cat.id])
                const isCurrent = currentIndex === idx
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setCurrentIndex(idx)
                      setDrawerOpen(false)
                      window.scrollTo({ top: 0, behavior: 'smooth' })
                    }}
                    className={`flex w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs sm:text-sm transition cursor-pointer ${
                      isCurrent
                        ? 'border border-[#F5DF98] bg-[#2D2214] text-[#FBF7EE]'
                        : isDone
                          ? 'border border-emerald-500/20 bg-emerald-950/20 text-[#E5DAC8] hover:border-[#D4AF37]/40'
                          : 'border border-white/5 bg-white/[0.03] text-[#B5A796] hover:border-[#D4AF37]/30'
                    }`}
                  >
                    <span className="truncate">
                      {cat.emoji} {cat.order}. {cat.title}
                    </span>
                    {isDone ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    ) : (
                      <span className="h-2 w-2 shrink-0 rounded-full bg-white/20" />
                    )}
                  </button>
                )
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                setCurrentIndex(CATEGORIES.length)
                setDrawerOpen(false)
              }}
              className="mt-4 w-full rounded-xl bg-gold-metallic py-3 text-sm font-bold text-[#18120B] cursor-pointer"
            >
              Ir para Revisão e Lacrar
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
