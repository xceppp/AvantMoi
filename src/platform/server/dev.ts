import type { IncomingMessage, ServerResponse } from 'node:http'
import { resolve } from 'node:path'
import { FileStore } from './fileStore.js'
import { testAccessFromEnv } from './handler.js'
import { handleNode } from './node.js'
import { sheetStoreFromEnv } from './sheetStore.js'
import { sheetsUrlFromEnv } from './sheets.js'

/** En local, un fichier ; `AVANTMOI_STORE=sheet` utilise la Google Sheet comme en production. */
const store =
  (process.env.AVANTMOI_STORE === 'sheet' ? sheetStoreFromEnv() : null) ??
  new FileStore(
    resolve(process.cwd(), process.env.AVANTMOI_DATA_FILE ?? '.data/platform-dev.json'),
  )

export function handleDev(req: IncomingMessage, res: ServerResponse) {
  return handleNode(req, res, store, {
    sheetsUrl: sheetsUrlFromEnv(),
    testAccess: testAccessFromEnv(),
  })
}
