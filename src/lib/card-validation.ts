import { z } from 'zod'
import { parseCardUrl } from './card-url'

export const Profiles = ['Chen', 'Tiff', 'Pho', 'Ying', 'Son', 'Candice', 'Claude', 'Rachel', 'Roxanne', 'Connor'] as const

export const cardUrlSchema = z.string().trim().max(2048).refine((url) => {
  try {
    parseCardUrl(url)
    return true
  } catch {
    return false
  }
}, 'Use an HTTPS TCGplayer product or PriceCharting card URL')
