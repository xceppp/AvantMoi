import type { IncomingMessage, ServerResponse } from 'node:http'
import { waitUntil } from '@vercel/functions'
import { testAccessFromEnv } from '../src/platform/server/handler.js'
import { handleNode } from '../src/platform/server/node.js'
import { redisStoreFromEnv } from '../src/platform/server/redisStore.js'
import { sheetsUrlFromEnv } from '../src/platform/server/sheets.js'

const store = redisStoreFromEnv()
const sheetsUrl = sheetsUrlFromEnv()
const testAccess = testAccessFromEnv()

export default function handler(req: IncomingMessage, res: ServerResponse) {
  return handleNode(req, res, store, { sheetsUrl, testAccess, defer: waitUntil })
}
