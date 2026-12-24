import type { BgmTrackId } from '../utils/audioStore'

export interface Participant {
  id: string
  name: string
  photo: string
  photoPosition?: string
  initials: string
  accentFrom: string
  accentTo: string
}

export interface CoupleNominee {
  id: string
  name: string
  memberIds: [string, string]
}

export type CategoryKind = 'person' | 'couple'
export type CategoryVibe = 'zoeira' | 'coracao' | 'casal' | 'grande-premio'

export interface Category {
  id: string
  order: number
  title: string
  subtitle: string
  emoji: string
  kind: CategoryKind
  vibe: CategoryVibe
  trackId: BgmTrackId
  isGrandFinale?: boolean
}

export const VIBE_META: Record<
  CategoryVibe,
  { label: string; badgeClass: string }
> = {
  zoeira: {
    label: 'Zoeira do Ano',
    badgeClass: 'border-amber-400/35 bg-amber-950/55 text-amber-200',
  },
  coracao: {
    label: 'Coração da Família',
    badgeClass: 'border-emerald-400/35 bg-emerald-950/50 text-emerald-200',
  },
  casal: {
    label: 'Romance & Sintonia',
    badgeClass: 'border-rose-400/40 bg-rose-950/55 text-rose-200',
  },
  'grande-premio': {
    label: 'Grande Prêmio da Noite',
    badgeClass: 'border-[#F5DF98]/60 bg-[#3B2A12]/80 text-[#FFF0B8]',
  },
}

export const EVENT_TITLE = 'Oscar da Família Gomes'
export const EVENT_SUBTITLE = 'Premiação Especial de Natal 2026'
export const DEFAULT_ORGANIZER_PIN = import.meta.env.VITE_ORGANIZER_PIN || '2026'

