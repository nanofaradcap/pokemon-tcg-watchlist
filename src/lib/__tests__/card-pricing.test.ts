import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { exportCardsCsv } from '../card-export'
import { extractPrices, priceUpsert, selectPricing } from '../card-pricing'

const old = new Date('2026-01-01')
const recent = new Date('2026-06-01')
const tcg = {
  sourceType: 'tcgplayer',
  productId: null,
  url: 'https://www.tcgplayer.com/product/123/pikachu',
  prices: [
    { priceType: 'market', price: { toNumber: () => 4.5 }, updatedAt: recent },
    { priceType: 'ungraded', price: 9, updatedAt: recent },
    { priceType: 'grade9', price: 10, updatedAt: recent },
  ],
}
const pc = {
  sourceType: 'pricecharting',
  productId: '',
  url: 'https://www.pricecharting.com/game/pokemon-base-set/pikachu-58',
  prices: [
    { priceType: 'market', price: 6, updatedAt: old },
    { priceType: 'ungraded', price: 5, updatedAt: recent },
    { priceType: 'grade9', price: 21.5, updatedAt: old },
    { priceType: 'grade10', price: 55, updatedAt: recent },
  ],
}
const card = { id: '1', name: 'Pikachu', No: '058', imageUrl: null, setDisplay: 'Base Set' }

describe('watchlist and export pricing', () => {
  for (const sources of [[tcg, pc], [pc, tcg]]) {
    it('prefers the right source for each price with ' + sources[0].sourceType + ' first', () => {
      const { pricing, priceUpdatedAt } = selectPricing(sources)
      assert.deepEqual(pricing, { marketPrice: 4.5, ungradedPrice: 5, grade9Price: 21.5, grade10Price: 55 })
      assert.equal(priceUpdatedAt, old)
      const csv = exportCardsCsv([{ ...card, sources }])
      assert.ok(csv.includes('/product/123_in_1000x1000.jpg","Pikachu","$4.50","$5.00","$21.50","$55.00"'))
    })
  }

  it('uses only selected, visible quotes to calculate price age', () => {
    const result = selectPricing([tcg, { ...pc, prices: [
      { priceType: 'market', price: 8, updatedAt: old },
      { priceType: 'grade9', price: 0, updatedAt: old },
      { priceType: 'grade7', price: 6, updatedAt: old },
      { priceType: 'other', price: 4, updatedAt: old },
    ] }])
    assert.equal(result.priceUpdatedAt, recent)
    assert.deepEqual(result.pricing, { marketPrice: 4.5, ungradedPrice: 9, grade9Price: 10, grade7Price: 6 })
    assert.deepEqual(selectPricing([]), { pricing: {}, priceUpdatedAt: null })
  })

  it('maps all supported price types and drops missing or invalid scrape results', () => {
    const prices = extractPrices({
      marketPrice: 1, ungradedPrice: 2, grade7Price: 3, grade8Price: 4,
      grade9Price: 5, grade95Price: 6, grade10Price: 7, unsupported: 8,
    })
    assert.deepEqual(prices.map(p => p.priceType), ['market', 'ungraded', 'grade7', 'grade8', 'grade9', 'grade95', 'grade10'])
    assert.deepEqual(priceUpsert('s', prices[5]), {
      where: { sourceId_priceType: { sourceId: 's', priceType: 'grade95' } },
      update: { price: 6 }, create: { sourceId: 's', priceType: 'grade95', price: 6 },
    })
    assert.deepEqual(extractPrices({
      marketPrice: 0, ungradedPrice: NaN, grade7Price: -1, grade8Price: Infinity, grade9Price: '9',
    }), [])
  })

  it('quotes multiline CSV text and keeps formula-like names literal', () => {
    const csv = exportCardsCsv([{ ...card, name: '  =1+1', setDisplay: 'A, "B"\nC', sources: [] }])
    assert.ok(csv.includes(`"—","'  =1+1","—","—","—","—","A, ""B""\nC","058",""`))
    assert.equal(exportCardsCsv([]).split('\r\n').length, 1)
  })
})
