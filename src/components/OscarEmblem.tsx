interface OscarEmblemProps {
  size?: 'sm' | 'md' | 'lg' | 'hero'
  className?: string
}

const DIMS: Record<NonNullable<OscarEmblemProps['size']>, string> = {
  sm: 'h-8 w-8',
  md: 'h-12 w-12',
  lg: 'h-20 w-20',
  hero: 'h-28 w-28 sm:h-32 sm:w-32',
}

/**
 * Custom Art-Deco Oscar Statuette & Golden Laurels SVG emblem
 */
export function OscarStatuette({ size = 'md', className = '' }: OscarEmblemProps) {
  return (
    <svg
      viewBox="0 0 120 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${DIMS[size]} ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="oscarGold" x1="25" y1="8" x2="95" y2="132" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF5CC" />
          <stop offset="28%" stopColor="#F4D374" />
          <stop offset="55%" stopColor="#D4AF37" />
          <stop offset="82%" stopColor="#8E6614" />
          <stop offset="100%" stopColor="#F6DF96" />
        </linearGradient>
        <linearGradient id="pedestalGrad" x1="35" y1="108" x2="85" y2="135" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B2E1E" />
          <stop offset="50%" stopColor="#1B151B" />
          <stop offset="100%" stopColor="#4A381D" />
        </linearGradient>
        <radialGradient id="haloGlow" cx="60" cy="48" r="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F5DF98" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#D4AF37" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Soft golden aura behind statuette */}
      <circle cx="60" cy="52" r="46" fill="url(#haloGlow)" />

      {/* Left Laurel Branch */}
      <path
        d="M36 96 C20 82, 16 58, 25 36"
        stroke="url(#oscarGold)"
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.88"
      />
      <ellipse cx="22" cy="48" rx="4.5" ry="2.2" transform="rotate(-35 22 48)" fill="url(#oscarGold)" />
      <ellipse cx="20" cy="61" rx="4.8" ry="2.3" transform="rotate(-22 20 61)" fill="url(#oscarGold)" />
      <ellipse cx="22" cy="74" rx="4.8" ry="2.3" transform="rotate(-8 22 74)" fill="url(#oscarGold)" />
      <ellipse cx="28" cy="86" rx="4.6" ry="2.2" transform="rotate(14 28 86)" fill="url(#oscarGold)" />

      {/* Right Laurel Branch */}
      <path
        d="M84 96 C100 82, 104 58, 95 36"
        stroke="url(#oscarGold)"
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.88"
      />
      <ellipse cx="98" cy="48" rx="4.5" ry="2.2" transform="rotate(35 98 48)" fill="url(#oscarGold)" />
      <ellipse cx="100" cy="61" rx="4.8" ry="2.3" transform="rotate(22 100 61)" fill="url(#oscarGold)" />
      <ellipse cx="98" cy="74" rx="4.8" ry="2.3" transform="rotate(8 98 74)" fill="url(#oscarGold)" />
      <ellipse cx="92" cy="86" rx="4.6" ry="2.2" transform="rotate(-14 92 86)" fill="url(#oscarGold)" />

      {/* Star Crown above head */}
      <path
        d="M60 6 L62.2 12.2 L68.8 12.4 L63.5 16.3 L65.4 22.5 L60 18.8 L54.6 22.5 L56.5 16.3 L51.2 12.4 L57.8 12.2 Z"
        fill="url(#oscarGold)"
      />

      {/* Head */}
      <ellipse cx="60" cy="34" rx="7.5" ry="9" fill="url(#oscarGold)" />

      {/* Art-Deco Shoulders & Crossed Arms Silhouette */}
      <path
        d="M44 49 C44 45, 51 43, 60 43 C69 43, 76 45, 76 49 L73 62 C72 65, 69 67, 67 68 L66 105 L54 105 L53 68 C51 67, 48 65, 47 62 Z"
        fill="url(#oscarGold)"
      />

      {/* Center Sword/Vertical Highlight Line */}
      <path d="M60 47 L60 103" stroke="#FFF9E2" strokeWidth="1.6" strokeLinecap="round" opacity="0.65" />

      {/* Golden Ring Base */}
      <rect x="44" y="104" width="32" height="5" rx="2.5" fill="url(#oscarGold)" />

      {/* Black & Gold Pedestal */}
      <path d="M40 109 L80 109 L85 130 L35 130 Z" fill="url(#pedestalGrad)" stroke="url(#oscarGold)" strokeWidth="1.6" />
      <rect x="47" y="116" width="26" height="7" rx="1.5" fill="url(#oscarGold)" opacity="0.9" />
    </svg>
  )
}

export function ArtDecoDivider({ label }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 w-full max-w-md mx-auto">
      <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent via-[#D4AF37]/55 to-[#F5DF98]/85" />
      {label ? (
        <span className="font-display text-[10px] sm:text-xs tracking-[0.28em] uppercase text-[#F3D478]">
          ✦ {label} ✦
        </span>
      ) : (
        <span className="text-[#F3D478] text-xs">✦</span>
      )}
      <div className="h-[1px] flex-1 bg-gradient-to-l from-transparent via-[#D4AF37]/55 to-[#F5DF98]/85" />
    </div>
  )
}
