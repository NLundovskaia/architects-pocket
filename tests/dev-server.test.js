import test from 'node:test'
import assert from 'node:assert/strict'
import { createDevelopmentServer } from '../scripts/dev-server.mjs'

 test('development server serves the app and allows only intended static folders', async (t) => {
  const { server } = createDevelopmentServer()
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())))
  const address = server.address()
  const base = `http://127.0.0.1:${address.port}`

  const page = await fetch(`${base}/`)
  assert.equal(page.status, 200)
  assert.match(page.headers.get('content-type'), /text\/html/)
  assert.match(await page.text(), /Architect's Pocket/)

  const moduleResponse = await fetch(`${base}/src/state/app-state.js`)
  assert.equal(moduleResponse.status, 200)
  assert.match(moduleResponse.headers.get('content-type'), /javascript/)

  assert.equal((await fetch(`${base}/sources/module-01-glossary.pdf`)).status, 404)
  assert.equal((await fetch(`${base}/docs/requirements.md`)).status, 404)
  assert.equal((await fetch(`${base}/package.json`)).status, 404)
  assert.equal((await fetch(`${base}/src/../../sources/module-01-glossary.pdf`)).status, 404)
})
