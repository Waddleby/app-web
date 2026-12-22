// Regenerates src/api/contract.ts from the pinned backend schemas.
// To pin another revision: npm run contract -- ../backend origin/main
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { compile } from 'json-schema-to-typescript'

const files = ['openapi.json', 'requests.schema.json', 'responses.schema.json', 'websocket.schema.json']
const [checkout, revision = 'HEAD'] = process.argv.slice(2)
if (checkout) {
  const git = (...args) => execFileSync('git', ['-C', checkout, ...args], { encoding: 'utf8', maxBuffer: 1 << 24 })
  const commit = git('rev-parse', '--verify', `${revision}^{commit}`).trim()
  for (const file of files) writeFileSync(`contract/${file}`, git('show', `${commit}:contracts/client/v1/${file}`))
  writeFileSync('contract/source.json', JSON.stringify({ repository: 'https://github.com/Waddleby/backend', commit }, null, 2) + '\n')
}

const read = (file) => JSON.parse(readFileSync(`contract/${file}`, 'utf8'))
const api = read('openapi.json')
const schemas = Object.fromEntries(files.slice(1).map((file) => [file, read(file).$defs]))
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
// Requests and responses reuse a few names for different shapes. The request keeps its name with an Input suffix.
const clashes = Object.keys(schemas['requests.schema.json']).filter((name) => {
  const response = schemas['responses.schema.json'][name]
  return response && !same(response, schemas['requests.schema.json'][name])
})
function typeName(ref, file) {
  const [target, name] = [ref.split('#')[0] || file, ref.split('/').at(-1)]
  return target === 'requests.schema.json' && clashes.includes(name) ? name + 'Input' : name
}
// Conditions and length limits have no TypeScript equivalent. Their extra fields become optional.
// The server still enforces them, and tests validate fixtures against the full schemas.
function simplify(value, file) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value
  if (typeof value.$ref === 'string' && /#\/\$defs\/\w+$/.test(value.$ref)) return { ...value, $ref: '#/$defs/' + typeName(value.$ref, file) }
  if (typeof value.type !== 'string' && !value.if && !value.oneOf && !value.anyOf && !value.allOf) return value
  const { if: _if, then, else: otherwise, not: _not, dependentRequired: _dependent, ...rest } = value
  if (value.type === 'array') { delete rest.minItems; delete rest.maxItems }
  for (const [name, schema] of Object.entries({ ...then?.properties, ...otherwise?.properties }))
    if (schema && !rest.properties?.[name]) rest.properties = { ...rest.properties, [name]: schema }
  for (const key of ['allOf', 'anyOf', 'oneOf']) {
    rest[key] = rest[key]?.filter((part) => part.$ref || part.type || part.properties && rest.type !== 'object' || part.const !== undefined || part.enum || part.oneOf)
    if (!rest[key]?.length) delete rest[key]
  }
  return rest
}
const $defs = {}
for (const [file, defs] of Object.entries(schemas))
  for (const [name, schema] of Object.entries(defs))
    $defs[typeName('#/' + name, file)] = JSON.parse(JSON.stringify(schema, (_, value) => simplify(value, file)))
// Each response page is the shared Page with some of its fields guaranteed.
for (const schema of Object.values($defs))
  if (schema.allOf?.length === 1 && schema.allOf[0].$ref === '#/$defs/Page' && schema.required?.every((key) => $defs.Page.properties[key]))
    schema.tsType = `Page & Required<Pick<Page, ${schema.required.map((key) => `'${key}'`).join(' | ')}>>`
const root = {
  type: 'object', additionalProperties: false, $defs,
  properties: Object.fromEntries(Object.keys($defs).map((name) => [name, { $ref: `#/$defs/${name}` }])),
}
const types = await compile(root, 'Contract', {
  bannerComment: '', additionalProperties: false, unreachableDefinitions: false, strictIndexSignatures: true,
  style: { semi: false, singleQuote: true, printWidth: 120 },
})

const params = {}
for (const { $ref } of schemas['websocket.schema.json'].ClientFrame.oneOf) {
  const { method, params: shape } = schemas['websocket.schema.json'][typeName($ref)].properties
  params[method.const] = shape.$ref ? typeName(shape.$ref, 'websocket.schema.json') : 'Empty'
}
const routes = [], methods = []
for (const [path, item] of Object.entries(api.paths))
  for (const [verb, op] of Object.entries(item)) {
    const schema = (content) => content?.['application/json']?.schema?.$ref
    const body = schema(op.requestBody?.content), result = schema(op.responses['200']?.content)
    routes.push(`  '${verb.toUpperCase()} ${path}': { body: ${body ? typeName(body) : 'undefined'}; result: ${result ? typeName(result) : 'null'} }`)
    const method = op['x-websocket-method']
    if (method) methods.push(`  '${method}': { params: ${params[method]}; result: ${typeName(result)} }`)
  }
const text = `// Generated from contract/ by npm run contract. Do not edit.
export const contractVersion = '${api.info.version}'

/** Requests that work over the socket and its HTTP fallback. */
export interface Methods {
${methods.join('\n')}
}

export interface Routes {
${routes.join('\n')}
}

${types.trim()}
`
writeFileSync('src/api/contract.ts', text)
console.log(`Contract ${api.info.version}: ${routes.length} routes, ${methods.length} socket methods, ${Object.keys($defs).length} types`)
