import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { validProfile } from '../profile-storage'
import { formatLastUpdated, selectCards, type WatchlistCard } from '../watchlist'

const cards: WatchlistCard[] = [
  { id: '1', name: 'Pikachu', url: '', No: '58', setDisplay: 'Base Set', marketPrice: 3, ungradedPrice: 8 },
  { id: '2', name: 'Lugia', url: '', No: '142', marketPrice: 5 },
  { id: '3', name: 'Eevee', url: '' },
  { id: '4', name: 'Pikachu', url: '', No: '171', setDisplay: '151', ungradedPrice: 0 },
]
const byName = { key: 'name', direction: 'asc' } as const

describe('watchlist', () => {
  it('matches terms across names, sets and numbers without reordering the cache', () => {
    assert.deepEqual(selectCards(cards, '  #58  bASe PIKA ', byName), [cards[0]])
    assert.deepEqual(selectCards(cards, '151', byName), [cards[3]])
    assert.deepEqual(selectCards(cards, 'Pika 142', byName), [])
    assert.deepEqual(selectCards(cards, '  ', byName).map(c => c.name), ['Eevee', 'Lugia', 'Pikachu', 'Pikachu'])
    assert.deepEqual(cards.map(c => c.id), ['1', '2', '3', '4'])
  })

  it('sorts merged cards by ungraded price, with missing prices last in either direction', () => {
    const order = (direction: 'asc' | 'desc') => selectCards(cards, '', { key: 'price', direction }).map(c => c.id)
    assert.deepEqual(order('asc'), ['4', '2', '1', '3'])
    assert.deepEqual(order('desc'), ['1', '2', '4', '3'])
  })

  it('keeps the initial date independent of local time and updates after hydration', () => {
    const time = new Date('2026-12-01T00:10:00Z')
    assert.equal(formatLastUpdated(time, null), 'Dec 1')
    assert.equal(formatLastUpdated(time.toISOString(), null), 'Dec 1')
    assert.equal(formatLastUpdated(time, time.getTime() + 120000), '2m ago')
    assert.equal(formatLastUpdated(time, time.getTime() + 86400000), '1d ago')
    assert.equal(formatLastUpdated('invalid', null), 'not yet synced')
    assert.equal(formatLastUpdated(undefined, Date.now()), 'not yet synced')
  })

  it('decodes saved selections and rejects malformed or out-of-scope profiles', () => {
    assert.equal(validProfile('home', '%43hen'), 'Chen')
    assert.equal(validProfile('home', '%'), undefined)
    assert.equal(validProfile('work', 'Chen'), undefined)
    assert.equal(validProfile('home', 'Connor'), undefined)
    assert.equal(validProfile('work', 'Connor'), 'Connor')
  })
})
