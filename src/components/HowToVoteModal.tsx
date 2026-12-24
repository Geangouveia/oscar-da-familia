import { useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Ban,
  Check,
  CheckCircle2,
  HelpCircle,
  Lock,
  Smartphone,
  Sparkles,
  Trophy,
  UserCheck,
  X,
} from 'lucide-react'
import { CATEGORIES } from '../data/oscarData'

interface HowToVoteModalProps {
  initialStep?: number
  onClose: () => void
  onStartVoting: () => void
}

const TOTAL_STEPS = 4

export function HowToVoteModal({
  initialStep = 0,
  onClose,
  onStartVoting,
}: HowToVoteModalProps) {
  const [step, setStep] = useState(Math.min(TOTAL_STEPS - 1, Math.max(0, initialStep)))
  const [demoChoice, setDemoChoice] = useState<'a' | 'b' | null>(null)
  const [demoBlockedShake, setDemoBlockedShake] = useState(false)
  const [demoSealed, setDemoSealed] = useState(false)

  const handleBlockedTap = () => {
    setDemoBlockedShake(true)
    window.setTimeout(() => setDemoBlockedShake(false), 480)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="gala-card relative w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-3xl border-[#F5DF98]/45 p-5 sm:p-7 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between gap-2 pb-4 border-b border-white/10">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#F3D478]">
            <HelpCircle className="h-4 w-4 text-[#D4AF37]" />
            <span>
              Guia Rápido • Passo {step + 1} de {TOTAL_STEPS}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#CFC3B2] hover:bg-white/10 cursor-pointer"
            aria-label="Fechar guia"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Stepper dots */}
        <div className="mt-4 flex items-center justify-center gap-2">
          {[0, 1, 2, 3].map((idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setStep(idx)}
              className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                step === idx
                  ? 'w-10 bg-gold-metallic shadow-[0_0_12px_rgba(212,175,55,0.6)]'
                  : idx < step
                    ? 'w-4 bg-[#D4AF37]/65'
                    : 'w-4 bg-white/15 hover:bg-white/30'
              }`}
              aria-label={`Ir para passo ${idx + 1}`}
            />
          ))}
        </div>

        {/* Step Content */}
        <div key={step} className="animate-stage-enter mt-5 min-h-[295px] flex flex-col justify-between">
          {step === 0 && (
            <div className="text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#F5DF98]/45 bg-[#2A2014] text-[#F5DF98] shadow-lg">
                <UserCheck className="h-7 w-7" />
              </div>
              <h3 className="mt-3.5 font-display text-xl sm:text-2xl font-bold text-gold-gradient">
                1. Toque na Sua Foto para Entrar
              </h3>
              <p className="mt-2 text-sm text-[#D1C4B2] leading-relaxed">
                Na tela inicial, procure o <strong>seu nome e sua foto</strong>, toque no
                card e confirme que é você.
              </p>

              {/* Visual Mini-Preview */}
              <div className="mt-5 mx-auto max-w-xs rounded-2xl border border-[#D4AF37]/30 bg-[#120E15] p-4">
                <div className="flex items-center gap-3 text-left">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gold-metallic font-display font-bold text-[#18120B] shadow">
                    EU
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[#FBF7EE]">Seu Nome Aqui</p>
                    <p className="text-[11px] text-emerald-300 flex items-center gap-1 mt-0.5">
                      <Lock className="h-3 w-3" />
                      Cabine 100% secreta
                    </p>
                  </div>
                  <span className="rounded-lg bg-gold-metallic px-2.5 py-1 text-[11px] font-bold text-[#18120B]">
                    Entrar
                  </span>
                </div>
                <p className="mt-3 border-t border-white/8 pt-2.5 text-[11px] text-[#A89B8B]">
                  Seu nome só serve para garantir <strong>1 voto por pessoa</strong> — ninguém
                  nunca vê em quem você votou!
                </p>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="text-center">
              <h3 className="font-display text-xl sm:text-2xl font-bold text-gold-gradient">
                2. Vote nas {CATEGORIES.length} Categorias
              </h3>
              <p className="mt-1.5 text-sm text-[#D1C4B2]">
                <strong>Experimente abaixo!</strong> Toque em uma pessoa para ver como o voto
                salva na hora (e tente tocar em &ldquo;Você&rdquo; 😉):
              </p>

              {/* Interactive Mini Voting Playground */}
              <div className="mt-4 rounded-2xl border border-[#D4AF37]/30 bg-[#120E15] p-4">
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#F3D478] font-semibold mb-3">
                  😂 Exemplo: Pessoa mais engraçada do ano
                </p>

                <div className="grid grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setDemoChoice('a')}
                    className={`relative flex flex-col items-center rounded-xl p-3 transition cursor-pointer ${
                      demoChoice === 'a'
                        ? 'border-2 border-[#F5DF98] bg-[#302414] shadow-[0_0_20px_rgba(212,175,55,0.4)]'
                        : 'border border-white/10 bg-white/[0.04] hover:border-[#D4AF37]/50'
                    }`}
                  >
                    {demoChoice === 'a' && (
                      <span className="absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-gold-metallic text-[#18120B]">
                        <Check className="h-3 w-3 stroke-[3]" />
                      </span>
                    )}
                    <span className="text-2xl">🧑</span>
                    <span className="mt-1.5 text-xs font-semibold text-[#FBF7EE]">Primo(a)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDemoChoice('b')}
                    className={`relative flex flex-col items-center rounded-xl p-3 transition cursor-pointer ${
                      demoChoice === 'b'
                        ? 'border-2 border-[#F5DF98] bg-[#302414] shadow-[0_0_20px_rgba(212,175,55,0.4)]'
                        : 'border border-white/10 bg-white/[0.04] hover:border-[#D4AF37]/50'
                    }`}
                  >
                    {demoChoice === 'b' && (
                      <span className="absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-gold-metallic text-[#18120B]">
                        <Check className="h-3 w-3 stroke-[3]" />
                      </span>
                    )}
                    <span className="text-2xl">👩</span>
                    <span className="mt-1.5 text-xs font-semibold text-[#FBF7EE]">Tia(o)</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleBlockedTap}
                    className={`relative flex flex-col items-center rounded-xl border border-white/10 bg-white/[0.02] p-3 opacity-60 cursor-not-allowed ${
                      demoBlockedShake ? 'animate-envelope-suspense border-rose-500/70' : ''
                    }`}
                  >
                    <Ban className="absolute top-1.5 right-1.5 h-3.5 w-3.5 text-rose-400" />
                    <span className="text-2xl grayscale">🙋</span>
                    <span className="mt-1.5 text-xs font-semibold text-[#A89B8B]">Você</span>
                  </button>
                </div>

                <div className="mt-3 min-h-[22px] text-xs font-medium">
                  {demoBlockedShake ? (
                    <span className="text-rose-300">
                      🚫 Autovoto bloqueado! Escolha outra pessoa da família.
                    </span>
                  ) : demoChoice ? (
                    <span className="text-emerald-300">
                      ✓ Voto salvo automaticamente! Na votação real já avança para a próxima!
                    </span>
                  ) : (
                    <span className="text-[#A89B8B]">
                      Toque em um dos cards acima para testar 👆
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#F5DF98]/45 bg-[#2A2014] text-[#F5DF98] shadow-lg">
                <Lock className="h-7 w-7" />
              </div>
              <h3 className="mt-3.5 font-display text-xl sm:text-2xl font-bold text-gold-gradient">
                3. Revise e Lacre Seu Envelope
              </h3>
              <p className="mt-2 text-sm text-[#D1C4B2] leading-relaxed">
                Antes de finalizar, você vê o resumo das 25 escolhas e pode trocar qualquer
                voto. Depois, toque em <strong>Lacrar Meu Envelope Secreto</strong>!
              </p>

              {/* Interactive Seal Demo */}
              <div className="mt-5 mx-auto max-w-xs rounded-2xl border border-[#D4AF37]/30 bg-[#120E15] p-4">
                <button
                  type="button"
                  onClick={() => setDemoSealed((s) => !s)}
                  className={`w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition cursor-pointer ${
                    demoSealed
                      ? 'border border-emerald-400/50 bg-emerald-950/60 text-emerald-200'
                      : 'gold-shimmer bg-gold-metallic text-[#18120B] shadow-lg'
                  }`}
                >
                  {demoSealed ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      Envelope Dourado Lacrado! 🏆
                    </>
                  ) : (
                    <>
                      <Lock className="h-4 w-4" />
                      Testar: Lacrar Envelope
                    </>
                  )}
                </button>
                <p className="mt-2.5 text-[11px] text-[#A89B8B]">
                  Se fechar o celular no meio da votação, seus votos continuam salvos de onde
                  você parou!
                </p>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#F5DF98]/45 bg-[#2A2014] text-[#F5DF98] shadow-lg">
                <Trophy className="h-7 w-7" />
              </div>
              <h3 className="mt-3.5 font-display text-xl sm:text-2xl font-bold text-gold-gradient">
                4. Hora da Grande Premiação!
              </h3>
              <p className="mt-2 text-sm text-[#D1C4B2] leading-relaxed">
                Todos os votos se juntam automaticamente na urna oficial para a grande
                revelação no telão com música, suspense e troféus! 🥁🎺
              </p>

              <div className="mt-4 space-y-2 text-left rounded-2xl border border-[#D4AF37]/25 bg-[#120E15] p-4 text-xs text-[#CFC3B2]">
                <p className="flex items-start gap-2">
                  <Smartphone className="h-4 w-4 shrink-0 text-[#D4AF37] mt-0.5" />
                  <span>
                    <strong>Vai emprestar o celular para alguém?</strong> Depois de lacrar seu
                    envelope, toque em <em>&ldquo;Voltar para a Tela Inicial&rdquo;</em> e passe
                    o aparelho!
                  </span>
                </p>
                <p className="flex items-start gap-2">
                  <Sparkles className="h-4 w-4 shrink-0 text-[#D4AF37] mt-0.5" />
                  <span>
                    <strong>Clicou no nome errado?</strong> Sem problema — é só avisar o
                    organizador que ele libera o acesso na hora.
                  </span>
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="mt-6 flex items-center justify-between gap-3 pt-4 border-t border-white/10">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-[#E5DAC8] transition hover:bg-white/10 disabled:opacity-35 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar
          </button>

          {step < TOTAL_STEPS - 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(TOTAL_STEPS - 1, s + 1))}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gold-metallic px-5 py-2.5 text-xs sm:text-sm font-bold text-[#18120B] shadow transition hover:brightness-105 cursor-pointer"
            >
              Próximo passo
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onStartVoting}
              className="gold-shimmer inline-flex items-center gap-2 rounded-xl bg-gold-metallic px-5 py-2.5 text-xs sm:text-sm font-bold text-[#18120B] shadow-lg transition hover:brightness-105 cursor-pointer"
            >
              <Trophy className="h-4 w-4" />
              Entendi! Quero Votar
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
