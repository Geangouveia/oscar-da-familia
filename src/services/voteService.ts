import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import {
  CATEGORIES,
  DEFAULT_COUPLES,
  DEFAULT_ORGANIZER_PIN,
  PARTICIPANTS,
  buildDynamicCoupleId,
  type CoupleNominee,
} from '../data/oscarData'

export interface VoterProgress {
  voterId: string
  votesCount: number
  completed: boolean
  completedAt: string | null
  updatedAt: string | null
}

export type VotingScheduleMode = 'scheduled' | 'open' | 'closed'

export interface VotingSchedule {
  mode: VotingScheduleMode
  opensAt: string // ISO with offset, default 2026-12-24T19:30:00-03:00
}

export const DEFAULT_VOTING_SCHEDULE: VotingSchedule = {
  mode: 'scheduled',
  opensAt: '2026-12-24T19:30:00-03:00',
}

export interface NomineeTally {
  nomineeId: string
  votes: number
  voterIds: string[]
}

export interface OrganizerResultsResponse {
  ok: boolean
  error?: string
  totalVotes: number
  tally: Record<string, NomineeTally[]>
}

export interface ClaimResult {
  ok: boolean
  status:
    | 'claimed'
    | 'resumed'
    | 'locked_other_device'
    | 'voting_not_open'
    | 'voting_closed'
    | 'error'
  completed: boolean
  votes: Record<string, string>
  error?: string
}

export interface CastVoteResult {
  ok: boolean
  votesCount?: number
  error?: string
}

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').trim()
const SUPABASE_KEY = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim()

const IS_SUPABASE_CONFIGURED =
  Boolean(SUPABASE_URL) &&
  Boolean(SUPABASE_KEY) &&
  !SUPABASE_URL.includes('SEU-PROJETO') &&
  !SUPABASE_KEY.includes('SUA_CHAVE')

const supabase: SupabaseClient | null = IS_SUPABASE_CONFIGURED
  ? createClient(SUPABASE_URL, SUPABASE_KEY)
  : null

export function getBackendMode(): 'supabase' | 'local' {
  return supabase ? 'supabase' : 'local'
}

const DEVICE_TOKEN_KEY = 'oscar_familia_device_token_v1'
const ACTIVE_VOTER_KEY = 'oscar_familia_active_voter_v1'
const LOCAL_STORE_KEY = 'oscar_familia_local_db_v1'
const CHANNEL_NAME = 'oscar_familia_sync_v1'

interface LocalDbState {
  sessions: Record<string, { deviceToken: string; completedAt: string | null; updatedAt: string }>
  votes: Record<string, Record<string, string>> // voterId -> { categoryId -> nomineeId }
  couples: CoupleNominee[]
  votingSchedule: VotingSchedule
}

function readLocalDb(): LocalDbState {
  try {
    const raw = localStorage.getItem(LOCAL_STORE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalDbState>
      return {
        sessions: parsed.sessions ?? {},
        votes: parsed.votes ?? {},
        couples: Array.isArray(parsed.couples) ? parsed.couples : DEFAULT_COUPLES,
        votingSchedule: parsed.votingSchedule ?? DEFAULT_VOTING_SCHEDULE,
      }
    }
  } catch {
    // fallback to clean state
  }
  return {
    sessions: {},
    votes: {},
    couples: DEFAULT_COUPLES,
    votingSchedule: DEFAULT_VOTING_SCHEDULE,
  }
}

function writeLocalDb(state: LocalDbState) {
  localStorage.setItem(LOCAL_STORE_KEY, JSON.stringify(state))
  try {
    const bc = new BroadcastChannel(CHANNEL_NAME)
    bc.postMessage({ type: 'db_updated', at: Date.now() })
    bc.close()
  } catch {
    // BroadcastChannel unavailable in older browsers
  }
}

export function getOrCreateDeviceToken(): string {
  let token = localStorage.getItem(DEVICE_TOKEN_KEY)
  if (!token) {
    token =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `dev_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`
    localStorage.setItem(DEVICE_TOKEN_KEY, token)
  }
  return token
}

export function getSavedActiveVoterId(): string | null {
  return localStorage.getItem(ACTIVE_VOTER_KEY)
}

export function setSavedActiveVoterId(voterId: string | null) {
  if (voterId) {
    localStorage.setItem(ACTIVE_VOTER_KEY, voterId)
  } else {
    localStorage.removeItem(ACTIVE_VOTER_KEY)
  }
}

