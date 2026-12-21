import { parseCardUrl } from './card-url'
import { launchBrowser, newCardPage } from './scraper-policy'
import { isCardImageUrl } from './card-images'

export interface PriceChartingData {
  url: string
  name: string
  setDisplay?: string
  cardNumber?: string
  imageUrl?: string
  ungradedPrice?: number
  grade9Price?: number
  grade10Price?: number
  grade7Price?: number
  grade8Price?: number
  grade95Price?: number
}

export async function scrapePriceCharting(url: string): Promise<PriceChartingData> {
  const source = parseCardUrl(url)
  if (source.sourceType !== 'pricecharting') throw new Error('Invalid pricecharting URL')
  url = source.url

  const browser = await launchBrowser()
  // Reduced timeout since we're using faster wait strategies (domcontentloaded instead of networkidle0)
  const timeout = 20000 // 20 seconds
  let timer: ReturnType<typeof setTimeout> | undefined

  try {
    const page = await newCardPage(browser, 'pricecharting')

    const result = await Promise.race([
      (async () => {
        // Use 'domcontentloaded' instead of 'networkidle0' - much faster and doesn't hang
        // 'networkidle0' waits for 500ms of no network requests, which can hang indefinitely
        // on pages with continuous requests (analytics, ads, etc.)
        try {
          await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 10000 })
        } catch {
          // Fallback to 'load' if domcontentloaded fails
          await page.goto(url, { waitUntil: 'load', timeout: 8000 })
        }

        // Wait for price table to appear (reduced timeout since page is already loaded)
        try {
          await page.waitForSelector('#price_data', { timeout: 5000 })
        } catch {
          try {
            await page.waitForSelector('.price', { timeout: 3000 })
          } catch {
            // Continue even if price elements don't appear
          }
        }

        // Wait for product name (reduced timeout)
        try {
          await page.waitForSelector('#product_name', { timeout: 5000 })
        } catch {
          // Continue even if product name doesn't appear
        }

        const data = await page.evaluate(() => {
          // Extract product name
          const nameElement = document.querySelector('#product_name')
          let name = ''
          let setDisplay = ''
          let cardNumber = ''

          if (nameElement) {
            const nameText = nameElement.textContent?.trim() || ''
            // Extract card number from name (e.g., "Mew ex #232")
            const numberMatch = nameText.match(/#(\d+)/)
            cardNumber = numberMatch?.[1] || ''
            
            // Extract set name from the link
            const setLink = nameElement.querySelector('a')
            setDisplay = setLink?.textContent?.trim() || ''
            
            // Clean up the name - remove set name from the end, keep card name and number
            // The structure is typically "Card Name #Number Set Name"
            let cleanName = nameText.trim()
            
            // Remove the set name from the end if it's there
            if (setDisplay && cleanName.endsWith(setDisplay)) {
              cleanName = cleanName.replace(new RegExp(`\\s*${setDisplay.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`), '').trim()
            }
            
            // Format as "Card Name #Number Set Name"
            name = setDisplay ? `${cleanName} ${setDisplay}` : cleanName
          }

          // Extract prices from the price table
          const priceTable = document.querySelector('#price_data')
          let ungradedPrice: number | undefined
          let grade7Price: number | undefined
          let grade8Price: number | undefined
          let grade9Price: number | undefined
          let grade95Price: number | undefined
          let grade10Price: number | undefined

          if (priceTable) {
            // Ungraded price (used_price)
            const ungradedElement = priceTable.querySelector('#used_price .price')
            if (ungradedElement) {
              const priceText = ungradedElement.textContent?.replace(/[^0-9.]/g, '') || ''
              ungradedPrice = priceText ? Number(priceText) : undefined
            }

            // Grade 7 price (complete_price)
            const grade7Element = priceTable.querySelector('#complete_price .price')
            if (grade7Element) {
              const priceText = grade7Element.textContent?.replace(/[^0-9.]/g, '') || ''
              grade7Price = priceText ? Number(priceText) : undefined
            }

            // Grade 8 price (new_price)
            const grade8Element = priceTable.querySelector('#new_price .price')
            if (grade8Element) {
              const priceText = grade8Element.textContent?.replace(/[^0-9.]/g, '') || ''
              grade8Price = priceText ? Number(priceText) : undefined
            }

            // Grade 9 price (graded_price)
            const grade9Element = priceTable.querySelector('#graded_price .price')
            if (grade9Element) {
              const priceText = grade9Element.textContent?.replace(/[^0-9.]/g, '') || ''
              grade9Price = priceText ? Number(priceText) : undefined
            }

            // Grade 9.5 price (box_only_price)
            const grade95Element = priceTable.querySelector('#box_only_price .price')
            if (grade95Element) {
              const priceText = grade95Element.textContent?.replace(/[^0-9.]/g, '') || ''
              grade95Price = priceText ? Number(priceText) : undefined
            }

            // Grade 10 price (manual_only_price)
            const grade10Element = priceTable.querySelector('#manual_only_price .price')
            if (grade10Element) {
              const priceText = grade10Element.textContent?.replace(/[^0-9.]/g, '') || ''
              grade10Price = priceText ? Number(priceText) : undefined
            }
          }

          // Extract image URL.
          // Prefer anchor href because PriceCharting links directly to canonical full-size image.
          let imageUrl = ''
          const imageLinkElement = document.querySelector('#extra-images a[href*="images.pricecharting.com/"]') as HTMLAnchorElement | null
          const coverImageElement = document.querySelector('#product_details .cover img') as HTMLImageElement | null
          const galleryImageElement = document.querySelector('#extra-images img') as HTMLImageElement | null

          const imageCandidate = imageLinkElement?.href || coverImageElement?.src || galleryImageElement?.src || ''
          if (imageCandidate) {
            // If we got thumbnail size, upgrade to full-size image.
            imageUrl = imageCandidate.replace(/\/240\.jpg(?:\?.*)?$/, '/1600.jpg')
          }

          return {
            name,
            setDisplay,
            cardNumber,
            imageUrl,
            ungradedPrice,
            grade7Price,
            grade8Price,
            grade9Price,
            grade95Price,
            grade10Price
          }
        })

        return {
          url,
          name: data.name || 'Unknown Card',
          setDisplay: data.setDisplay || undefined,
          cardNumber: data.cardNumber || undefined,
          imageUrl: isCardImageUrl(data.imageUrl) ? data.imageUrl : undefined,
          ungradedPrice: data.ungradedPrice,
          grade7Price: data.grade7Price,
          grade8Price: data.grade8Price,
          grade9Price: data.grade9Price,
          grade95Price: data.grade95Price,
          grade10Price: data.grade10Price
        }
      })(),
      new Promise<PriceChartingData>((_, reject) => {
        timer = setTimeout(() => reject(new Error('PriceCharting scraping timed out')), timeout)
      })
    ])

    return result as PriceChartingData
  } finally {
    clearTimeout(timer)
    await browser.close()
  }
}
