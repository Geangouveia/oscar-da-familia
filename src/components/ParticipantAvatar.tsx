import { useState } from 'react'
import { Heart } from 'lucide-react'
import { getParticipantById, type CoupleNominee, type Participant } from '../data/oscarData'

interface ParticipantAvatarProps {
  participant: Participant
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'stage'
  highlight?: boolean
  dimmed?: boolean
  className?: string
}

const SIZE_CLASSES: Record<NonNullable<ParticipantAvatarProps['size']>, string> = {
  xs: 'h-9 w-9 text-xs',
  sm: 'h-12 w-12 text-sm',
  md: 'h-16 w-16 text-lg',
  lg: 'h-20 w-20 sm:h-22 sm:w-22 text-2xl',
  xl: 'h-28 w-28 sm:h-32 sm:w-32 text-3xl',
  stage: 'h-34 w-34 sm:h-48 sm:w-48 md:h-52 md:w-52 text-4xl sm:text-5xl',
}

export function ParticipantAvatar({
  participant,
  size = 'md',
  highlight = false,
  dimmed = false,
  className = '',
}: ParticipantAvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const imgFailed = failedSrc === participant.photo

  return (
    <div
      className={`relative shrink-0 rounded-full p-[2.5px] transition-all duration-300 ${
        highlight
          ? 'bg-gold-metallic shadow-[0_0_24px_rgba(212,175,55,0.55)] scale-[1.03]'
          : 'bg-gradient-to-br from-[#F3D98B]/65 via-[#D4AF37]/35 to-[#6E5015]/50'
      } ${dimmed ? 'opacity-45 grayscale' : ''} ${SIZE_CLASSES[size]} ${className}`}
    >
      <div
        className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-[#151118]"
        style={{
          backgroundImage: `radial-gradient(circle at 30% 25%, ${participant.accentTo}44, transparent 55%), linear-gradient(145deg, ${participant.accentFrom}, #17121A 82%)`,
        }}
      >
        {!imgFailed ? (
          <img
            src={participant.photo}
            alt={participant.name}
            loading="lazy"
            onError={() => setFailedSrc(participant.photo)}
            style={{ objectPosition: participant.photoPosition || '50% 20%' }}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center select-none">
            <span className="font-display font-bold tracking-wider text-[#FBF2D5] drop-shadow">
              {participant.initials}
            </span>
          </div>
        )}
      </div>
    </div>
  )
}

interface CoupleAvatarProps {
  couple: CoupleNominee
  size?: 'sm' | 'md' | 'lg' | 'stage'
  highlight?: boolean
}

export function CoupleAvatar({ couple, size = 'md', highlight = false }: CoupleAvatarProps) {
  const first = getParticipantById(couple.memberIds[0])
  const second = getParticipantById(couple.memberIds[1])

  if (!first || !second) return null

  const overlapClass =
    size === 'stage'
      ? '-ml-10 sm:-ml-12'
      : size === 'lg'
        ? '-ml-6'
        : size === 'md'
          ? '-ml-4'
          : '-ml-3'

  const heartSize =
    size === 'stage'
      ? 'h-12 w-12'
      : size === 'lg'
        ? 'h-8 w-8'
        : 'h-6 w-6'

  return (
    <div className="relative inline-flex items-center justify-center">
      <ParticipantAvatar participant={first} size={size} highlight={highlight} />
      <div className={overlapClass}>
        <ParticipantAvatar participant={second} size={size} highlight={highlight} />
      </div>
      <div
        className={`absolute left-1/2 bottom-0 -translate-x-1/2 translate-y-1/4 flex items-center justify-center rounded-full border border-[#F5DF98]/70 bg-[#8B1A2B] text-[#FBF2D5] shadow-lg ${heartSize}`}
      >
        <Heart className="h-3/5 w-3/5 fill-current" />
      </div>
    </div>
  )
}