function computeLocalProgress(db: LocalDbState): Record<string, VoterProgress> {
  const result: Record<string, VoterProgress> = {}
  for (const p of PARTICIPANTS) {
    const voterVotes = db.votes[p.id] || {}
    const session = db.sessions[p.id]
    const votesCount = Object.keys(voterVotes).length
    if (votesCount > 0 || session) {
      result[p.id] = {
        voterId: p.id,
        votesCount,
        completed: Boolean(session?.completedAt),
        completedAt: session?.completedAt ?? null,
        updatedAt: session?.updatedAt ?? null,
      }
    }
  }
  return result
}

export async function fetchVoterProgress(): Promise<Record<string, VoterProgress>> {
  if (!supabase) {
    return computeLocalProgress(readLocalDb())
  }

  const { data, error } = await supabase
    .from('voter_progress')
    .select('voter_id, votes_count, completed, completed_at, updated_at')

  if (error || !data) {
    console.error('Erro ao buscar progresso:', error)
    return {}
  }

  const map: Record<string, VoterProgress> = {}
  for (const row of data) {
    map[row.voter_id] = {
      voterId: row.voter_id,
      votesCount: row.votes_count ?? 0,
      completed: Boolean(row.completed),
      completedAt: row.completed_at ?? null,
      updatedAt: row.updated_at ?? null,
    }
  }
  return map
}

export async function fetchCouples(): Promise<CoupleNominee[]> {
  if (!supabase) {
    return readLocalDb().couples
  }

  const { data, error } = await supabase
    .from('app_settings')
    .select('value')
    .eq('key', 'couples')
    .maybeSingle()

  if (error || !data || !Array.isArray(data.value)) {
    return DEFAULT_COUPLES
  }

  return data.value as CoupleNominee[]
}

export async function fetchVotingSchedule(): Promise<VotingSchedule> {
  if (!supabase) {
    return readLocalDb().votingSchedule
  }

  const { data, error } = await supabase
    .from('app_settings')
    .select('value')
    .eq('key', 'voting_schedule')
    .maybeSingle()

  if (error || !data || !data.value || typeof data.value !== 'object') {
    return DEFAULT_VOTING_SCHEDULE
  }

  const val = data.value as Partial<VotingSchedule>
  return {
    mode:
      val.mode === 'open' || val.mode === 'closed' || val.mode === 'scheduled'
        ? val.mode
        : 'scheduled',
    opensAt: val.opensAt || DEFAULT_VOTING_SCHEDULE.opensAt,
  }
}

export async function fetchServerClockOffsetMs(): Promise<number> {
  if (!supabase) return 0
  const before = Date.now()
  const { data, error } = await supabase.rpc('get_server_time')
  const after = Date.now()
  if (error || typeof data !== 'string') return 0
  const serverMs = new Date(data).getTime()
  if (Number.isNaN(serverMs)) return 0
  const localMid = (before + after) / 2
  return serverMs - localMid
}

export function isVotingCurrentlyOpen(
  schedule: VotingSchedule,
  nowMs: number = Date.now()
): { open: boolean; reason: 'open' | 'not_open_yet' | 'closed' } {
  if (schedule.mode === 'open') return { open: true, reason: 'open' }
  if (schedule.mode === 'closed') return { open: false, reason: 'closed' }
  const opensAtMs = new Date(schedule.opensAt).getTime()
  if (Number.isNaN(opensAtMs) || nowMs >= opensAtMs) {
    return { open: true, reason: 'open' }
  }
  return { open: false, reason: 'not_open_yet' }
}

export async function saveVotingSchedule(
  pin: string,
  mode: VotingScheduleMode,
  opensAt: string = DEFAULT_VOTING_SCHEDULE.opensAt
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) {
    if (pin.trim() !== DEFAULT_ORGANIZER_PIN) {
      return { ok: false, error: 'PIN inválido.' }
    }
    const db = readLocalDb()
    db.votingSchedule = { mode, opensAt }
    writeLocalDb(db)
    return { ok: true }
  }

  const { data, error } = await supabase.rpc('organizer_set_voting_schedule', {
    p_pin: pin.trim(),
    p_mode: mode,
    p_opens_at: opensAt,
  })

  if (error || !data?.ok) {
    return { ok: false, error: error?.message || 'Erro ao atualizar horário da urna.' }
  }
  return { ok: true }
}

