import { it } from 'node:test'
import assert from 'node:assert/strict'
import { csvCell } from '../csv'

it('keeps external text and spreadsheet operators inside quoted text cells', () => {
  assert.equal(csvCell('Pikachu, "Base"'), '"Pikachu, ""Base"""')
  assert.equal(csvCell('$12.00'), '"$12.00"')
  for (const text of ['=1+1', ' +2', '-1', '@name', '\tdata', '\rvalue', '\n1', ' ＝1']) {
    assert.equal(csvCell(text), '"\'' + text + '"')
  }
})
