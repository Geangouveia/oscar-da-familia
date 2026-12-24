import {
  EVENT_SUBTITLE,
  EVENT_TITLE,
  getParticipantById,
  parseDynamicCoupleId,
  type Category,
  type CoupleNominee,
  type Participant,
} from '../data/oscarData'

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

function drawRoundedTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
): number {
  const words = text.split(' ')
  let line = ''
  let currentY = y

  for (let n = 0; n < words.length; n++) {
    const testLine = line ? `${line} ${words[n]}` : words[n]
    const metrics = ctx.measureText(testLine)
    if (metrics.width > maxWidth && line) {
      ctx.fillText(line, x, currentY)
      line = words[n]
      currentY += lineHeight
    } else {
      line = testLine
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY)
    currentY += lineHeight
  }
  return currentY
}

function drawPortraitCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  person: Participant,
  img: HTMLImageElement | null
) {
  // Golden outer glow ring
  ctx.save()
  ctx.shadowColor = 'rgba(212, 175, 55, 0.55)'
  ctx.shadowBlur = 40
  const ringGrad = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius)
  ringGrad.addColorStop(0, '#FFF2BE')
  ringGrad.addColorStop(0.5, '#D4AF37')
  ringGrad.addColorStop(1, '#8E6614')
  ctx.beginPath()
  ctx.arc(cx, cy, radius + 9, 0, Math.PI * 2)
  ctx.fillStyle = ringGrad
  ctx.fill()
  ctx.restore()

  // Clip inner circle
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, radius, 0, Math.PI * 2)
  ctx.closePath()
  ctx.clip()

  if (img) {
    const posParts = (person.photoPosition || '50% 20%').split(/\s+/)
    const posX = (parseFloat(posParts[0]) || 50) / 100
    const posY = (parseFloat(posParts[1]) || 20) / 100

    const targetSize = radius * 2
    const aspect = img.width / img.height
    let drawW = targetSize
    let drawH = targetSize
    if (aspect > 1) {
      drawW = targetSize * aspect
    } else {
      drawH = targetSize / aspect
    }
    const dx = cx - radius - (drawW - targetSize) * posX
    const dy = cy - radius - (drawH - targetSize) * posY
    ctx.drawImage(img, dx, dy, drawW, drawH)
  } else {
    const bg = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius)
    bg.addColorStop(0, person.accentFrom)
    bg.addColorStop(1, '#17121A')
    ctx.fillStyle = bg
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2)

    ctx.fillStyle = '#FBF2D5'
    ctx.font = `700 ${Math.round(radius * 0.72)}px Cinzel, Georgia, serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(person.initials, cx, cy + 4)
  }
  ctx.restore()
}

/**
 * Generates an official 1080x1350 Oscar Winner Cinema Poster PNG
 * ready to share on WhatsApp / Instagram Stories!
 */
export async function downloadWinnerPoster(options: {
  category: Category
  winnerIds: string[]
  couples: CoupleNominee[]
  votesCount?: number
  totalVotes?: number
}) {
  const { category, winnerIds, couples, votesCount, totalVotes } = options
  const W = 1080
  const H = 1350
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  // 1. Deep Obsidian & Red-Carpet Velvet Background
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H)
  bgGrad.addColorStop(0, '#0D0A0F')
  bgGrad.addColorStop(0.5, '#140E16')
  bgGrad.addColorStop(1, '#1A0B10')
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, W, H)

  // Golden top radial spotlight
  const topGlow = ctx.createRadialGradient(W / 2, 180, 40, W / 2, 320, 620)
  topGlow.addColorStop(0, 'rgba(245, 223, 152, 0.25)')
  topGlow.addColorStop(0.5, 'rgba(212, 175, 55, 0.08)')
  topGlow.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = topGlow
  ctx.fillRect(0, 0, W, H)

  // Bottom crimson red-carpet glow
  const bottomGlow = ctx.createRadialGradient(W / 2, H, 50, W / 2, H - 100, 560)
  bottomGlow.addColorStop(0, 'rgba(139, 26, 43, 0.42)')
  bottomGlow.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = bottomGlow
  ctx.fillRect(0, 0, W, H)

  // Subtle decorative starlight speckles
  for (let i = 0; i < 65; i++) {
    const sx = (i * 173 + 97) % W
    const sy = (i * 251 + 43) % H
    const sr = (i % 3) + 1
    ctx.fillStyle = `rgba(245, 223, 152, ${0.15 + (i % 5) * 0.09})`
    ctx.beginPath()
    ctx.arc(sx, sy, sr, 0, Math.PI * 2)
    ctx.fill()
  }

  // 2. Art-Deco Double Golden Frame
  const frameGrad = ctx.createLinearGradient(0, 0, W, H)
  frameGrad.addColorStop(0, '#F5DF98')
  frameGrad.addColorStop(0.5, '#B68B26')
  frameGrad.addColorStop(1, '#F5DF98')

  ctx.strokeStyle = frameGrad
  ctx.lineWidth = 4
  ctx.strokeRect(42, 42, W - 84, H - 84)
  ctx.lineWidth = 1.5
  ctx.globalAlpha = 0.55
  ctx.strokeRect(58, 58, W - 116, H - 116)
  ctx.globalAlpha = 1

  // Corner gold accents
  const corners = [
    [42, 42, 1, 1],
    [W - 42, 42, -1, 1],
    [42, H - 42, 1, -1],
    [W - 42, H - 42, -1, -1],
  ]
  ctx.fillStyle = '#F5DF98'
  for (const [cx, cy, dx, dy] of corners) {
    ctx.fillRect(cx + (dx > 0 ? 10 : -46), cy + (dy > 0 ? 10 : -14), 36, 4)
    ctx.fillRect(cx + (dx > 0 ? 10 : -14), cy + (dy > 0 ? 10 : -46), 4, 36)
  }

  // 3. Header Title
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#D4AF37'
  ctx.font = '600 24px "Plus Jakarta Sans", sans-serif'
  ctx.fillText(`✦  ${EVENT_SUBTITLE.toUpperCase()}  ✦`, W / 2, 128)

  const titleGrad = ctx.createLinearGradient(240, 140, 840, 210)
  titleGrad.addColorStop(0, '#FFF5CC')
  titleGrad.addColorStop(0.5, '#D4AF37')
  titleGrad.addColorStop(1, '#F5DF98')
  ctx.fillStyle = titleGrad
  ctx.font = '700 62px Cinzel, Georgia, serif'
  ctx.fillText(EVENT_TITLE.toUpperCase(), W / 2, 206)

  // Hairline divider
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.45)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(220, 244)
  ctx.lineTo(W - 220, 244)
  ctx.stroke()

  // Category Pill
  ctx.fillStyle = '#E8D6A4'
  ctx.font = '600 26px "Plus Jakarta Sans", sans-serif'
  ctx.fillText(
    winnerIds.length > 1
      ? '⚡ EMPATE HISTÓRICO — VENCEDORES NA CATEGORIA ⚡'
      : '🏆 VENCEDOR OFICIAL NA CATEGORIA 🏆',
    W / 2,
    304
  )

  ctx.fillStyle = '#FBF7EE'
  ctx.font = '700 44px "Playfair Display", Georgia, serif'
  drawRoundedTextLines(ctx, `${category.emoji} ${category.title}`, W / 2, 372, 860, 56)

  // 4. Portrait(s)
  const centerY = 675
  const names: string[] = []

  if (category.kind === 'couple' && winnerIds.length === 1) {
    const couple = parseDynamicCoupleId(winnerIds[0], couples)
    if (couple) {
      names.push(couple.name)
      const p1 = getParticipantById(couple.memberIds[0])
      const p2 = getParticipantById(couple.memberIds[1])
      if (p1 && p2) {
        const [img1, img2] = await Promise.all([loadImage(p1.photo), loadImage(p2.photo)])
        drawPortraitCircle(ctx, W / 2 - 135, centerY, 170, p1, img1)
        drawPortraitCircle(ctx, W / 2 + 135, centerY, 170, p2, img2)
      }
    }
  } else {
    const people = winnerIds
      .map((id) => getParticipantById(id))
      .filter((p): p is Participant => Boolean(p))
    const imgs = await Promise.all(people.map((p) => loadImage(p.photo)))

    if (people.length === 1) {
      names.push(people[0].name)
      drawPortraitCircle(ctx, W / 2, centerY, 210, people[0], imgs[0])
    } else if (people.length >= 2) {
      const visible = people.slice(0, 3)
      const r = visible.length === 2 ? 165 : 132
      const spacing = visible.length === 2 ? 310 : 275
      const startX = W / 2 - ((visible.length - 1) * spacing) / 2
      visible.forEach((p, idx) => {
        names.push(p.name)
        drawPortraitCircle(ctx, startX + idx * spacing, centerY, r, p, imgs[idx])
      })
    }
  }

  // 5. Winner Name Banner
  const winnerDisplayName = names.join(' & ') || 'Vencedor'
  ctx.fillStyle = titleGrad
  ctx.font = '700 68px Cinzel, Georgia, serif'
  drawRoundedTextLines(ctx, winnerDisplayName, W / 2, 995, 920, 76)

  if (votesCount && totalVotes) {
    const pct = Math.round((votesCount / totalVotes) * 100)
    ctx.fillStyle = '#D9CCB9'
    ctx.font = '500 28px "Plus Jakarta Sans", sans-serif'
    ctx.fillText(
      `Eleito pela família com ${votesCount} voto${votesCount === 1 ? '' : 's'} (${pct}%)`,
      W / 2,
      1115
    )
  }

  // Footer
  ctx.fillStyle = '#9E8E78'
  ctx.font = 'italic 26px "Playfair Display", Georgia, serif'
  ctx.fillText('“Uma noite de risadas, emoção e memórias eternas em família.”', W / 2, 1215)

  ctx.fillStyle = '#D4AF37'
  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif'
  ctx.fillText('🎄 FELIZ NATAL • CERTIFICADO OFICIAL DO OSCAR DA FAMÍLIA GOMES 🏆', W / 2, 1268)

  // Trigger download
  const slug = `${category.id}-${winnerDisplayName}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')

  const link = document.createElement('a')
  link.download = `oscar-da-familia-${slug}.png`
  link.href = canvas.toDataURL('image/png')
  link.click()
}