export function subscribeToLiveUpdates(
  onProgressChange: () => void,
  onCouplesChange: () => void
): () => void {
  if (!supabase) {
    const onStorage = (e: StorageEvent) => {
      if (e.key === LOCAL_STORE_KEY) {
        onProgressChange()
        onCouplesChange()
      }
    }
    window.addEventListener('storage', onStorage)

    let bc: BroadcastChannel | null = null
    try {
      bc = new BroadcastChannel(CHANNEL_NAME)
      bc.onmessage = () => {
        onProgressChange()
        onCouplesChange()
      }
    } catch {
      bc = null
    }

    return () => {
      window.removeEventListener('storage', onStorage)
      bc?.close()
    }
  }

  const channel = supabase
    .channel('oscar-familia-live')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'voter_progress' },
      () => {
        onProgressChange()
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'app_settings' },
      () => {
        onCouplesChange()
      }
    )
    .subscribe()

  return () => {
    void supabase.removeChannel(channel)
  }
}

export async function claimVoterSession(voterId: string): Promise<ClaimResult> {
  const deviceToken = getOrCreateDeviceToken()

  if (!supabase) {
    const db = readLocalDb()
    const windowCheck = isVotingCurrentlyOpen(db.votingSchedule)
    if (!windowCheck.open) {
      return {
        ok: false,
        status: windowCheck.reason === 'closed' ? 'voting_closed' : 'voting_not_open',
        completed: false,
        votes: {},
      }
    }

    const existing = db.sessions[voterId]
    const now = new Date().toISOString()

    if (!existing) {
      db.sessions[voterId] = { deviceToken, completedAt: null, updatedAt: now }
      writeLocalDb(db)
      return {
        ok: true,
        status: 'claimed',
        completed: false,
        votes: { ...(db.votes[voterId] || {}) },
      }
    }

    if (existing.deviceToken !== deviceToken) {
      return {
        ok: false,
        status: 'locked_other_device',
        completed: Boolean(existing.completedAt),
        votes: {},
      }
    }

    return {
      ok: true,
      status: 'resumed',
      completed: Boolean(existing.completedAt),
      votes: { ...(db.votes[voterId] || {}) },
    }
  }

  const { data, error } = await supabase.rpc('claim_voter_session', {
    p_voter_id: voterId,
    p_device_token: deviceToken,
  })

  if (error || !data) {
    return {
      ok: false,
      status: 'error',
      completed: false,
      votes: {},
      error: error?.message || 'Não foi possível iniciar sua votação.',
    }
  }

  return {
    ok: Boolean(data.ok),
    status: data.status || 'error',
    completed: Boolean(data.completed),
    votes: (data.votes as Record<string, string>) || {},
  }
}

export async function castVote(
  voterId: string,
  categoryId: string,
  nomineeId: string
): Promise<CastVoteResult> {
  if (voterId === nomineeId) {
    return { ok: false, error: 'Autovoto não é permitido!' }
  }

  const deviceToken = getOrCreateDeviceToken()

  if (!supabase) {
    const db = readLocalDb()
    const session = db.sessions[voterId]
    if (!session || session.deviceToken !== deviceToken) {
      return { ok: false, error: 'Sessão inválida neste dispositivo.' }
    }
    if (session.completedAt) {
      return { ok: false, error: 'Seu voto já foi finalizado e lacrado.' }
    }

    if (categoryId === 'casal-do-ano') {
      const configured = db.couples.find((c) => c.id === nomineeId)
      if (configured && configured.memberIds.includes(voterId)) {
        return { ok: false, error: 'Você não pode votar no seu próprio casal!' }
      }
      if (nomineeId.startsWith('couple:')) {
        const members = nomineeId.slice('couple:'.length).split('__')
        if (members.includes(voterId)) {
          return { ok: false, error: 'Você não pode votar em um casal que inclua você!' }
        }
      }
    }

    if (!db.votes[voterId]) db.votes[voterId] = {}
    db.votes[voterId][categoryId] = nomineeId
    session.updatedAt = new Date().toISOString()
    writeLocalDb(db)

    return { ok: true, votesCount: Object.keys(db.votes[voterId]).length }
  }

  const { data, error } = await supabase.rpc('cast_vote', {
    p_voter_id: voterId,
    p_device_token: deviceToken,
    p_category_id: categoryId,
    p_nominee_id: nomineeId,
  })

  if (error || !data) {
    return { ok: false, error: error?.message || 'Erro ao salvar voto.' }
  }

  if (!data.ok) {
    const mapError: Record<string, string> = {
      self_vote_blocked: 'Autovoto bloqueado! Escolha outro integrante da família.',
      ballot_already_sealed: 'Seu voto já foi lacrado!',
      unauthorized_device: 'Este perfil está vinculado a outro celular.',
      voting_not_open: 'A votação ainda não abriu! Liberação oficial em 24/12 às 19:30.',
      voting_closed: 'A votação já foi encerrada pelo organizador.',
    }
    return { ok: false, error: mapError[data.error] || 'Não foi possível salvar o voto.' }
  }

  return { ok: true, votesCount: Number(data.votes_count || 0) }
}

