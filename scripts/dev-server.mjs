import { createReadStream, statSync } from 'node:fs'
import { createServer as createHttpServer } from 'node:http'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = resolve(fileURLToPath(new URL('../', import.meta.url)))
const allowedTopLevel = new Set(['src', 'public'])
const mimeTypes = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.webp', 'image/webp'],
  ['.ico', 'image/x-icon'],
  ['.webmanifest', 'application/manifest+json; charset=utf-8'],
])

/**
 * Create a local-only static server. It serves index.html plus files below src/ and public/.
 * @param {{ root?: string, host?: string }} options
 */
export function createDevelopmentServer({ root = projectRoot, host = '127.0.0.1' } = {}) {
  const safeRoot = resolve(root)
  const server = createHttpServer((request, response) => {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end('Method not allowed')
      return
    }

    let pathname
    try {
      pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname)
    } catch {
      response.writeHead(400).end('Bad request')
      return
    }

    const relativePath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '')
    const filePath = resolve(safeRoot, relativePath)
    const relativeToRoot = filePath.slice(safeRoot.length).replaceAll('\\', '/')
    const isRootIndex = filePath === resolve(safeRoot, 'index.html')
    const isAllowedDirectory = [...allowedTopLevel].some((directory) =>
      relativeToRoot.startsWith(`/${directory}/`),
    )

    if (!isRootIndex && !isAllowedDirectory) {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found')
      return
    }
    if (filePath !== safeRoot && !filePath.startsWith(`${safeRoot}${sep}`)) {
      response.writeHead(404).end('Not found')
      return
    }

    const contentType = mimeTypes.get(extname(filePath).toLowerCase())
    if (!contentType) {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found')
      return
    }

    try {
      if (!statSync(filePath).isFile()) throw new Error('Not a file')
      response.writeHead(200, {
        'Content-Type': contentType,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
      })
      if (request.method === 'HEAD') response.end()
      else createReadStream(filePath).on('error', () => response.destroy()).pipe(response)
    } catch {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found')
    }
  })

  return { server, host }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const port = Number(process.env.PORT ?? 4173)
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new RangeError('PORT must be a valid TCP port')
  const { server, host } = createDevelopmentServer({ host: '127.0.0.1' })
  server.listen(port, host, () => {
    const address = server.address()
    console.log(`Architect's Pocket is available at http://${host}:${address.port}/`)
  })
}
