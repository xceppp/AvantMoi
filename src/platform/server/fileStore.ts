import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import type { PlatformState } from '../types.js'
import type { Loaded, StateStore } from './handler.js'

/** Fichier JSON local : un seul processus (serveur de développement). */
export class FileStore implements StateStore {
  private path: string
  private queue: Promise<unknown> = Promise.resolve()

  constructor(path: string) {
    this.path = path
  }

  private exclusive<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(task, task)
    this.queue = run.catch(() => undefined)
    return run
  }

  private async read(): Promise<Loaded> {
    try {
      const raw = JSON.parse(await readFile(this.path, 'utf8')) as {
        version: number
        state: PlatformState
      }
      return { state: raw.state, version: raw.version }
    } catch {
      return { state: null, version: 0 }
    }
  }

  load(): Promise<Loaded> {
    return this.read()
  }

  save(state: PlatformState, expectedVersion: number): Promise<boolean> {
    return this.exclusive(async () => {
      const current = await this.read()
      if (current.version !== expectedVersion) return false
      await mkdir(dirname(this.path), { recursive: true })
      const tmp = `${this.path}.${process.pid}.tmp`
      await writeFile(tmp, JSON.stringify({ version: expectedVersion + 1, state }))
      await rename(tmp, this.path)
      return true
    })
  }
}
