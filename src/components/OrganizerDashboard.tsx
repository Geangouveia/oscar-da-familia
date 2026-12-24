import { useCallback, useEffect, useState } from 'react'
import QRCode from 'qrcode'
import {
  ArrowLeft,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Dices,
  Eye,
  EyeOff,
  Heart,
  Image as ImageIcon,
  Lock,
  Music,
  Pause,
  Play,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  Share2,
  ShieldAlert,
  Square,
  Trash2,
  Tv,
  Unlock,
  Upload,
  Users,
  Volume2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react'
import {
  CATEGORIES,
  PARTICIPANTS,
  buildDynamicCoupleId,
  getParticipantById,
  parseDynamicCoupleId,
  type CoupleNominee,
} from '../data/oscarData'
import {
  DEFAULT_VOTING_SCHEDULE,
  fetchOrganizerResults,
  getBackendMode,
  resetAllVotes,
  resetVoter,
  saveCouples,
  saveVotingSchedule,
  seedDemoVotesLocal,
  type NomineeTally,
  type VoterProgress,
  type VotingSchedule,
  type VotingScheduleMode,
} from '../services/voteService'
import { AUDIO_SLOTS, type AudioSlotId } from '../utils/audioStore'
import { soundEngine, type AudioEngineSnapshot } from '../utils/soundEffects'
import { CoupleAvatar, ParticipantAvatar } from './ParticipantAvatar'

interface OrganizerDashboardProps {
  pin: string
  progressMap: Record<string, VoterProgress>
  couples: CoupleNominee[]
  votingSchedule: VotingSchedule
  onRefreshAll: () => Promise<void>
  onOpenCeremony: () => void
  onBack: () => void
}

type TabId = 'live' | 'results' | 'music' | 'settings'

export function OrganizerDashboard({
  pin,
  progressMap,
  couples,
  votingSchedule,
  onRefreshAll,
  onOpenCeremony,
  onBack,
}: OrganizerDashboardProps) {
  const [activeTab, setActiveTab] = useState<TabId>('live')
  const [spoilerShield, setSpoilerShield] = useState(true)
  const [tally, setTally] = useState<Record<string, NomineeTally[]>>({})
  const [totalVotes, setTotalVotes] = useState(0)
  const [loadingResults, setLoadingResults] = useState(false)
  const [actionMsg, setActionMsg] = useState<string | null>(null)
  const [copiedSummary, setCopiedSummary] = useState(false)
  const [confirmResetAll, setConfirmResetAll] = useState(false)
  const [qrOpen, setQrOpen] = useState(false)
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null)
  const [copiedLink, setCopiedLink] = useState(false)
  const [audioSnap, setAudioSnap] = useState<AudioEngineSnapshot>(() =>
    soundEngine.getSnapshot()
  )

  useEffect(() => {
    return soundEngine.subscribe(setAudioSnap)
  }, [])

  const handleUploadTrack = async (slotId: AudioSlotId, file: File | undefined) => {
    if (!file) return
    await soundEngine.setCustomTrack(slotId, file)
    notify(`Música "${file.name}" carregada com sucesso!`)
  }

  const handleClearTrack = async (slotId: AudioSlotId) => {
    await soundEngine.clearCustomTrack(slotId)
    notify('Áudio restaurado para o padrão do app.')
  }

  const votingUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : ''

  useEffect(() => {
    if (!qrOpen || !votingUrl) return
    void QRCode.toDataURL(votingUrl, {
      width: 340,
      margin: 2,
      color: { dark: '#120D08', light: '#FFF9E8' },
    }).then(setQrDataUrl)
  }, [qrOpen, votingUrl])

  const handleCopyInviteLink = async () => {
    try {
      await navigator.clipboard.writeText(votingUrl)
      setCopiedLink(true)
      window.setTimeout(() => setCopiedLink(false), 2200)
    } catch {
      notify('Não foi possível copiar o link.')
    }
  }

  const handleShareWhatsAppInvite = () => {
    const text = encodeURIComponent(
      `🏆🎄 *OSCAR DA FAMÍLIA GOMES — NATAL 2026!* 🎄🏆\n\nA votação secreta abre em 24/12 às 19:30! Entre no link abaixo, escolha seu nome e vote nas 25 categorias (autovoto bloqueado 😄):\n\n👉 ${votingUrl}`
    )
    window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer')
  }

  // Couple form state
  const [coupleA, setCoupleA] = useState<string>('')
  const [coupleB, setCoupleB] = useState<string>('')
  const [coupleLabel, setCoupleLabel] = useState<string>('')
  const [savingCouples, setSavingCouples] = useState(false)
  const [savingSchedule, setSavingSchedule] = useState(false)

  const handleSetScheduleMode = async (mode: VotingScheduleMode) => {
    setSavingSchedule(true)
    const res = await saveVotingSchedule(
      pin,
      mode,
      votingSchedule.opensAt || DEFAULT_VOTING_SCHEDULE.opensAt
    )
    setSavingSchedule(false)
    if (res.ok) {
      await onRefreshAll()
      const msgMap: Record<VotingScheduleMode, string> = {
        scheduled: 'Urna agendada para abrir automaticamente em 24/12/2026 às 19:30!',
        open: 'Urna LIBERADA AGORA em todos os celulares!',
        closed: 'Urna ENCERRADA! Ninguém mais pode alterar votos.',
      }
      notify(msgMap[mode])
    } else {
      notify(res.error || 'Erro ao alterar o horário da urna.')
    }
  }

  const backendMode = getBackendMode()
  const maxPossibleVotes = PARTICIPANTS.length * CATEGORIES.length
  const completedVoters = PARTICIPANTS.filter((p) => progressMap[p.id]?.completed).length
  const votesFromProgress = Object.values(progressMap).reduce(
    (sum, p) => sum + p.votesCount,
    0
  )
  const effectiveTotalVotes = Math.max(totalVotes, votesFromProgress)
  const overallPercent = Math.min(
    100,
    Math.round((effectiveTotalVotes / maxPossibleVotes) * 100)
  )

  const loadTally = useCallback(async () => {
    setLoadingResults(true)
    const res = await fetchOrganizerResults(pin)
    if (res.ok) {
      setTally(res.tally)
      setTotalVotes(res.totalVotes)
    }
    setLoadingResults(false)
  }, [pin])

  useEffect(() => {
    void loadTally()
  }, [loadTally, progressMap])

  const notify = (msg: string) => {
    setActionMsg(msg)
    window.setTimeout(() => setActionMsg(null), 3200)
  }

  const handleResetVoter = async (voterId: string, name: string, clearVotes: boolean) => {
    const res = await resetVoter(pin, voterId, clearVotes)
    if (res.ok) {
      await onRefreshAll()
      await loadTally()
      notify(
        clearVotes
          ? `Votos de ${name} foram apagados. Já pode votar do zero!`
          : `Sessão de ${name} liberada para continuar em outro celular.`
      )
    } else {
      notify(res.error || 'Erro ao atualizar participante.')
    }
  }

  const handleResetAll = async () => {
    const res = await resetAllVotes(pin)
    setConfirmResetAll(false)
    if (res.ok) {
      await onRefreshAll()
      await loadTally()
      notify('Urna zerada com sucesso! Pronta para a votação oficial.')
    }
  }

  const handleSeedDemo = async () => {
    const res = await seedDemoVotesLocal(pin)
    if (res.ok) {
      await onRefreshAll()
      await loadTally()
      notify('Votos de demonstração gerados para os 16 participantes! Teste o Telão agora.')
    }
  }

  const handleAddCouple = async () => {
    if (!coupleA || !coupleB || coupleA === coupleB) return
    const pA = getParticipantById(coupleA)
    const pB = getParticipantById(coupleB)
    if (!pA || !pB) return

    const id = buildDynamicCoupleId(coupleA, coupleB)
    if (couples.some((c) => c.id === id)) {
      notify('Esse casal já está cadastrado!')
      return
    }

    const nextCouples: CoupleNominee[] = [
      ...couples,
      {
        id,
        name: coupleLabel.trim() || `${pA.name} & ${pB.name}`,
        memberIds: [coupleA, coupleB],
      },
    ]

    setSavingCouples(true)
    const res = await saveCouples(pin, nextCouples)
    setSavingCouples(false)
    if (res.ok) {
      setCoupleA('')
      setCoupleB('')
      setCoupleLabel('')
      await onRefreshAll()
      notify('Casal adicionado e sincronizado com todos os celulares!')
    } else {
      notify(res.error || 'Erro ao salvar casal.')
    }
  }

  const handleRemoveCouple = async (coupleId: string) => {
    const nextCouples = couples.filter((c) => c.id !== coupleId)
    setSavingCouples(true)
    const res = await saveCouples(pin, nextCouples)
    setSavingCouples(false)
    if (res.ok) {
      await onRefreshAll()
      notify('Casal removido da lista.')
    }
  }

  const resolveNomineeName = (categoryKind: 'person' | 'couple', nomineeId: string) => {
    if (categoryKind === 'couple') {
      return parseDynamicCoupleId(nomineeId, couples)?.name ?? nomineeId
    }
    return getParticipantById(nomineeId)?.name ?? nomineeId
  }

  const handleCopyWhatsAppSummary = async () => {
    const lines = [
      '🏆 *OSCAR DA FAMÍLIA GOMES — VENCEDORES DO NATAL 2026* 🎄✨',
      '',
    ]

    for (const cat of CATEGORIES) {
      const catTally = tally[cat.id] || []
      if (catTally.length === 0) {
        lines.push(`${cat.emoji} *${cat.title}:* Sem votos`)
        continue
      }
      const topScore = catTally[0].votes
      const winners = catTally
        .filter((item) => item.votes === topScore)
        .map((item) => resolveNomineeName(cat.kind, item.nomineeId))
      const tieTag = winners.length > 1 ? ' (Empate!)' : ''
      lines.push(
        `${cat.emoji} *${cat.title}:* ${winners.join(' & ')}${tieTag} — ${topScore} voto(s)`
      )
    }

    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      setCopiedSummary(true)
      window.setTimeout(() => setCopiedSummary(false), 2400)
    } catch {
      notify('Não foi possível copiar automaticamente.')
    }
  }

  return (
    <div className="min-h-dvh gala-backdrop flex flex-col">
      <div className="h-[3px] w-full bg-gold-metallic" />

      {/* Top Header */}
      <header className="border-b border-[#D4AF37]/20 bg-[#0D0A0F]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="rounded-xl border border-white/15 bg-white/5 p-2 text-[#D8CBB8] transition hover:border-[#D4AF37]/50 hover:text-[#F5DF98] cursor-pointer"
              title="Voltar"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <Crown className="h-4 w-4 text-[#D4AF37]" />
                <h1 className="font-display text-lg sm:text-xl font-bold text-gold-gradient">
                  Painel do Organizador
                </h1>
              </div>
              <p className="text-xs text-[#A89B8B] flex items-center gap-1.5 mt-0.5">
                {backendMode === 'supabase' ? (
                  <>
                    <Wifi className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="text-emerald-300">
                      Conectado ao Supabase • Atualização em tempo real
                    </span>
                  </>
                ) : (
                  <>
                    <WifiOff className="h-3.5 w-3.5 text-amber-400" />
                    <span className="text-amber-200">
                      Modo Local (este navegador) — configure o Supabase para sincronizar
                      celulares
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setQrOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/35 bg-[#1B151D] px-3 py-2 text-xs font-semibold text-[#F5DF98] transition hover:border-[#F5DF98] cursor-pointer"
            >
              <QrCode className="h-3.5 w-3.5" />
              QR Code / Convidar
            </button>

            <button
              type="button"
              onClick={() => {
                void onRefreshAll()
                void loadTally()
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-[#E5DAC8] transition hover:bg-white/10 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingResults ? 'animate-spin' : ''}`} />
              Atualizar
            </button>

            <button
              type="button"
              onClick={onOpenCeremony}
              className="gold-shimmer inline-flex items-center gap-2 rounded-xl bg-gold-metallic px-4 py-2 text-xs sm:text-sm font-bold text-[#18120B] shadow-lg transition hover:brightness-105 cursor-pointer"
            >
              <Tv className="h-4 w-4" />
              Abrir Telão da Cerimônia
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        {actionMsg && (
          <div className="mb-5 rounded-2xl border border-[#D4AF37]/45 bg-[#261D12] px-4 py-3 text-sm text-[#F8E7B0] shadow-lg">
            {actionMsg}
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <div className="gala-card rounded-2xl p-5">
            <p className="text-xs uppercase tracking-[0.16em] text-[#A89B8B]">
              Envelopes Lacrados
            </p>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="font-display text-3xl font-bold text-[#F5DF98]">
                {completedVoters} / {PARTICIPANTS.length}
              </span>
              <span className="text-xs text-emerald-300 font-medium">
                {Math.round((completedVoters / PARTICIPANTS.length) * 100)}% concluído
              </span>
            </div>
            <div className="mt-3 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-emerald-400 transition-all duration-500"
                style={{ width: `${(completedVoters / PARTICIPANTS.length) * 100}%` }}
              />
            </div>
          </div>

          <div className="gala-card rounded-2xl p-5">
            <p className="text-xs uppercase tracking-[0.16em] text-[#A89B8B]">
              Votos Computados Ao Vivo
            </p>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="font-display text-3xl font-bold text-[#FBF7EE]">
                {effectiveTotalVotes}
              </span>
              <span className="text-xs text-[#D4AF37]">
                de {maxPossibleVotes} possíveis ({overallPercent}%)
              </span>
            </div>
            <div className="mt-3 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-gold-metallic transition-all duration-500"
                style={{ width: `${overallPercent}%` }}
              />
            </div>
          </div>

          <div className="gala-card rounded-2xl p-5 flex flex-col justify-between">
            <p className="text-xs uppercase tracking-[0.16em] text-[#A89B8B]">
              Casais Oficiais Cadastrados
            </p>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="font-display text-3xl font-bold text-[#FBF7EE]">
                {couples.length}
              </span>
              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                className="text-xs font-medium text-[#F3D478] underline underline-offset-2 cursor-pointer"
              >
                {couples.length === 0 ? 'Cadastrar casais →' : 'Gerenciar →'}
              </button>
            </div>
            <p className="mt-2 text-xs text-[#9E9180]">
              {couples.length === 0
                ? 'Modo livre ativo (votantes montam o casal)'
                : 'Cards oficiais de casal ativos na votação'}
            </p>
          </div>
        </div>

        {/* Live Voting Schedule Control Bar (24/12 19:30 / Open Now / Closed) */}
        <div className="gala-card rounded-2xl p-4 sm:p-5 mb-6 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 border-[#D4AF37]/35">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/40 bg-[#261D12] text-[#F5DF98]">
              <CalendarClock className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-sm sm:text-base font-bold text-[#F5DF98]">
                Controle de Abertura da Urna (Todos os Celulares)
              </p>
              <p className="text-xs text-[#BFB3A2] mt-0.5">
                {votingSchedule.mode === 'scheduled'
                  ? '⏰ Agendada: libera automaticamente em 24/12/2026 às 19:30 (Horário de Brasília).'
                  : votingSchedule.mode === 'open'
                    ? '🔓 Aberta manualmente: toda a família já pode votar agora.'
                    : '🔒 Encerrada: votações travadas para a cerimônia no telão.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={savingSchedule}
              onClick={() => void handleSetScheduleMode('scheduled')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                votingSchedule.mode === 'scheduled'
                  ? 'bg-gold-metallic text-[#18120B] shadow'
                  : 'border border-white/15 bg-white/5 text-[#D8CBB8] hover:border-[#D4AF37]/50'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              Agendada (24/12 • 19:30)
            </button>

            <button
              type="button"
              disabled={savingSchedule}
              onClick={() => void handleSetScheduleMode('open')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                votingSchedule.mode === 'open'
                  ? 'bg-emerald-600 text-white shadow'
                  : 'border border-emerald-500/35 bg-emerald-950/35 text-emerald-200 hover:bg-emerald-900/50'
              }`}
            >
              <Unlock className="h-3.5 w-3.5" />
              Liberar Agora
            </button>

            <button
              type="button"
              disabled={savingSchedule}
              onClick={() => void handleSetScheduleMode('closed')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                votingSchedule.mode === 'closed'
                  ? 'bg-rose-600 text-white shadow'
                  : 'border border-rose-500/35 bg-rose-950/35 text-rose-200 hover:bg-rose-900/50'
              }`}
            >
              <Lock className="h-3.5 w-3.5" />
              Encerrar Urna
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mb-6 flex flex-wrap gap-2 border-b border-white/10 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab('live')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition cursor-pointer ${
              activeTab === 'live'
                ? 'bg-gold-metallic text-[#18120B]'
                : 'border border-white/10 bg-white/5 text-[#CFC3B2] hover:border-[#D4AF37]/40'
            }`}
          >
            <Users className="h-4 w-4" />
            Progresso da Família (Sem Spoiler)
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('results')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition cursor-pointer ${
              activeTab === 'results'
                ? 'bg-gold-metallic text-[#18120B]'
                : 'border border-white/10 bg-white/5 text-[#CFC3B2] hover:border-[#D4AF37]/40'
            }`}
          >
            <Crown className="h-4 w-4" />
            Apuração por Categoria
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('music')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition cursor-pointer ${
              activeTab === 'music'
                ? 'bg-gold-metallic text-[#18120B]'
                : 'border border-white/10 bg-white/5 text-[#CFC3B2] hover:border-[#D4AF37]/40'
            }`}
          >
            <Music className="h-4 w-4" />
            DJ & Músicas Reais
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition cursor-pointer ${
              activeTab === 'settings'
                ? 'bg-gold-metallic text-[#18120B]'
                : 'border border-white/10 bg-white/5 text-[#CFC3B2] hover:border-[#D4AF37]/40'
            }`}
          >
            <Heart className="h-4 w-4" />
            Casais, Fotos & Urna
          </button>
        </div>

        {/* TAB 1: Live Progress */}
        {activeTab === 'live' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {PARTICIPANTS.map((person) => {
              const prog = progressMap[person.id]
              const count = prog?.votesCount ?? 0
              const done = Boolean(prog?.completed)
              const pct = Math.round((count / CATEGORIES.length) * 100)

              return (
                <div key={person.id} className="gala-card rounded-2xl p-4 flex flex-col">
                  <div className="flex items-center gap-3">
                    <ParticipantAvatar participant={person} size="sm" highlight={done} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-sm text-[#FBF7EE]">
                        {person.name}
                      </p>
                      {done ? (
                        <p className="text-xs text-emerald-300 flex items-center gap-1">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Envelope lacrado
                        </p>
                      ) : count > 0 ? (
                        <p className="text-xs text-amber-200 flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          Votando ({count}/{CATEGORIES.length})
                        </p>
                      ) : (
                        <p className="text-xs text-[#8E8172]">Aguardando entrar</p>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-500 ${
                        done ? 'bg-emerald-400' : 'bg-gold-metallic'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  {(count > 0 || done) && (
                    <div className="mt-3 flex items-center gap-1.5 pt-2 border-t border-white/8">
                      <button
                        type="button"
                        onClick={() => handleResetVoter(person.id, person.name, false)}
                        className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1.5 text-[11px] font-medium text-[#D8CBB8] hover:border-[#D4AF37]/45 hover:text-[#F5DF98] cursor-pointer"
                        title="Libera a pessoa para continuar em outro celular sem apagar os votos"
                      >
                        <Unlock className="h-3 w-3" />
                        Trocar celular
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResetVoter(person.id, person.name, true)}
                        className="inline-flex items-center justify-center gap-1 rounded-lg border border-rose-500/25 bg-rose-950/30 px-2.5 py-1.5 text-[11px] font-medium text-rose-200 hover:bg-rose-900/50 cursor-pointer"
                        title="Apaga todos os votos deste participante"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Zerar
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {/* TAB 2: Results with Spoiler Shield */}
        {activeTab === 'results' && (
          <div>
            <div className="gala-card rounded-2xl p-4 sm:p-5 mb-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#F5DF98]">
                  Escudo Anti-Spoiler
                </h2>
                <p className="text-xs sm:text-sm text-[#BFB3A2]">
                  {spoilerShield
                    ? 'Ativado — os vencedores ficam ocultos aqui para você também se surpreender no Telão!'
                    : 'Resultados revelados abaixo. Os votos individuais continuam 100% secretos.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSpoilerShield((s) => !s)}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#D4AF37]/40 bg-[#221A14] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#F5DF98] transition hover:border-[#F5DF98] cursor-pointer"
                >
                  {spoilerShield ? (
                    <>
                      <Eye className="h-4 w-4" />
                      Revelar Apuração
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-4 w-4" />
                      Ocultar (Sem Spoiler)
                    </>
                  )}
                </button>

                {!spoilerShield && (
                  <button
                    type="button"
                    onClick={handleCopyWhatsAppSummary}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600/90 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white transition hover:bg-emerald-500 cursor-pointer"
                  >
                    {copiedSummary ? (
                      <>
                        <Check className="h-4 w-4" />
                        Copiado!
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" />
                        Copiar p/ WhatsApp
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

            {spoilerShield ? (
              <div className="gala-card rounded-3xl p-10 text-center">
                <EyeOff className="mx-auto h-12 w-12 text-[#D4AF37]/70" />
                <h3 className="mt-4 font-display text-xl font-bold text-[#FBF7EE]">
                  Resultados Protegidos
                </h3>
                <p className="mx-auto mt-2 max-w-md text-sm text-[#B5A796]">
                  Você já pode abrir o <strong>Telão da Cerimônia</strong> direto sem ver
                  nenhum spoiler aqui antes da hora!
                </p>
                <button
                  type="button"
                  onClick={onOpenCeremony}
                  className="mt-6 inline-flex items-center gap-2 rounded-xl bg-gold-metallic px-6 py-3 text-sm font-bold text-[#18120B] shadow-lg cursor-pointer"
                >
                  <Tv className="h-4 w-4" />
                  Ir para o Telão da Cerimônia
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {CATEGORIES.map((cat) => {
                  const list = tally[cat.id] || []
                  const totalCatVotes = list.reduce((sum, item) => sum + item.votes, 0)
                  const topVotes = list[0]?.votes ?? 0
                  const tiedWinners = list.filter(
                    (i) => topVotes > 0 && i.votes === topVotes
                  )

                  return (
                    <div key={cat.id} className="gala-card rounded-2xl p-4 sm:p-5">
                      <div className="flex items-start justify-between gap-2 mb-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xl">{cat.emoji}</span>
                          <h3 className="font-semibold text-sm sm:text-base text-[#FBF7EE] truncate">
                            {cat.order}. {cat.title}
                          </h3>
                        </div>
                        <span className="shrink-0 rounded-full bg-white/5 px-2.5 py-0.5 text-[11px] text-[#B5A796]">
                          {totalCatVotes} voto(s)
                        </span>
                      </div>

                      {list.length === 0 ? (
                        <p className="text-xs text-[#8E8172] py-3">
                          Nenhum voto registrado nesta categoria ainda.
                        </p>
                      ) : (
                        <div className="space-y-2.5">
                          {list.slice(0, 4).map((entry, idx) => {
                            const pct =
                              totalCatVotes > 0
                                ? Math.round((entry.votes / totalCatVotes) * 100)
                                : 0
                            const isWinner = entry.votes === topVotes
                            const person =
                              cat.kind === 'person'
                                ? getParticipantById(entry.nomineeId)
                                : null
                            const couple =
                              cat.kind === 'couple'
                                ? parseDynamicCoupleId(entry.nomineeId, couples)
                                : null

                            return (
                              <div key={entry.nomineeId} className="space-y-1">
                                <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                                  <div className="flex items-center gap-2 min-w-0">
                                    {person ? (
                                      <ParticipantAvatar
                                        participant={person}
                                        size="xs"
                                        highlight={isWinner}
                                      />
                                    ) : couple ? (
                                      <CoupleAvatar couple={couple} size="sm" highlight={isWinner} />
                                    ) : null}
                                    <span
                                      className={`truncate font-medium ${
                                        isWinner ? 'text-[#F8E7B0]' : 'text-[#D6C9B6]'
                                      }`}
                                    >
                                      {idx === 0 && tiedWinners.length === 1 ? '🏆 ' : ''}
                                      {isWinner && tiedWinners.length > 1 ? '⚡ ' : ''}
                                      {resolveNomineeName(cat.kind, entry.nomineeId)}
                                    </span>
                                  </div>
                                  <span className="shrink-0 text-xs text-[#C4B7A4]">
                                    {entry.votes} ({pct}%)
                                  </span>
                                </div>
                                <div className="h-1.5 w-full rounded-full bg-white/8 overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${
                                      isWinner ? 'bg-gold-metallic' : 'bg-[#8B1A2B]/80'
                                    }`}
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: DJ & Real Music Mixer */}
        {activeTab === 'music' && (
          <div className="space-y-6">
            {/* Master Volume & Ducking Card */}
            <section className="gala-card rounded-3xl p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Music className="h-5 w-5 text-[#F3D478]" />
                    <h2 className="font-display text-xl font-bold text-[#F5DF98]">
                      Trilha Sonora Real & Mesa de DJ
                    </h2>
                  </div>
                  <p className="mt-1 text-xs sm:text-sm text-[#B5A796]">
                    O app já vem com <strong>12 faixas reais em MP3</strong> (Jazz de Gala,
                    Bossa Nova, Zoeira &amp; Fofoca, Groove Festa, Alegria, Swing, Elevador
                    Zen, Natal Romântico, Cinema Épico, Natal Orquestrado, Fanfarra Real e
                    Orquestra de Discurso). <strong>A música muda sozinha a cada prêmio</strong>{' '}
                    com crossfade suave e auto-ducking! Você também pode trocar qualquer
                    faixa por um MP3 do seu computador abaixo.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.stopBgm()
                    soundEngine.stopActiveSfx()
                    soundEngine.stopDrumroll()
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-950/40 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-900/50 cursor-pointer"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  Parar Todos os Sons
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-[#D4AF37]/25 bg-[#120E15] p-4">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#F5DF98] mb-2">
                    <span className="inline-flex items-center gap-1.5">
                      <Volume2 className="h-4 w-4 text-[#D4AF37]" />
                      Volume da Música de Fundo (Trilha)
                    </span>
                    <span>{Math.round(audioSnap.bgmVolume * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(audioSnap.bgmVolume * 100)}
                    onChange={(e) => soundEngine.setBgmVolume(Number(e.target.value) / 100)}
                    className="w-full accent-[#D4AF37] cursor-pointer"
                  />
                </div>

                <div className="rounded-2xl border border-[#D4AF37]/25 bg-[#120E15] p-4">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#F5DF98] mb-2">
                    <span className="inline-flex items-center gap-1.5">
                      <Volume2 className="h-4 w-4 text-[#D4AF37]" />
                      Volume dos Efeitos / Fanfarra
                    </span>
                    <span>{Math.round(audioSnap.sfxVolume * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(audioSnap.sfxVolume * 100)}
                    onChange={(e) => soundEngine.setSfxVolume(Number(e.target.value) / 100)}
                    className="w-full accent-[#D4AF37] cursor-pointer"
                  />
                </div>
              </div>
            </section>

            {/* Audio Slots List */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {AUDIO_SLOTS.map((slot) => {
                const customName = audioSnap.customTracks[slot.id]
                const isBgmPlayingThis =
                  audioSnap.bgmPlaying && audioSnap.currentBgm === slot.id

                return (
                  <div
                    key={slot.id}
                    className={`gala-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 ${
                      isBgmPlayingThis ? 'border-[#F5DF98]/70 shadow-[0_0_25px_rgba(212,175,55,0.22)]' : ''
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="inline-block rounded-full border border-[#D4AF37]/30 bg-[#1F1824] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#F3D478] mb-1.5">
                            {slot.category === 'bgm' ? 'Trilha de Fundo' : 'Efeito / Momento'}
                          </span>
                          <h3 className="font-semibold text-sm sm:text-base text-[#FBF7EE]">
                            {slot.label}
                          </h3>
                        </div>

                        {customName ? (
                          <span className="shrink-0 rounded-full border border-emerald-400/40 bg-emerald-950/60 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-200">
                            ⭐ Personalizado
                          </span>
                        ) : slot.defaultFile ? (
                          <span className="shrink-0 rounded-full border border-[#D4AF37]/40 bg-[#2C2214] px-2.5 py-0.5 text-[10px] font-semibold text-[#F5DF98]">
                            🎵 MP3 Real
                          </span>
                        ) : (
                          <span className="shrink-0 rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[10px] text-[#B5A796]">
                            🎹 Sintetizado
                          </span>
                        )}
                      </div>

                      <p className="mt-1 text-xs text-[#A89B8B]">{slot.description}</p>

                      {customName ? (
                        <p className="mt-2 truncate text-xs text-emerald-300 font-medium">
                          Arquivo ativo: {customName}
                        </p>
                      ) : slot.credit ? (
                        <p className="mt-2 truncate text-[11px] text-[#CBBCA6]">
                          Faixa atual: {slot.credit}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-white/8">
                      <button
                        type="button"
                        onClick={() => void soundEngine.previewSlot(slot.id)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                          isBgmPlayingThis
                            ? 'bg-emerald-600 text-white'
                            : 'bg-gold-metallic text-[#18120B] hover:brightness-105'
                        }`}
                      >
                        {isBgmPlayingThis ? (
                          <>
                            <Pause className="h-3.5 w-3.5" />
                            Pausar
                          </>
                        ) : (
                          <>
                            <Play className="h-3.5 w-3.5 fill-current" />
                            Testar
                          </>
                        )}
                      </button>

                      <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/35 bg-[#1B151D] px-3 py-2 text-xs font-medium text-[#F5DF98] hover:border-[#F5DF98] cursor-pointer">
                        <Upload className="h-3.5 w-3.5" />
                        Trocar MP3
                        <input
                          type="file"
                          accept="audio/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0]
                            void handleUploadTrack(slot.id, f)
                            e.target.value = ''
                          }}
                        />
                      </label>

                      {customName && (
                        <button
                          type="button"
                          onClick={() => void handleClearTrack(slot.id)}
                          className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-2.5 py-2 text-xs text-[#CFC3B2] hover:bg-white/10 cursor-pointer"
                          title="Voltar ao áudio padrão"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Padrão
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* TAB 4: Couples, Photos Checklist & Reset Controls */}
        {activeTab === 'settings' && (
          <div className="space-y-6">
            {/* Couples Manager */}
            <section className="gala-card rounded-3xl p-5 sm:p-6">
              <div className="flex items-center gap-2 mb-1">
                <Heart className="h-5 w-5 text-[#F3D478]" />
                <h2 className="font-display text-xl font-bold text-[#F5DF98]">
                  Casais Concorrentes — "Casal do Ano"
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-[#B5A796] mb-5">
                Cadastre os casais oficiais abaixo (ou envie no chat para fixarmos no código).
                As mudanças aparecem na hora na votação de todos os celulares!
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 mb-5">
                <select
                  value={coupleA}
                  onChange={(e) => setCoupleA(e.target.value)}
                  className="rounded-xl border border-[#D4AF37]/30 bg-[#120E15] px-3 py-2.5 text-base sm:text-sm text-[#FBF7EE] outline-none focus:border-[#F5DF98]"
                >
                  <option value="">Pessoa 1...</option>
                  {PARTICIPANTS.map((p) => (
                    <option key={p.id} value={p.id} disabled={p.id === coupleB}>
                      {p.name}
                    </option>
                  ))}
                </select>

                <select
                  value={coupleB}
                  onChange={(e) => setCoupleB(e.target.value)}
                  className="rounded-xl border border-[#D4AF37]/30 bg-[#120E15] px-3 py-2.5 text-base sm:text-sm text-[#FBF7EE] outline-none focus:border-[#F5DF98]"
                >
                  <option value="">Pessoa 2...</option>
                  {PARTICIPANTS.map((p) => (
                    <option key={p.id} value={p.id} disabled={p.id === coupleA}>
                      {p.name}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  value={coupleLabel}
                  onChange={(e) => setCoupleLabel(e.target.value)}
                  placeholder="Nome do casal (opcional)"
                  className="rounded-xl border border-[#D4AF37]/30 bg-[#120E15] px-3 py-2.5 text-base sm:text-sm text-[#FBF7EE] outline-none focus:border-[#F5DF98]"
                />

                <button
                  type="button"
                  disabled={!coupleA || !coupleB || coupleA === coupleB || savingCouples}
                  onClick={handleAddCouple}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gold-metallic px-4 py-2.5 text-sm font-bold text-[#18120B] transition hover:brightness-105 disabled:opacity-45 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  Adicionar Casal
                </button>
              </div>

              {couples.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-[#D4AF37]/25 bg-white/[0.02] p-4 text-center text-xs text-[#A89B8B]">
                  Nenhum casal oficial cadastrado ainda. Enquanto a lista estiver vazia, os
                  votantes podem escolher livremente 2 pessoas na categoria "Casal do ano".
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {couples.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-[#D4AF37]/25 bg-[#141018] p-3.5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <CoupleAvatar couple={c} size="sm" highlight />
                        <span className="truncate font-semibold text-sm text-[#FBF7EE]">
                          {c.name}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveCouple(c.id)}
                        className="rounded-lg p-1.5 text-rose-300 hover:bg-rose-950/60 cursor-pointer"
                        title="Remover casal"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Photos Preview Checklist */}
            <section className="gala-card rounded-3xl p-5 sm:p-6">
              <div className="flex items-center gap-2 mb-1">
                <ImageIcon className="h-5 w-5 text-[#F3D478]" />
                <h2 className="font-display text-xl font-bold text-[#F5DF98]">
                  Galeria de Fotos dos {PARTICIPANTS.length} Participantes
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-[#B5A796] mb-5">
                Coloque as fotos na pasta <code className="text-[#F5DF98]">public/fotos/</code>{' '}
                (ou envie no chat) usando os nomes abaixo. Sem foto, o app exibe um retrato
                dourado elegante com as iniciais.
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
                {PARTICIPANTS.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-col items-center rounded-xl border border-white/8 bg-[#120E15] p-2.5 text-center"
                  >
                    <ParticipantAvatar participant={p} size="sm" />
                    <span className="mt-2 text-xs font-medium text-[#FBF7EE] truncate max-w-full">
                      {p.name}
                    </span>
                    <span className="text-[10px] text-[#8E8172] truncate max-w-full">
                      {p.id}.jpg
                    </span>
                  </div>
                ))}
              </div>
            </section>

            {/* Test & Danger Zone */}
            <section className="gala-card rounded-3xl p-5 sm:p-6 border-rose-500/25">
              <div className="flex items-center gap-2 mb-1">
                <ShieldAlert className="h-5 w-5 text-amber-300" />
                <h2 className="font-display text-xl font-bold text-[#FBF7EE]">
                  Testes & Manutenção da Urna
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-[#B5A796] mb-5">
                Use as ações abaixo para testar o telão antes da festa ou zerar tudo antes de
                mandar o link oficial para a família.
              </p>

              <div className="flex flex-wrap items-center gap-3">
                {backendMode === 'local' && (
                  <button
                    type="button"
                    onClick={handleSeedDemo}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#D4AF37]/40 bg-[#261D12] px-4 py-2.5 text-sm font-semibold text-[#F5DF98] transition hover:border-[#F5DF98] cursor-pointer"
                  >
                    <Dices className="h-4 w-4" />
                    Simular {PARTICIPANTS.length} Votos de Teste (Preview do Telão)
                  </button>
                )}

                {!confirmResetAll ? (
                  <button
                    type="button"
                    onClick={() => setConfirmResetAll(true)}
                    className="inline-flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-2.5 text-sm font-semibold text-rose-200 transition hover:bg-rose-900/60 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                    Zerar Toda a Votação
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-rose-500 bg-rose-950/80 px-4 py-2.5">
                    <span className="text-xs font-semibold text-rose-100">
                      Tem certeza? Isso apaga todos os votos!
                    </span>
                    <button
                      type="button"
                      onClick={handleResetAll}
                      className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-500 cursor-pointer"
                    >
                      Sim, zerar tudo
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmResetAll(false)}
                      className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20 cursor-pointer"
                    >
                      Cancelar
                    </button>
                  </div>
                )}
              </div>
            </section>
          </div>
        )}
      </main>

      {/* QR Code & WhatsApp Family Invite Modal */}
      {qrOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setQrOpen(false)}
        >
          <div
            className="gala-card w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl p-5 sm:p-7 text-center shadow-2xl border-[#F5DF98]/45"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#D4AF37]">
                <QrCode className="h-4 w-4" />
                Convite da Votação
              </span>
              <button
                type="button"
                onClick={() => setQrOpen(false)}
                className="rounded-lg p-1.5 text-[#CFC3B2] hover:bg-white/10 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <h3 className="font-display text-2xl font-bold text-gold-gradient">
              Aponte a Câmera e Vote!
            </h3>
            <p className="mt-1.5 text-xs sm:text-sm text-[#BFB3A2]">
              Projete este QR Code na TV ou envie o link direto no grupo da família no
              WhatsApp.
            </p>

            <div className="mx-auto mt-5 inline-block rounded-3xl border-4 border-[#F5DF98] bg-[#FFF9E8] p-3 shadow-[0_0_45px_rgba(212,175,55,0.35)]">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="QR Code da votação do Oscar da Família"
                  className="h-56 w-56 sm:h-64 sm:w-64 rounded-xl"
                />
              ) : (
                <div className="flex h-56 w-56 items-center justify-center text-xs text-neutral-600">
                  Gerando QR Code...
                </div>
              )}
            </div>

            <p className="mt-3 break-all rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-[11px] text-[#D6C9B6]">
              {votingUrl}
            </p>

            <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={handleShareWhatsAppInvite}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-emerald-500 cursor-pointer"
              >
                <Share2 className="h-4 w-4" />
                Mandar no WhatsApp
              </button>
              <button
                type="button"
                onClick={() => void handleCopyInviteLink()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#D4AF37]/40 bg-[#221A14] px-4 py-3 text-sm font-semibold text-[#F5DF98] hover:border-[#F5DF98] cursor-pointer"
              >
                {copiedLink ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copiedLink ? 'Copiado!' : 'Copiar Link'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