export async function completeVoterBallot(
  voterId: string
): Promise<{ ok: boolean; error?: string }> {
  const deviceToken = getOrCreateDeviceToken()

  if (!supabase) {
    const db = readLocalDb()
    const session = db.sessions[voterId]
    if (!session || session.deviceToken !== deviceToken) {
      return { ok: false, error: 'Sessão inválida.' }
    }
    const now = new Date().toISOString()
    session.completedAt = now
    session.updatedAt = now
    writeLocalDb(db)
    return { ok: true }
  }

  const { data, error } = await supabase.rpc('complete_voter_ballot', {
    p_voter_id: voterId,
    p_device_token: deviceToken,
  })

  if (error || !data?.ok) {
    return { ok: false, error: error?.message || 'Erro ao finalizar votação.' }
  }
  return { ok: true }
}

export async function verifyOrganizerPin(pin: string): Promise<boolean> {
  if (!supabase) {
    return pin.trim() === DEFAULT_ORGANIZER_PIN
  }

  const { data, error } = await supabase.rpc('organizer_verify_pin', {
    p_pin: pin.trim(),
  })

  if (error) return false
  return Boolean(data)
}

export async function fetchOrganizerResults(pin: string): Promise<OrganizerResultsResponse> {
  if (!supabase) {
    if (pin.trim() !== DEFAULT_ORGANIZER_PIN) {
      return { ok: false, error: 'PIN inválido.', totalVotes: 0, tally: {} }
    }
    const db = readLocalDb()
    const votersByCategory: Record<string, Record<string, string[]>> = {}
    let totalVotes = 0

    for (const [voterId, voterVotes] of Object.entries(db.votes)) {
      for (const [categoryId, nomineeId] of Object.entries(voterVotes)) {
        totalVotes++
        if (!votersByCategory[categoryId]) votersByCategory[categoryId] = {}
        if (!votersByCategory[categoryId][nomineeId]) {
          votersByCategory[categoryId][nomineeId] = []
        }
        votersByCategory[categoryId][nomineeId].push(voterId)
      }
    }

    const tally: Record<string, NomineeTally[]> = {}
    for (const [categoryId, nomineeMap] of Object.entries(votersByCategory)) {
      tally[categoryId] = Object.entries(nomineeMap)
        .map(([nomineeId, voterIds]) => ({
          nomineeId,
          votes: voterIds.length,
          voterIds: [...voterIds].sort(),
        }))
        .sort((a, b) => b.votes - a.votes || a.nomineeId.localeCompare(b.nomineeId))
    }

    return { ok: true, totalVotes, tally }
  }

  const { data, error } = await supabase.rpc('organizer_get_results', {
    p_pin: pin.trim(),
  })

  if (error || !data?.ok) {
    return {
      ok: false,
      error: error?.message || 'Não foi possível carregar os resultados.',
      totalVotes: 0,
      tally: {},
    }
  }

  const rawTally = (data.tally as Record<string, Partial<NomineeTally>[]>) || {}
  const normalizedTally: Record<string, NomineeTally[]> = {}
  for (const [catId, list] of Object.entries(rawTally)) {
    normalizedTally[catId] = (list || []).map((item) => ({
      nomineeId: item.nomineeId || '',
      votes: Number(item.votes || 0),
      voterIds: Array.isArray(item.voterIds) ? item.voterIds : [],
    }))
  }

  return {
    ok: true,
    totalVotes: Number(data.totalVotes || 0),
    tally: normalizedTally,
  }
}

export async function resetVoter(
  pin: string,
  voterId: string,
  clearVotes: boolean
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) {
    if (pin.trim() !== DEFAULT_ORGANIZER_PIN) {
      return { ok: false, error: 'PIN inválido.' }
    }
    const db = readLocalDb()
    delete db.sessions[voterId]
    if (clearVotes) {
      delete db.votes[voterId]
    }
    writeLocalDb(db)
    return { ok: true }
  }

  const { data, error } = await supabase.rpc('organizer_reset_voter', {
    p_pin: pin.trim(),
    p_voter_id: voterId,
    p_clear_votes: clearVotes,
  })

  if (error || !data?.ok) {
    return { ok: false, error: error?.message || 'Erro ao liberar participante.' }
  }
  return { ok: true }
}

