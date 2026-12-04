import { createInitialState } from '../src/data/seed.ts'
import { estimateWait, formatWait } from '../src/logic/queue.ts'

const state = createInitialState()

console.log(
  'usual empty',
  formatWait(
    estimateWait(state, 'usual', 'coupe-homme', 'barber-yassine'),
  ),
)
console.log(
  'first empty',
  formatWait(estimateWait(state, 'first_available', 'coupe-homme', null)),
)
