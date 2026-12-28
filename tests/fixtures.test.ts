import { readFileSync } from 'node:fs'
import Ajv from 'ajv/dist/2020.js'
import formats from 'ajv-formats'
import { expect, test } from 'vitest'
import { checked } from '../e2e/fixtures'

const ajv = new Ajv({ inlineRefs: false, strict: false })
formats(ajv)
const root = 'https://contract.invalid/v1/'
for (const name of ['requests', 'responses', 'websocket'])
  ajv.addSchema(JSON.parse(readFileSync(`contract/${name}.schema.json`, 'utf8')), `${root}${name}.schema.json`)

test('the answers of the browser tests follow the contract', () => {
  const wrong = checked.flatMap(([name, value], i) => {
    const validate = ajv.getSchema(`${root}responses.schema.json#/$defs/${name}`)!
    return validate(value) ? [] : [`${name} ${i}: ${ajv.errorsText(validate.errors)}`]
  })
  expect(wrong).toEqual([])
})
