import { useMemo } from 'react'
import { resolveFloor } from '../../logic/shops'
import { useApp } from '../../store/AppStore'

export function useShopFloor() {
  const { state } = useApp()
  return useMemo(
    () => resolveFloor(state, state.selectedShopId),
    [state],
  )
}
