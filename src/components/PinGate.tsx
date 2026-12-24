import { useState, type FormEvent } from 'react'
import { ArrowLeft, KeyRound, Lock, Shield } from 'lucide-react'
import { DEFAULT_ORGANIZER_PIN } from '../data/oscarData'
import { getBackendMode, verifyOrganizerPin } from '../services/voteService'

interface PinGateProps {
  title: string
  subtitle: string
  onUnlocked: (pin: string) => void
  onBack: () => void
}

export function PinGate({ title, subtitle, onUnlocked, onBack }: PinGateProps) {
  const [pin, setPin] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)
  const backendMode = getBackendMode()

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!pin.trim()) return
    setChecking(true)
    setError(null)
    const valid = await verifyOrganizerPin(pin.trim())
    setChecking(false)
    if (!valid) {
      setError('PIN incorreto. Tente novamente.')
      return
    }
    onUnlocked(pin.trim())
  }

  return (
    <div className="min-h-dvh gala-backdrop flex flex-col items-center justify-center px-4 py-10">
      <div className="gala-card w-full max-w-md rounded-3xl p-7 sm:p-8 shadow-2xl">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B5A796] hover:text-[#F5DF98] transition cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Voltar para a votação
        </button>

        <div className="mt-5 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-[#F5DF98]/45 bg-[#231A12] shadow-[0_0_32px_rgba(212,175,55,0.28)]">
            <Lock className="h-7 w-7 text-[#F3D478]" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-gold-gradient">
            {title}
          </h1>
          <p className="mt-1.5 text-sm text-[#CFC3B2]">{subtitle}</p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="organizer-pin"
              className="block text-xs font-semibold uppercase tracking-[0.18em] text-[#D4AF37] mb-2"
            >
              PIN do Organizador
            </label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A89B8B]" />
              <input
                id="organizer-pin"
                type="password"
                inputMode="numeric"
                autoFocus
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value)
                  setError(null)
                }}
                placeholder="Digite o PIN..."
                className="w-full rounded-xl border border-[#D4AF37]/30 bg-[#120E15] py-3.5 pl-10 pr-4 text-center text-lg tracking-[0.35em] text-[#FBF7EE] outline-none transition focus:border-[#F5DF98] focus:ring-2 focus:ring-[#D4AF37]/25"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-3.5 py-2.5 text-center text-xs text-rose-200">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={checking || !pin.trim()}
            className="gold-shimmer w-full rounded-xl bg-gold-metallic py-3.5 font-bold text-[#18120B] shadow-lg transition hover:brightness-105 disabled:opacity-50 cursor-pointer"
          >
            {checking ? 'Verificando...' : 'Desbloquear Acesso VIP'}
          </button>
        </form>

        <div className="mt-6 flex items-center justify-center gap-2 rounded-xl border border-white/8 bg-white/[0.03] px-3.5 py-2.5 text-xs text-[#A89B8B]">
          <Shield className="h-4 w-4 shrink-0 text-[#D4AF37]" />
          <span>
            PIN padrão: <strong className="text-[#F5DF98]">{DEFAULT_ORGANIZER_PIN}</strong>
            {backendMode === 'local' ? ' • Modo Local ativo' : ''}
          </span>
        </div>
      </div>
    </div>
  )
}