export const PARTICIPANTS: Participant[] = [
  {
    id: 'raquelzinha',
    name: 'Raquelzinha',
    photo: './fotos/raquelzinha.jpg?v=5',
    photoPosition: '52% 24%',
    initials: 'RQ',
    accentFrom: '#8B1A2B',
    accentTo: '#D4AF37',
  },
  {
    id: 'gleyci',
    name: 'Gleyci',
    photo: './fotos/gleyci.jpg?v=5',
    photoPosition: '68% 18%',
    initials: 'GL',
    accentFrom: '#6D1D4B',
    accentTo: '#D4AF37',
  },
  {
    id: 'ana-julia',
    name: 'Ana Júlia',
    photo: './fotos/ana-julia.jpg?v=6',
    photoPosition: '50% 24%',
    initials: 'AJ',
    accentFrom: '#1E466E',
    accentTo: '#D4AF37',
  },
  {
    id: 'jullyane',
    name: 'Jullyane',
    photo: './fotos/jullyane.jpg?v=3',
    photoPosition: '42% 24%',
    initials: 'JL',
    accentFrom: '#7A2845',
    accentTo: '#E6C66A',
  },
  {
    id: 'rhyan',
    name: 'Rhyan',
    photo: './fotos/rhyan.jpg?v=2',
    photoPosition: '50% 22%',
    initials: 'RH',
    accentFrom: '#1F4B3E',
    accentTo: '#D4AF37',
  },
  {
    id: 'guinho',
    name: 'Guinho',
    photo: './fotos/guinho.jpg?v=2',
    photoPosition: '55% 24%',
    initials: 'GU',
    accentFrom: '#3B2E6E',
    accentTo: '#D4AF37',
  },
  {
    id: 'karina',
    name: 'Karina',
    photo: './fotos/karina.jpg?v=2',
    photoPosition: '55% 28%',
    initials: 'KA',
    accentFrom: '#8C2338',
    accentTo: '#E6C66A',
  },
  {
    id: 'monique',
    name: 'Monique',
    photo: './fotos/monique.jpg?v=5',
    photoPosition: '50% 22%',
    initials: 'MO',
    accentFrom: '#58295E',
    accentTo: '#D4AF37',
  },
  {
    id: 'marcia',
    name: 'Márcia',
    photo: './fotos/marcia.jpg?v=4',
    photoPosition: '50% 42%',
    initials: 'MA',
    accentFrom: '#7D351E',
    accentTo: '#D4AF37',
  },
  {
    id: 'ivanildo',
    name: 'Ivanildo',
    photo: './fotos/ivanildo.jpg?v=2',
    photoPosition: '50% 26%',
    initials: 'IV',
    accentFrom: '#23395D',
    accentTo: '#D4AF37',
  },
  {
    id: 'jonatas',
    name: 'Jonatas',
    photo: './fotos/jonatas.jpg?v=2',
    photoPosition: '50% 20%',
    initials: 'JO',
    accentFrom: '#274E3E',
    accentTo: '#E6C66A',
  },
  {
    id: 'jubinha',
    name: 'Jubinha',
    photo: './fotos/jubinha.jpg?v=8',
    photoPosition: '50% 35%',
    initials: 'JB',
    accentFrom: '#7B1F3B',
    accentTo: '#D4AF37',
  },
  {
    id: 'laninha',
    name: 'Laninha',
    photo: './fotos/laninha.jpg?v=10',
    photoPosition: '45% 32%',
    initials: 'LA',
    accentFrom: '#4A2B68',
    accentTo: '#E6C66A',
  },
  {
    id: 'raquel',
    name: 'Raquel',
    photo: './fotos/raquel.jpg?v=2',
    photoPosition: '45% 22%',
    initials: 'RA',
    accentFrom: '#882727',
    accentTo: '#D4AF37',
  },
  {
    id: 'heitorzinho',
    name: 'Heitorzinho',
    photo: './fotos/heitorzinho.jpg?v=2',
    photoPosition: '50% 35%',
    initials: 'HT',
    accentFrom: '#1C4B5C',
    accentTo: '#D4AF37',
  },
  {
    id: 'wagner',
    name: 'Wagner',
    photo: './fotos/wagner.jpg?v=3',
    photoPosition: '48% 18%',
    initials: 'WG',
    accentFrom: '#1D3A7A',
    accentTo: '#D4AF37',
  },
  {
    id: 'edrizio',
    name: 'Edrizio',
    photo: './fotos/edrizio.jpg?v=9',
    photoPosition: '38% 18%',
    initials: 'ED',
    accentFrom: '#2F4858',
    accentTo: '#D4AF37',
  },
]

/**
 * Casais concorrentes à categoria "Casal do ano".
 * Quando você enviar os casais oficiais, basta cadastrar aqui (ou direto no Painel do Organizador!).
 * Enquanto estiver vazio, o sistema permite configurar facilmente no Painel do Organizador
 * ou votar montando um casal na hora (escolhendo 2 pessoas).
 */
export const DEFAULT_COUPLES: CoupleNominee[] = []

