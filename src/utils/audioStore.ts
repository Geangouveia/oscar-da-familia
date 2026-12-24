export type BgmTrackId =
  | 'bgm_gala'
  | 'bgm_bossa'
  | 'bgm_sneaky'
  | 'bgm_funk'
  | 'bgm_carefree'
  | 'bgm_shuffle'
  | 'bgm_lobby'
  | 'bgm_romantic'
  | 'bgm_epic'
  | 'bgm_natal'

export type SfxSlotId =
  | 'sfx_drumroll'
  | 'sfx_fanfare'
  | 'sfx_applause'
  | 'sfx_badumtss'
  | 'sfx_suspense'
  | 'sfx_wrapup'

export type AudioSlotId = BgmTrackId | SfxSlotId

export interface AudioSlotMeta {
  id: AudioSlotId
  label: string
  shortLabel: string
  emoji: string
  description: string
  category: 'bgm' | 'sfx'
  defaultFile: string | null
  suggestedFilename: string
  credit?: string
}

export const BGM_PLAYLIST_ORDER: BgmTrackId[] = [
  'bgm_gala',
  'bgm_shuffle',
  'bgm_sneaky',
  'bgm_epic',
  'bgm_lobby',
  'bgm_funk',
  'bgm_bossa',
  'bgm_carefree',
  'bgm_romantic',
  'bgm_natal',
]

export const AUDIO_SLOTS: AudioSlotMeta[] = [
  {
    id: 'bgm_gala',
    label: 'Tapete Vermelho (Jazz Gala)',
    shortLabel: 'Jazz Gala',
    emoji: '🎷',
    description: 'Clima elegante de premiação de Hollywood',
    category: 'bgm',
    defaultFile: './musicas/gala-tapete-vermelho.mp3',
    suggestedFilename: 'gala-tapete-vermelho.mp3',
    credit: 'Jazz Brunch — Kevin MacLeod (CC-BY 4.0)',
  },
  {
    id: 'bgm_bossa',
    label: 'Bossa Nova da Família',
    shortLabel: 'Bossa Nova',
    emoji: '🇧🇷',
    description: 'Bossa leve e calorosa para prêmios de carinho e parceria',
    category: 'bgm',
    defaultFile: './musicas/bossa-antigua.mp3',
    suggestedFilename: 'bossa-antigua.mp3',
    credit: 'Bossa Antigua — Kevin MacLeod (CC-BY 4.0)',
  },
  {
    id: 'bgm_sneaky',
    label: 'Zoeira & Fofoca (Cômica)',
    shortLabel: 'Zoeira & Fofoca',
    emoji: '🕵️',
    description: 'Trilha cômica clássica para fofoca, segredo, confusão e atraso',
    category: 'bgm',
    defaultFile: './musicas/sneaky-snitch.mp3',
    suggestedFilename: 'sneaky-snitch.mp3',
    credit: 'Sneaky Snitch — Kevin MacLeod (CC-BY 4.0)',
  },
  {
    id: 'bgm_funk',
    label: 'Groove Animado (Festa)',
    shortLabel: 'Groove Festa',
    emoji: '🕺',
    description: 'Batida animada para categorias vibrantes, dieta e deboche',
    category: 'bgm',
    defaultFile: './musicas/funkorama.mp3',
    suggestedFilename: 'funkorama.mp3',
    credit: 'Funkorama — Kevin MacLeod (CC-BY 4.0)',
  },
  {
    id: 'bgm_carefree',
    label: 'Alegria & Boas Risadas',
    shortLabel: 'Alegria',
    emoji: '☀️',
    description: 'Acústica feliz para quem acolhe, faz rir e espalha alto astral',
    category: 'bgm',
    defaultFile: './musicas/carefree.mp3',
    suggestedFilename: 'carefree.mp3',
    credit: 'Carefree — Kevin MacLeod (CC-BY 4.0)',
  },
  {
    id: 'bgm_shuffle',
    label: 'Swing de Salão (Clássico)',
    shortLabel: 'Swing Salão',
    emoji: '🎹',
    description: 'Jazz vibrante com vibrafone e piano para estresse e gulodice',
    category: 'bgm',
    defaultFile: './musicas/george-street-shuffle.mp3',
    suggestedFilename: 'george-street-shuffle.mp3',
    credit: 'George Street Shuffle — Kevin MacLeod (CC-BY 4.0)',
  },
  {
    id: 'bgm_lobby',
    label: 'Música de Elevador (Zen)',
    shortLabel: 'Elevador Zen',
    emoji: '🛋️',
    description: 'Divertida para esquecidos, celular e quem vive no mundo da lua',
    category: 'bgm',
    defaultFile: './musicas/lobby-time.mp3',
    suggestedFilename: 'lobby-time.mp3',
    credit: 'Lobby Time — Kevin MacLeod (CC-BY 4.0)',
  },
  {
    id: 'bgm_romantic',
    label: 'Natal Romântico (Celesta & Violino)',
    shortLabel: 'Natal Romântico',
    emoji: '💑',
    description: 'Suave e mágica para o Casal do Ano e os dorminhocos',
    category: 'bgm',
    defaultFile: './musicas/jingle-bells-calm.mp3',
    suggestedFilename: 'jingle-bells-calm.mp3',
    credit: 'Jingle Bells (Calm) — Kevin MacLeod (CC-BY 4.0)',
  },
  {
    id: 'bgm_epic',
    label: 'Cinema Épico (Grande Prêmio)',
    shortLabel: 'Cinema Épico',
    emoji: '🌟',
    description: 'Orquestra grandiosa para Drama, Competição e Personalidade do Ano',
    category: 'bgm',
    defaultFile: './musicas/fanfare-for-space.mp3',
    suggestedFilename: 'fanfare-for-space.mp3',
    credit: 'Fanfare for Space — Kevin MacLeod (CC-BY 4.0)',
  },
  {
    id: 'bgm_natal',
    label: 'Natal Orquestrado (Hall da Fama)',
    shortLabel: 'Natal Orquestra',
    emoji: '🎄',
    description: 'Encerramento festivo natalino para o Hall da Fama',
    category: 'bgm',
    defaultFile: './musicas/natal-orquestra.mp3',
    suggestedFilename: 'natal-orquestra.mp3',
    credit: 'We Wish You a Merry Christmas — Kevin MacLeod (CC-BY 4.0)',
  },
  {
    id: 'sfx_fanfare',
    label: 'Fanfarra Real do Vencedor',
    shortLabel: 'Fanfarra',
    emoji: '🎺',
    description: 'Trompetes e orquestra triunfal na revelação do grande ganhador',
    category: 'sfx',
    defaultFile: './musicas/fanfarra-oscar.mp3',
    suggestedFilename: 'fanfarra-oscar.mp3',
    credit: 'Ceremonial Fanfare — U.S. Air Force Band (Domínio Público)',
  },
  {
    id: 'sfx_wrapup',
    label: 'Orquestra do Discurso (Fim do Tempo)',
    shortLabel: 'Orquestra Discurso',
    emoji: '🎻',
    description: 'Orquestra real entrando nos últimos 5s do discurso',
    category: 'sfx',
    defaultFile: './musicas/orquestra-discurso.mp3',
    suggestedFilename: 'orquestra-discurso.mp3',
    credit: 'The Curtain Rises — Kevin MacLeod (CC-BY 4.0)',
  },
  {
    id: 'sfx_drumroll',
    label: 'Rufos de Tambor (Suspense)',
    shortLabel: 'Tambores',
    emoji: '🥁',
    description: 'Toca ao clicar em "E o Oscar vai para..." antes do envelope abrir',
    category: 'sfx',
    defaultFile: null,
    suggestedFilename: 'rufos-tambor.mp3',
  },
  {
    id: 'sfx_applause',
    label: 'Aplausos da Plateia',
    shortLabel: 'Aplausos',
    emoji: '👏',
    description: 'Botão de aplausos na Mesa de Som do Telão',
    category: 'sfx',
    defaultFile: null,
    suggestedFilename: 'aplausos.mp3',
  },
  {
    id: 'sfx_badumtss',
    label: 'Tum-Dum-Tss! (Comédia)',
    shortLabel: 'Tum-Dum-Tss',
    emoji: '🥁',
    description: 'Efeito de bateria para piadas e momentos engraçados',
    category: 'sfx',
    defaultFile: null,
    suggestedFilename: 'tum-dum-tss.mp3',
  },
  {
    id: 'sfx_suspense',
    label: 'Acorde de Suspense',
    shortLabel: 'Suspense',
    emoji: '😱',
    description: 'Efeito dramático de cinema na Mesa de Som do apresentador',
    category: 'sfx',
    defaultFile: null,
    suggestedFilename: 'suspense.mp3',
  },
]