export async function resetAllVotes(pin: string): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) {
    if (pin.trim() !== DEFAULT_ORGANIZER_PIN) {
      return { ok: false, error: 'PIN inválido.' }
    }
    const db = readLocalDb()
    db.sessions = {}
    db.votes = {}
    writeLocalDb(db)
    return { ok: true }
  }

  const { data, error } = await supabase.rpc('organizer_reset_all', {
    p_pin: pin.trim(),
  })

  if (error || !data?.ok) {
    return { ok: false, error: error?.message || 'Erro ao zerar votação.' }
  }
  return { ok: true }
}

export async function saveCouples(
  pin: string,
  couples: CoupleNominee[]
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) {
    if (pin.trim() !== DEFAULT_ORGANIZER_PIN) {
      return { ok: false, error: 'PIN inválido.' }
    }
    const db = readLocalDb()
    db.couples = couples
    writeLocalDb(db)
    return { ok: true }
  }

  const { data, error } = await supabase.rpc('organizer_save_couples', {
    p_pin: pin.trim(),
    p_couples: couples,
  })

  if (error || !data?.ok) {
    return { ok: false, error: error?.message || 'Erro ao salvar casais.' }
  }
  return { ok: true }
}

/**
 * Apenas no modo local de demonstração: gera votos realistas para testar
 * o Painel do Organizador e o Telão da Cerimônia antes da festa!
 */
export async function seedDemoVotesLocal(pin: string): Promise<{ ok: boolean; error?: string }> {
  if (supabase) {
    return { ok: false, error: 'Simulação disponível apenas no modo local.' }
  }
  if (pin.trim() !== DEFAULT_ORGANIZER_PIN) {
    return { ok: false, error: 'PIN inválido.' }
  }

  const db = readLocalDb()
  const now = new Date().toISOString()

  // Cria favoritos com peso maior por categoria para gerar vencedores realistas
  const categoryFavorites: Record<string, string[]> = {}
  CATEGORIES.forEach((cat, idx) => {
    const p1 = PARTICIPANTS[(idx * 3) % PARTICIPANTS.length].id
    const p2 = PARTICIPANTS[(idx * 3 + 5) % PARTICIPANTS.length].id
    const p3 = PARTICIPANTS[(idx * 3 + 9) % PARTICIPANTS.length].id
    categoryFavorites[cat.id] = [p1, p1, p1, p2, p2, p3]
  })

  const fallbackCouples =
    db.couples.length > 0
      ? db.couples
      : [
          {
            id: buildDynamicCoupleId('ivanildo', 'marcia'),
            name: 'Ivanildo & Márcia',
            memberIds: ['ivanildo', 'marcia'] as [string, string],
          },
          {
            id: buildDynamicCoupleId('guinho', 'karina'),
            name: 'Guinho & Karina',
            memberIds: ['guinho', 'karina'] as [string, string],
          },
          {
            id: buildDynamicCoupleId('jonatas', 'monique'),
            name: 'Jonatas & Monique',
            memberIds: ['jonatas', 'monique'] as [string, string],
          },
        ]

  for (const voter of PARTICIPANTS) {
    db.sessions[voter.id] = {
      deviceToken: `demo_${voter.id}`,
      completedAt: now,
      updatedAt: now,
    }
    db.votes[voter.id] = {}

    for (const cat of CATEGORIES) {
      if (cat.kind === 'couple') {
        const eligibleCouples = fallbackCouples.filter(
          (c) => !c.memberIds.includes(voter.id)
        )
        const pool = eligibleCouples.length > 0 ? eligibleCouples : fallbackCouples
        const chosen = pool[Math.floor(Math.random() * pool.length)]
        db.votes[voter.id][cat.id] = chosen.id
      } else {
        const favPool = categoryFavorites[cat.id].filter((id) => id !== voter.id)
        const useFavorite = Math.random() < 0.72 && favPool.length > 0
        if (useFavorite) {
          db.votes[voter.id][cat.id] = favPool[Math.floor(Math.random() * favPool.length)]
        } else {
          const others = PARTICIPANTS.filter((p) => p.id !== voter.id)
          db.votes[voter.id][cat.id] = others[Math.floor(Math.random() * others.length)].id
        }
      }
    }
  }

  writeLocalDb(db)
  return { ok: true }
}
