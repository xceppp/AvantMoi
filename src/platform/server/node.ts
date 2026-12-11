import type { IncomingMessage, ServerResponse } from 'node:http'
import { handleApi } from './handler.js'
import type { ApiHooks, StateStore } from './handler.js'

async function readBody(req: IncomingMessage & { body?: unknown }): Promise<unknown> {
  if (req.body !== undefined) {
    return typeof req.body === 'string' ? JSON.parse(req.body) : req.body
  }
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk as Buffer)
  const text = Buffer.concat(chunks).toString('utf8')
  return text ? JSON.parse(text) : {}
}

function header(req: IncomingMessage, name: string) {
  const value = req.headers[name]
  return Array.isArray(value) ? value[0] : (value ?? null)
}

export async function handleNode(
  req: IncomingMessage,
  res: ServerResponse,
  store: StateStore | null,
  hooks: ApiHooks = {},
) {
  const send = (status: number, body: unknown) => {
    res.statusCode = status
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    res.end(JSON.stringify(body))
  }
  if (req.method !== 'POST') {
    send(405, { ok: false, code: 'method', message: 'POST attendu.' })
    return
  }
  try {
    const payload = await readBody(req)
    const bearer = header(req, 'authorization')
    const result = await handleApi(store, payload, {
      token: bearer?.startsWith('Bearer ') ? bearer.slice(7) : null,
      kioskKey: header(req, 'x-kiosk-key'),
    }, hooks)
    send(result.status, result.body)
  } catch (error) {
    console.error('[avantmoi-api]', error)
    send(500, { ok: false, code: 'server', message: 'Erreur du serveur. Réessayez.' })
  }
}
