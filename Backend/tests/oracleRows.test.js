const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeRows } = require('../utils/oracleRows');

test('normalizes Oracle object row keys to lower-case JSON keys', () => {
  assert.deepEqual(
    normalizeRows([{ ID: 7, MEDICINE_NAME: 'Panadol', UNIT_PRICE: 25.5 }]),
    [{ id: 7, medicine_name: 'Panadol', unit_price: 25.5 }]
  );
});

test('normalizes an empty result set', () => {
  assert.deepEqual(normalizeRows([]), []);
});