export function getAudioSlotMeta(slotId: AudioSlotId): AudioSlotMeta {
  return AUDIO_SLOTS.find((s) => s.id === slotId) ?? AUDIO_SLOTS[0]
}

export interface StoredCustomAudio {
  slotId: AudioSlotId
  fileName: string
  mimeType: string
  blob: Blob
  updatedAt: number
}

const DB_NAME = 'oscar_familia_audio_db_v1'
const STORE_NAME = 'custom_tracks'

function openAudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB indisponível'))
      return
    }
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'slotId' })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function saveCustomAudioTrack(
  slotId: AudioSlotId,
  file: File
): Promise<StoredCustomAudio> {
  const db = await openAudioDb()
  const record: StoredCustomAudio = {
    slotId,
    fileName: file.name,
    mimeType: file.type || 'audio/mpeg',
    blob: file,
    updatedAt: Date.now(),
  }

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).put(record)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()
  return record
}

export async function deleteCustomAudioTrack(slotId: AudioSlotId): Promise<void> {
  const db = await openAudioDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).delete(slotId)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()
}

export async function loadAllCustomAudioTracks(): Promise<
  Partial<Record<AudioSlotId, StoredCustomAudio>>
> {
  try {
    const db = await openAudioDb()
    const list = await new Promise<StoredCustomAudio[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const req = tx.objectStore(STORE_NAME).getAll()
      req.onsuccess = () => resolve((req.result as StoredCustomAudio[]) || [])
      req.onerror = () => reject(req.error)
    })
    db.close()

    const map: Partial<Record<AudioSlotId, StoredCustomAudio>> = {}
    for (const item of list) {
      map[item.slotId] = item
    }
    return map
  } catch {
    return {}
  }
}
