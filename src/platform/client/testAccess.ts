import type { TestAccess } from '../types'
import { usePlatformQuery } from './PlatformProvider'

type TestSalon = NonNullable<TestAccess['salons']>[number]

/** null tant que le serveur n’a pas répondu, ou si l’accès test est coupé. */
export function useTestAccess(intervalMs = 5000): TestSalon[] | null {
  const { data } = usePlatformQuery<TestAccess>('test.access', {}, { intervalMs })
  return data?.enabled ? (data.salons ?? []) : null
}

const MEN = ['Samir', 'Hamza', 'Omar', 'Reda', 'Yassir', 'Ilyas', 'Adam', 'Anas']
const WOMEN = ['Yasmine', 'Salma', 'Imane', 'Nora', 'Sofia', 'Rania', 'Lina', 'Hiba']

export function testFirstName(women: boolean) {
  const list = women ? WOMEN : MEN
  return list[Math.floor(Math.random() * list.length)]
}
