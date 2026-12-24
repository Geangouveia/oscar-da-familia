import { useCallback, useEffect, useState } from 'react'
import { getParticipantById, type CoupleNominee, type Participant } from './data/oscarData'
import {
  DEFAULT_VOTING_SCHEDULE,
  claimVoterSession,
  fetchCouples,
  fetchServerClockOffsetMs,
  fetchVoterProgress,
  fetchVotingSchedule,
  getSavedActiveVoterId,
  setSavedActiveVoterId,
  subscribeToLiveUpdates,
  type VoterProgress,
  type VotingSchedule,
} from './services/voteService'
import { CeremonyStage } from './components/CeremonyStage'
import { OrganizerDashboard } from './components/OrganizerDashboard'
import { PinGate } from './components/PinGate'
import { VoterSelection } from './components/VoterSelection'
import { VotingBooth } from './components/VotingBooth'

type AppRoute = 'home' | 'vote' | 'admin' | 'ceremony'

function routeFromHash(): AppRoute {
  const hash = window.location.hash.replace(/^#\/?/, '').toLowerCase()
  if (hash === 'admin') return 'admin'
  if (hash === 'cerimonia' || hash === 'ceremony') return 'ceremony'
  return 'home'
}

export function App() {
  const [route, setRoute] = useState<AppRoute>(() => routeFromHash())
  const [progressMap, setProgressMap] = useState<Record<string, VoterProgress>>({})
  const [liveSignal, setLiveSignal] = useState(0)
  const [couples, setCouples] = useState<CoupleNominee[]>([])
  const [votingSchedule, setVotingSchedule] = useState<VotingSchedule>(
    DEFAULT_VOTING_SCHEDULE
  )
  const [clockOffsetMs, setClockOffsetMs] = useState(0)

  // Active voter state
  const [activeVoter, setActiveVoter] = useState<Participant | null>(null)
  const [activeVotes, setActiveVotes] = useState<Record<string, string>>({})
  const [activeCompleted, setActiveCompleted] = useState(false)
  const [busyVoterId, setBusyVoterId] = useState<string | null>(null)
  const [homeError, setHomeError] = useState<string | null>(null)

  // Organizer PIN stored in memory for the current session
  const [organizerPin, setOrganizerPin] = useState<string | null>(null)

  const refreshProgress = useCallback(async () => {
    const map = await fetchVoterProgress()
    setProgressMap(map)
    setLiveSignal((s) => s + 1)
  }, [])

  const refreshCouplesAndSchedule = useCallback(async () => {
    const [list, schedule] = await Promise.all([fetchCouples(), fetchVotingSchedule()])
    setCouples(list)
    setVotingSchedule(schedule)
  }, [])

  const refreshAll = useCallback(async () => {
    await Promise.all([refreshProgress(), refreshCouplesAndSchedule()])
  }, [refreshProgress, refreshCouplesAndSchedule])

  useEffect(() => {
    void refreshAll()
    void fetchServerClockOffsetMs().then(setClockOffsetMs)
    const unsubscribe = subscribeToLiveUpdates(
      () => void refreshProgress(),
      () => void refreshCouplesAndSchedule()
    )
    return unsubscribe
  }, [refreshAll, refreshProgress, refreshCouplesAndSchedule])

  // Sync browser hash navigation (GitHub Pages safe — never 404s!)
  useEffect(() => {
    const onHashChange = () => {
      const next = routeFromHash()
      if (next !== 'home' || route !== 'vote') {
        setRoute(next)
      }
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [route])

  // Auto-resume if voter refreshed the page mid-voting
  useEffect(() => {
    if (route !== 'home') return
    const savedId = getSavedActiveVoterId()
    if (!savedId) return
    const person = getParticipantById(savedId)
    if (!person) return

    void (async () => {
      const res = await claimVoterSession(person.id)
      if (res.ok && !res.completed) {
        setActiveVoter(person)
        setActiveVotes(res.votes)
        setActiveCompleted(false)
        setRoute('vote')
      } else {
        setSavedActiveVoterId(null)
      }
    })()
  }, [route])

  const navigate = (next: AppRoute) => {
    setRoute(next)
    if (next === 'admin') window.location.hash = '#/admin'
    else if (next === 'ceremony') window.location.hash = '#/cerimonia'
    else if (next === 'home') window.location.hash = '#/'
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  const handleConfirmVoter = async (participant: Participant) => {
    setBusyVoterId(participant.id)
    setHomeError(null)
    const result = await claimVoterSession(participant.id)
    setBusyVoterId(null)

    if (!result.ok) {
      if (result.status === 'voting_not_open') {
        setHomeError(
          '⏳ A votação oficial ainda não abriu! A cabine libera automaticamente em 24/12/2026 às 19:30 (horário de Brasília).'
        )
      } else if (result.status === 'voting_closed') {
        setHomeError(
          '🔒 A votação oficial já foi encerrada pelo organizador! Todos de olho no Telão da Cerimônia.'
        )
      } else if (result.status === 'locked_other_device') {
        setHomeError(
          result.completed
            ? `${participant.name} já finalizou e lacrou o voto! Se houver algum engano, peça ao organizador para liberar no Painel.`
            : `O perfil de ${participant.name} já foi aberto em outro celular. Se trocou de aparelho ou foi engano, peça ao organizador para clicar em "Trocar celular" no Painel.`
        )
      } else {
        setHomeError(result.error || 'Não foi possível abrir sua cabine. Tente novamente.')
      }
      return
    }

    setSavedActiveVoterId(participant.id)
    setActiveVoter(participant)
    setActiveVotes(result.votes)
    setActiveCompleted(result.completed)
    setRoute('vote')
    void refreshProgress()
  }

  const handleExitBooth = () => {
    setSavedActiveVoterId(null)
    setActiveVoter(null)
    setActiveVotes({})
    setActiveCompleted(false)
    navigate('home')
    void refreshProgress()
  }

  if (route === 'vote' && activeVoter) {
    return (
      <VotingBooth
        voter={activeVoter}
        initialVotes={activeVotes}
        initialCompleted={activeCompleted}
        couples={couples}
        onVotesChanged={() => void refreshProgress()}
        onExit={handleExitBooth}
      />
    )
  }

  if (route === 'admin') {
    if (!organizerPin) {
      return (
        <PinGate
          title="Painel do Organizador"
          subtitle="Acompanhe quem já votou, cadastre casais e gerencie a urna"
          onUnlocked={(validPin) => setOrganizerPin(validPin)}
          onBack={() => navigate('home')}
        />
      )
    }
    return (
      <OrganizerDashboard
        pin={organizerPin}
        progressMap={progressMap}
        couples={couples}
        votingSchedule={votingSchedule}
        onRefreshAll={refreshAll}
        onOpenCeremony={() => navigate('ceremony')}
        onBack={() => navigate('home')}
      />
    )
  }

  if (route === 'ceremony') {
    if (!organizerPin) {
      return (
        <PinGate
          title="Telão da Cerimônia"
          subtitle="Digite o PIN do apresentador para iniciar a noite de gala"
          onUnlocked={(validPin) => setOrganizerPin(validPin)}
          onBack={() => navigate('home')}
        />
      )
    }
    return (
      <CeremonyStage
        pin={organizerPin}
        couples={couples}
        liveSignal={liveSignal}
        onBack={() => navigate('admin')}
      />
    )
  }

  return (
    <VoterSelection
      progressMap={progressMap}
      votingSchedule={votingSchedule}
      clockOffsetMs={clockOffsetMs}
      onConfirmVoter={handleConfirmVoter}
      onOpenAdmin={() => navigate('admin')}
      onOpenCeremony={() => navigate('ceremony')}
      busyVoterId={busyVoterId}
      errorMessage={homeError}
      onClearError={() => setHomeError(null)}
    />
  )
}

export default App