export const CATEGORIES: Category[] = [
  {
    id: 'mais-estressada',
    order: 1,
    title: 'Pessoa mais estressada do ano',
    subtitle: 'Basta um segundo fora do lugar para a pressão subir!',
    emoji: '😤',
    kind: 'person',
    vibe: 'zoeira',
    trackId: 'bgm_shuffle',
  },
  {
    id: 'mais-atrasada',
    order: 2,
    title: 'Pessoa mais atrasada do ano',
    subtitle: 'O clássico "já estou saindo de casa" ainda de toalha.',
    emoji: '⏰',
    kind: 'person',
    vibe: 'zoeira',
    trackId: 'bgm_sneaky',
  },
  {
    id: 'mais-dramatica',
    order: 3,
    title: 'Pessoa mais dramática do ano',
    subtitle: 'Transforma qualquer detalhe em cena de novela das nove.',
    emoji: '🎭',
    kind: 'person',
    vibe: 'zoeira',
    trackId: 'bgm_epic',
  },
  {
    id: 'mais-esquecida',
    order: 4,
    title: 'Pessoa mais esquecida do ano',
    subtitle: 'Onde deixei o celular, a chave e o que eu ia falar mesmo?',
    emoji: '🤔',
    kind: 'person',
    vibe: 'zoeira',
    trackId: 'bgm_lobby',
  },
  {
    id: 'maior-inimigo-dieta',
    order: 5,
    title: 'Maior inimigo da dieta',
    subtitle: 'Segunda-feira começa... só nunca disse qual segunda!',
    emoji: '🍰',
    kind: 'person',
    vibe: 'zoeira',
    trackId: 'bgm_funk',
  },
  {
    id: 'mundo-da-lua',
    order: 6,
    title: 'Pessoa que vive no mundo da lua',
    subtitle: 'Está na sala, mas a mente já foi dar uma volta em Saturno.',
    emoji: '🌙',
    kind: 'person',
    vibe: 'zoeira',
    trackId: 'bgm_bossa',
  },
  {
    id: 'arrumar-confusao',
    order: 7,
    title: 'Pessoa mais provável de arrumar uma confusão',
    subtitle: 'Se tiver treta por perto, já sabemos quem puxou o fio!',
    emoji: '🔥',
    kind: 'person',
    vibe: 'zoeira',
    trackId: 'bgm_sneaky',
  },
  {
    id: 'mais-conselheira',
    order: 8,
    title: 'Pessoa mais conselheira do ano',
    subtitle: 'Sempre tem a palavra certa, a calma e a sabedoria na hora H.',
    emoji: '💡',
    kind: 'person',
    vibe: 'coracao',
    trackId: 'bgm_gala',
  },
  {
    id: 'mais-animada',
    order: 9,
    title: 'Pessoa mais animada do ano',
    subtitle: 'Energia 220V que levanta qualquer festa ou reunião!',
    emoji: '🎉',
    kind: 'person',
    vibe: 'coracao',
    trackId: 'bgm_funk',
  },
  {
    id: 'mais-acolhedora',
    order: 10,
    title: 'Pessoa mais acolhedora do ano',
    subtitle: 'Abraço quentinho, coração gigante e casa sempre aberta.',
    emoji: '🤗',
    kind: 'person',
    vibe: 'coracao',
    trackId: 'bgm_carefree',
  },
  {
    id: 'casal-do-ano',
    order: 11,
    title: 'Casal do ano',
    subtitle: 'Sintonia, parceria e romance dignos de cinema!',
    emoji: '💑',
    kind: 'couple',
    vibe: 'casal',
    trackId: 'bgm_romantic',
  },
  {
    id: 'mais-ajudou-familia',
    order: 12,
    title: 'Pessoa que mais ajudou a família',
    subtitle: 'Sempre presente quando alguém precisou de apoio.',
    emoji: '🤝',
    kind: 'person',
    vibe: 'coracao',
    trackId: 'bgm_bossa',
  },
  {
    id: 'nao-guarda-segredo',
    order: 13,
    title: 'Pessoa que não consegue guardar segredo',
    subtitle: '"Vou te contar, mas não conta pra ninguém..." — 5 minutos depois.',
    emoji: '🙊',
    kind: 'person',
    vibe: 'zoeira',
    trackId: 'bgm_sneaky',
  },
  {
    id: 'mais-competitiva',
    order: 14,
    title: 'Pessoa mais competitiva do ano',
    subtitle: 'Até em par ou ímpar joga como se fosse final de Copa do Mundo.',
    emoji: '🥇',
    kind: 'person',
    vibe: 'zoeira',
    trackId: 'bgm_epic',
  },
  {
    id: 'mais-gulosa',
    order: 15,
    title: 'Pessoa mais gulosa do ano',
    subtitle: 'Primeiro na fila da ceia e já de olho na sobremesa.',
    emoji: '🍽️',
    kind: 'person',
    vibe: 'zoeira',
    trackId: 'bgm_shuffle',
  },
  {
    id: 'mais-fofoqueira',
    order: 16,
    title: 'Pessoa mais fofoqueira do ano',
    subtitle: 'O plantão de notícias mais rápido e atualizado da família.',
    emoji: '👀',
    kind: 'person',
    vibe: 'zoeira',
    trackId: 'bgm_sneaky',
  },
  {
    id: 'mais-debochada',
    order: 17,
    title: 'Pessoa mais debochada do ano',
    subtitle: 'Sobrancelha levantada, ironia afiada e resposta na ponta da língua.',
    emoji: '💅',
    kind: 'person',
    vibe: 'zoeira',
    trackId: 'bgm_funk',
  },
  {
    id: 'mais-reclama',
    order: 18,
    title: 'Pessoa que mais reclama',
    subtitle: 'Se tá frio reclama, se tá calor reclama, se tá bom... reclama também!',
    emoji: '😩',
    kind: 'person',
    vibe: 'zoeira',
    trackId: 'bgm_lobby',
  },
  {
    id: 'mais-engracada',
    order: 19,
    title: 'Pessoa mais engraçada do ano',
    subtitle: 'Garantia de gargalhada do começo ao fim do encontro.',
    emoji: '😂',
    kind: 'person',
    vibe: 'coracao',
    trackId: 'bgm_carefree',
  },
  {
    id: 'mais-parceira',
    order: 20,
    title: 'Pessoa mais parceira do ano',
    subtitle: 'Topa qualquer rolê, está junto nos bons e maus momentos.',
    emoji: '🫶',
    kind: 'person',
    vibe: 'coracao',
    trackId: 'bgm_bossa',
  },
  {
    id: 'vive-no-celular',
    order: 21,
    title: 'Pessoa que mais vive no celular',
    subtitle: 'Bateria sempre no 12% e o dedo colado na tela.',
    emoji: '📱',
    kind: 'person',
    vibe: 'zoeira',
    trackId: 'bgm_lobby',
  },
  {
    id: 'mais-dorminhoca',
    order: 22,
    title: 'Pessoa mais dorminhoca do ano',
    subtitle: 'Piscou no sofá, já entrou em sono profundo.',
    emoji: '😴',
    kind: 'person',
    vibe: 'zoeira',
    trackId: 'bgm_romantic',
  },
  {
    id: 'mais-ri-de-tudo',
    order: 23,
    title: 'Pessoa que mais ri de tudo',
    subtitle: 'Risada contagiosa até antes da piada terminar!',
    emoji: '🤣',
    kind: 'person',
    vibe: 'coracao',
    trackId: 'bgm_carefree',
  },
  {
    id: 'revelacao-do-ano',
    order: 24,
    title: 'Revelação do ano',
    subtitle: 'Quem surpreendeu, brilhou e conquistou todo mundo este ano!',
    emoji: '🌟',
    kind: 'person',
    vibe: 'grande-premio',
    trackId: 'bgm_gala',
    isGrandFinale: true,
  },
  {
    id: 'personalidade-do-ano',
    order: 25,
    title: 'Personalidade do ano',
    subtitle: 'O grande prêmio da noite — o destaque máximo da nossa família!',
    emoji: '👑',
    kind: 'person',
    vibe: 'grande-premio',
    trackId: 'bgm_epic',
    isGrandFinale: true,
  },
]

export function getParticipantById(id: string): Participant | undefined {
  return PARTICIPANTS.find((p) => p.id === id)
}

export function buildDynamicCoupleId(idA: string, idB: string): string {
  const [first, second] = [idA, idB].sort()
  return `couple:${first}__${second}`
}

export function parseDynamicCoupleId(
  nomineeId: string,
  configuredCouples: CoupleNominee[]
): CoupleNominee | null {
  const configured = configuredCouples.find((c) => c.id === nomineeId)
  if (configured) return configured

  if (nomineeId.startsWith('couple:')) {
    const raw = nomineeId.slice('couple:'.length)
    const parts = raw.split('__')
    if (parts.length === 2) {
      const p1 = getParticipantById(parts[0])
      const p2 = getParticipantById(parts[1])
      if (p1 && p2) {
        return {
          id: nomineeId,
          name: `${p1.name} & ${p2.name}`,
          memberIds: [p1.id, p2.id],
        }
      }
    }
  }
  return null
}
