import { it } from 'node:test'
import assert from 'node:assert/strict'
import { allowBrowserRequest, browserEnvironment } from '../scraper-policy'
import { buildTcgplayerAffiliateUrl } from '../affiliate-links'
import { buildImageCandidates, isCardImageUrl, refreshedCardImage } from '../card-images'

it('does not turn malformed legacy destinations into clickable links', () => {
  for (const link of ['https://example.org/tcgplayer.com', 'http://tcgplayer.com/product/1', 'invalid']) {
    assert.equal(buildTcgplayerAffiliateUrl(link), undefined)
  }
  assert.ok(buildTcgplayerAffiliateUrl('https://www.tcgplayer.com/product/1'))
})

it('only displays HTTPS images from the configured card sources', () => {
  for (const imageUrl of [
    'https://example.org/image.jpg',
    'http://product-images.tcgplayer.com/1.jpg',
    'https://storage.googleapis.com/another-bucket/1.jpg',
    'https://storage.googleapis.com/images.pricecharting.com/../other/1600.jpg',
    'https://product-images.tcgplayer.com:9000/1.jpg',
    'https://watchlist.test/_next/image?url=https%3A%2F%2Fexample.org%2F1.jpg',
  ]) {
    assert.equal(isCardImageUrl(imageUrl), false)
    assert.equal(refreshedCardImage(null, imageUrl), undefined)
    assert.deepEqual(buildImageCandidates({ id: 'one', name: 'Test', url: '', imageUrl }), [])
  }
  assert.equal(isCardImageUrl('https://storage.googleapis.com/images.pricecharting.com/abc/1600.jpg'), true)
  assert.equal(isCardImageUrl('https://product-images.tcgplayer.com/1.jpg'), true)
})

it('keeps navigation on product pages and resources on the vendor domain', () => {
  assert.equal(allowBrowserRequest('https://www.tcgplayer.com/product/12/card', 'tcgplayer', true), true)
  assert.equal(allowBrowserRequest('https://mpapi.tcgplayer.com/data', 'tcgplayer', false), true)
  assert.equal(allowBrowserRequest('https://mpapi.tcgplayer.com/data', 'tcgplayer', true), false)
  assert.equal(allowBrowserRequest('https://tcgplayer.com.example.org/data', 'tcgplayer', false), false)
  assert.equal(allowBrowserRequest('https://www.tcgplayer.com/product/12/card', 'pricecharting', true), false)
  assert.equal(allowBrowserRequest('https://127.0.0.1/', 'pricecharting', false), false)
  assert.equal(allowBrowserRequest('https://www.pricecharting.com/game/pokemon/card', 'pricecharting', true), true)
  assert.equal(allowBrowserRequest('https://www.pricecharting.com:8080/game/pokemon/card', 'pricecharting', false), false)
})

it('does not pass database credentials to the browser', () => {
  assert.ok(process.env.DATABASE_URL)
  assert.equal(browserEnvironment().DATABASE_URL, undefined)
})
