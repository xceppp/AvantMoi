import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { createGuestPlaces } from '../data/shops'
import { createInitialState, STORAGE_KEY } from '../data/seed'
import { canonicalPhone, isValidAccountPhone } from '../logic/phone'
import {
  estimateWait,
  nextEligibleTicket,
  peopleAheadForTicket,
} from '../logic/queue'
import {
  loadSheetsConfig,
  pingSheets,
  queueSheetsSync,
  saveSheetsConfig,
  syncStateToSheets,
  type SheetActivityEvent,
} from '../services/googleSheets'
import {
  commitFloorTickets,
  findOpenTicket,
  findTicket,
  resolveFloor,
  stampFloorTickets,
} from '../logic/shops'
import type {
  AppState,
  ClientLocation,
  ClientStep,
  DirectoryShop,
  ShopBrowse,
  TicketPreference,
  UserAccount,
  UserRole,
} from '../types'

function track(
  state: AppState,
  event: Omit<SheetActivityEvent, 'actor'>,
): AppState {
  const actor =
    state.accounts.find((a) => a.id === state.sessionAccountId) ?? null
  queueSheetsSync(state, { ...event, actor })
  return state
}

interface AppStoreValue {
  state: AppState
  session: UserAccount | null
  loginWithPhone: (
    phone: string,
    name?: string,
    expectedRole?: UserRole,
  ) => { ok: true } | { ok: false; error: string }
  logout: () => void
  setClientStep: (step: ClientStep) => void
  selectService: (serviceId: string) => void
  selectPreference: (preference: TicketPreference) => void
  selectUsualBarber: (barberId: string) => void
  takeTicket: (preference?: TicketPreference) => void
  cancelMyTicket: () => void
  enterShop: (shopId: string) => void
  leaveShop: () => void
  toggleFavorite: (shopId: string) => void
  setShopBrowse: (browse: ShopBrowse) => void
  setClientLocation: (location: ClientLocation) => void
  setDirectory: (shops: DirectoryShop[]) => void
  focusMyTicket: () => void
  dismissAlert: () => void
  clearQueue: () => void
  toggleRuleInfo: () => void
  createBarberAccount: (input: {
    name: string
    phone: string
  }) => { ok: true } | { ok: false; error: string }
  setBarberActive: (barberId: string, active: boolean) => void
  addWalkIn: (
    label: string,
    preference: TicketPreference,
    barberId?: string,
  ) => void
  callNext: (barberId: string) => void
  startService: (barberId: string) => void
  finishService: (barberId: string) => void
  markAbsentOrSkip: (ticketId: string) => void
  setBarberWorkStatus: (
    barberId: string,
    workStatus: 'available' | 'off',
  ) => void
  notifyNextClient: (
    barberId: string,
  ) => { ok: true; clientLabel: string } | { ok: false; error: string }
  clearAccountNotification: () => void
  configureSheetsUrl: (
    url: string,
  ) => Promise<{ ok: true } | { ok: false; error: string }>
  syncNow: () => Promise<{ ok: true } | { ok: false; error: string }>
}

const AppStore = createContext<AppStoreValue | null>(null)

function refreshWaitingEstimates(state: AppState): AppState {
  const now = Date.now()
  const tickets = state.tickets.map((t) => {
    if (t.status !== 'waiting') return t
    const est = estimateWait(
      state,
      t.preference,
      t.serviceId,
      t.preferredBarberId,
      t.id,
    )
    return {
      ...t,
      estimateAnchorAt: now,
      estimateMaxMinutes: est.canComeNow ? 0 : est.maxMinutes,
    }
  })
  return { ...state, tickets, lastEstimateUpdatedAt: now }
}

/** Un numéro = un seul compte (garde le plus ancien). */
function dedupeAccountsByPhone(accounts: UserAccount[]): UserAccount[] {
  const byPhone = new Map<string, UserAccount>()
  for (const account of accounts) {
    const prev = byPhone.get(account.phone)
    if (!prev || account.createdAt < prev.createdAt) {
      byPhone.set(account.phone, account)
    }
  }
  return Array.from(byPhone.values())
}

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return createInitialState()
    const parsed = JSON.parse(raw) as AppState
    if (!parsed?.salon || !Array.isArray(parsed.accounts)) {
      return createInitialState()
    }
    const accounts = dedupeAccountsByPhone(parsed.accounts ?? [])
    const keptIds = new Set(accounts.map((a) => a.id))
    const tickets = (parsed.tickets ?? []).map((t) => ({
      ...t,
      shopId: t.shopId || parsed.salon.id,
      comingSoonNotifiedAt: t.comingSoonNotifiedAt ?? null,
      estimateAnchorAt: t.estimateAnchorAt ?? null,
      estimateMaxMinutes: t.estimateMaxMinutes ?? null,
      completedAt:
        t.completedAt ?? (t.status === 'completed' ? t.createdAt : null),
    }))
    const seedPlaces = createGuestPlaces(Date.now())
    const savedPlaces = parsed.places ?? []
    const places = seedPlaces.map((shop) => {
      const prev = savedPlaces.find((item) => item.id === shop.id)
      if (!prev) return shop
      return {
        ...shop,
        barbers: prev.barbers?.length ? prev.barbers : shop.barbers,
        tickets: (prev.tickets ?? []).map((t) => ({
          ...t,
          shopId: t.shopId || shop.id,
        })),
      }
    })
    let clientStep = parsed.clientStep ?? 'discover'
    let selectedShopId = parsed.selectedShopId ?? null
    if (clientStep === 'home' && !parsed.selectedShopId) {
      clientStep = 'discover'
    }
    if (
      (clientStep === 'ticket' || clientStep === 'done') &&
      !selectedShopId
    ) {
      selectedShopId = 'salon-atlas'
    }
    return {
      ...parsed,
      accounts,
      tickets,
      places,
      favoriteShopIds: parsed.favoriteShopIds ?? [],
      selectedShopId,
      clientLocation: parsed.clientLocation?.exact
        ? {
            ...parsed.clientLocation,
            label: parsed.clientLocation.label || 'Votre position',
          }
        : parsed.clientLocation?.label
          ? parsed.clientLocation
          : null,
      directory: parsed.directory ?? [],
      shopBrowse: parsed.shopBrowse ?? 'nearby',
      clientStep,
      sessionAccountId:
        parsed.sessionAccountId && keptIds.has(parsed.sessionAccountId)
          ? parsed.sessionAccountId
          : null,
      alert: null,
      notificationsByAccountId: parsed.notificationsByAccountId ?? {},
      showRuleInfo: parsed.showRuleInfo ?? false,
      barbers: (parsed.barbers ?? []).map((b) => ({
        ...b,
        serviceStartedAt: b.serviceStartedAt ?? null,
        serviceDurationMinutes: b.serviceDurationMinutes ?? null,
      })),
    }
  } catch {
    return createInitialState()
  }
}

function maybeAlertForClient(state: AppState): AppState {
  if (!state.myTicketId || !state.sessionAccountId) return state
  const session = state.accounts.find((a) => a.id === state.sessionAccountId)
  if (!session || session.role !== 'client') return state

  const mine = state.tickets.find((t) => t.id === state.myTicketId)
  if (!mine || mine.status === 'cancelled' || mine.status === 'completed') {
    return state
  }

  if (mine.status === 'called') {
    return { ...state, alert: 'Votre tour approche — on vous appelle' }
  }

  if (mine.status === 'waiting') {
    const ahead = peopleAheadForTicket(state.tickets, mine, state.barbers)
    if (ahead === 0) {
      return { ...state, alert: 'Votre tour approche' }
    }
  }
  return state
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(() => loadState())

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  }, [state])

  const session = useMemo(
    () =>
      state.accounts.find((a) => a.id === state.sessionAccountId && a.active) ??
      null,
    [state.accounts, state.sessionAccountId],
  )

  const loginWithPhone = useCallback(
    (phone: string, name?: string, expectedRole?: UserRole) => {
      const normalized = canonicalPhone(phone)
      if (!isValidAccountPhone(normalized)) {
        return {
          ok: false as const,
          error: normalized.startsWith('+')
            ? 'Entrez un numéro valide pour ce pays.'
            : 'Entrez un numéro marocain valide (ex. 06XXXXXXXX).',
        }
      }

      let error: string | null = null
      setState((s) => {
        const existing = s.accounts.find((a) => a.phone === normalized)

        if (existing && !existing.active) {
          error = 'Ce compte est désactivé. Contactez le gérant du salon.'
          return s
        }

        if (existing) {
          if (expectedRole && existing.role !== expectedRole) {
            error =
              expectedRole === 'admin'
                ? 'Ce numéro n’est pas un compte gérant. Utilisez /admin avec le numéro admin.'
                : expectedRole === 'barber'
                  ? 'Ce numéro n’est pas un compte coiffeur. Demandez au gérant de vous créer un accès.'
                  : 'Ce numéro a déjà un compte. Un seul compte par numéro — connectez-vous à l’espace correspondant.'
            return s
          }

          // Même numéro = même compte (jamais de 2e inscription)
          const openTicket =
            existing.role === 'client'
              ? findOpenTicket(
                  { ...s, tickets: s.tickets, places: s.places },
                  existing.id,
                )
              : null
          return track(
            {
              ...s,
              sessionAccountId: existing.id,
              clientStep: openTicket ? 'ticket' : 'discover',
              selectedShopId: openTicket?.shopId ?? null,
              alert: null,
              myTicketId: openTicket?.id ?? null,
            },
            {
              event: 'login',
              summary: `Connexion ${existing.role} · ${existing.name}`,
              entityType: 'account',
              entityId: existing.id,
              payload: { reusedExistingAccount: true },
            },
          )
        }

        // Nouveau numéro : uniquement sur l’espace client
        if (expectedRole && expectedRole !== 'client') {
          error =
            expectedRole === 'admin'
              ? 'Aucun compte gérant pour ce numéro.'
              : 'Aucun compte coiffeur pour ce numéro. Le gérant doit d’abord le créer.'
          return s
        }

        // Sécurité : refuse toute création si le numéro existe déjà (doublon)
        if (s.accounts.some((a) => a.phone === normalized)) {
          error =
            'Ce numéro a déjà un compte. Un seul compte client par numéro.'
          return s
        }

        const id = `acc-client-${Date.now()}`
        const account: UserAccount = {
          id,
          phone: normalized,
          name: name?.trim() || `Client ${normalized.slice(-4)}`,
          role: 'client',
          barberId: null,
          active: true,
          createdAt: Date.now(),
        }
        return track(
          {
            ...s,
            accounts: dedupeAccountsByPhone([...s.accounts, account]),
            sessionAccountId: id,
            clientStep: 'discover',
            myTicketId: null,
            selectedServiceId: null,
            selectedPreference: null,
            alert: null,
          },
          {
            event: 'client_registered',
            summary: `Nouveau client · ${account.name} · ${account.phone}`,
            entityType: 'account',
            entityId: id,
          },
        )
      })

      if (error) return { ok: false as const, error }
      return { ok: true as const }
    },
    [],
  )

  const logout = useCallback(() => {
    setState((s) => {
      const actor = s.accounts.find((a) => a.id === s.sessionAccountId)
      const next = {
        ...s,
        sessionAccountId: null,
        alert: null,
        clientStep: 'discover' as const,
        selectedServiceId: null,
        selectedPreference: null,
      }
      if (actor) {
        queueSheetsSync(next, {
          event: 'logout',
          summary: `Déconnexion · ${actor.name}`,
          entityType: 'account',
          entityId: actor.id,
          actor,
        })
      }
      return next
    })
  }, [])

  const setClientStep = useCallback((clientStep: ClientStep) => {
    setState((s) => ({ ...s, clientStep }))
  }, [])

  const selectService = useCallback((serviceId: string) => {
    setState((s) => ({
      ...s,
      selectedServiceId: serviceId,
      selectedPreference: null,
      clientStep: 'compare',
    }))
  }, [])

  const selectPreference = useCallback((preference: TicketPreference) => {
    setState((s) => ({ ...s, selectedPreference: preference }))
  }, [])

  const selectUsualBarber = useCallback((barberId: string) => {
    setState((s) => ({ ...s, selectedUsualBarberId: barberId }))
  }, [])

  const takeTicket = useCallback((preference?: TicketPreference) => {
    setState((s) => {
      const selectedPreference = preference ?? s.selectedPreference
      const account = s.accounts.find((a) => a.id === s.sessionAccountId)
      const floor = resolveFloor(s, s.selectedShopId)
      if (
        !account ||
        account.role !== 'client' ||
        !floor ||
        !s.selectedServiceId ||
        !selectedPreference ||
        findOpenTicket(s, account.id)
      ) {
        return s
      }

      const preferredBarberId =
        selectedPreference === 'usual'
          ? (s.selectedUsualBarberId ??
            floor.barbers.find((b) => b.active)?.id ??
            null)
          : null
      if (selectedPreference === 'usual' && !preferredBarberId) return s

      const id = `t-mine-${Date.now()}`
      const ticket = {
        id,
        label: account.name,
        phone: account.phone,
        serviceId: s.selectedServiceId,
        preference: selectedPreference,
        preferredBarberId,
        assignedBarberId: null,
        status: 'waiting' as const,
        source: 'app' as const,
        createdAt: Date.now(),
        clientAccountId: account.id,
        comingSoonNotifiedAt: null,
        estimateAnchorAt: null,
        estimateMaxMinutes: null,
        completedAt: null,
        shopId: floor.id,
      }
      const tickets = stampFloorTickets({
        ...floor,
        tickets: [...floor.tickets, ticket],
      })
      const next = commitFloorTickets(
        {
          ...s,
          selectedPreference,
          myTicketId: id,
          clientStep: 'ticket',
          selectedShopId: floor.id,
          alert: null,
        },
        floor.id,
        tickets,
      )

      return track(next, {
        event: 'ticket_created',
        summary: `Ticket pris · ${account.name} · ${floor.name}`,
        entityType: 'ticket',
        entityId: id,
      })
    })
  }, [])

  const cancelMyTicket = useCallback(() => {
    setState((s) => {
      if (!s.myTicketId) return s
      const ticket = findTicket(s, s.myTicketId)
      const floor = ticket ? resolveFloor(s, ticket.shopId) : null
      if (!ticket || !floor) return s
      const tickets = stampFloorTickets({
        ...floor,
        tickets: floor.tickets.map((item) =>
          item.id === ticket.id
            ? { ...item, status: 'cancelled' as const, assignedBarberId: null }
            : item,
        ),
      })
      return track(
        commitFloorTickets(
          { ...s, clientStep: 'done', alert: null, selectedShopId: floor.id },
          floor.id,
          tickets,
        ),
        {
          event: 'ticket_cancelled',
          summary: 'Ticket annulé par le client',
          entityType: 'ticket',
          entityId: ticket.id,
        },
      )
    })
  }, [])

  const enterShop = useCallback((shopId: string) => {
    setState((s) => {
      const floor = resolveFloor(s, shopId)
      if (!floor) return s
      const usual =
        floor.barbers.find((b) => b.active)?.id ?? s.selectedUsualBarberId
      return {
        ...s,
        selectedShopId: shopId,
        clientStep: 'home',
        selectedServiceId: null,
        selectedPreference: null,
        selectedUsualBarberId: usual,
        alert: null,
      }
    })
  }, [])

  const leaveShop = useCallback(() => {
    setState((s) => ({ ...s, clientStep: 'discover', alert: null }))
  }, [])

  const toggleFavorite = useCallback((shopId: string) => {
    setState((s) => {
      const has = s.favoriteShopIds.includes(shopId)
      return {
        ...s,
        favoriteShopIds: has
          ? s.favoriteShopIds.filter((id) => id !== shopId)
          : [...s.favoriteShopIds, shopId],
      }
    })
  }, [])

  const setShopBrowse = useCallback((shopBrowse: ShopBrowse) => {
    setState((s) => ({ ...s, shopBrowse }))
  }, [])

  const setClientLocation = useCallback((clientLocation: ClientLocation) => {
    setState((s) => ({ ...s, clientLocation }))
  }, [])

  const setDirectory = useCallback((shops: DirectoryShop[]) => {
    setState((s) => {
      const kept = s.directory.filter(
        (shop) =>
          s.favoriteShopIds.includes(shop.id) &&
          !shops.some((next) => next.id === shop.id),
      )
      return { ...s, directory: [...shops, ...kept] }
    })
  }, [])

  const focusMyTicket = useCallback(() => {
    setState((s) => {
      const ticket =
        findTicket(s, s.myTicketId) ??
        findOpenTicket(s, s.sessionAccountId)
      if (!ticket) return { ...s, clientStep: 'discover' }
      return {
        ...s,
        myTicketId: ticket.id,
        selectedShopId: ticket.shopId,
        clientStep: 'ticket',
        alert: null,
      }
    })
  }, [])

  const dismissAlert = useCallback(() => {
    setState((s) => ({ ...s, alert: null }))
  }, [])

  const clearQueue = useCallback(() => {
    setState((s) => {
      const barbers = s.barbers.map((b) => ({
        ...b,
        workStatus: b.active ? ('available' as const) : ('off' as const),
        remainingMinutes: 0,
        serviceStartedAt: null,
        serviceDurationMinutes: null,
        currentTicketId: null,
      }))
      return track(
        {
          ...s,
          tickets: [],
          myTicketId: null,
          alert: null,
          notificationsByAccountId: {},
          lastEstimateUpdatedAt: Date.now(),
          barbers,
          clientStep: 'home',
          selectedServiceId: null,
          selectedPreference: null,
        },
        {
          event: 'queue_cleared',
          summary: 'File vidée par l’admin',
          entityType: 'queue',
        },
      )
    })
  }, [])

  const toggleRuleInfo = useCallback(() => {
    setState((s) => ({ ...s, showRuleInfo: !s.showRuleInfo }))
  }, [])

  const createBarberAccount = useCallback(
    (input: { name: string; phone: string }) => {
      const phone = canonicalPhone(input.phone)
      const name = input.name.trim()
      if (!name) {
        return { ok: false as const, error: 'Le nom du coiffeur est requis.' }
      }
      if (!isValidAccountPhone(phone)) {
        return {
          ok: false as const,
          error: 'Numéro invalide. Exemple : 06XXXXXXXX',
        }
      }

      let error: string | null = null
      setState((s) => {
        if (s.accounts.some((a) => a.phone === phone)) {
          error = 'Ce numéro est déjà utilisé.'
          return s
        }
        const barberId = `barber-${Date.now()}`
        const accountId = `acc-barber-${Date.now()}`
        return track(
          {
            ...s,
            accounts: [
              ...s.accounts,
              {
                id: accountId,
                phone,
                name,
                role: 'barber',
                barberId,
                active: true,
                createdAt: Date.now(),
              },
            ],
            barbers: [
              ...s.barbers,
              {
                id: barberId,
                name,
                phone,
                accountId,
                workStatus: 'available',
                remainingMinutes: 0,
                serviceStartedAt: null,
                serviceDurationMinutes: null,
                currentTicketId: null,
                active: true,
              },
            ],
          },
          {
            event: 'barber_created',
            summary: `Coiffeur créé · ${name} · ${phone}`,
            entityType: 'barber',
            entityId: barberId,
          },
        )
      })
      if (error) return { ok: false as const, error }
      return { ok: true as const }
    },
    [],
  )

  const setBarberActive = useCallback((barberId: string, active: boolean) => {
    setState((s) => {
      const barber = s.barbers.find((b) => b.id === barberId)
      return track(
        {
          ...s,
          barbers: s.barbers.map((b) =>
            b.id === barberId
              ? {
                  ...b,
                  active,
                  workStatus: active
                    ? b.workStatus === 'off'
                      ? 'available'
                      : b.workStatus
                    : 'off',
                  remainingMinutes: active ? b.remainingMinutes : 0,
                  currentTicketId: active ? b.currentTicketId : null,
                }
              : b,
          ),
          accounts: s.accounts.map((a) =>
            a.barberId === barberId ? { ...a, active } : a,
          ),
        },
        {
          event: active ? 'barber_activated' : 'barber_deactivated',
          summary: `${active ? 'Activation' : 'Désactivation'} · ${barber?.name ?? barberId}`,
          entityType: 'barber',
          entityId: barberId,
        },
      )
    })
  }, [])

  const addWalkIn = useCallback(
    (label: string, preference: TicketPreference, barberId?: string) => {
      setState((s) => {
        const id = `t-walkin-${Date.now()}`
        const ticket = {
          id,
          label: label.trim() || 'Walk-in',
          phone: null,
          serviceId: 'coupe-homme',
          preference,
          preferredBarberId:
            preference === 'usual'
              ? (barberId ?? s.barbers.find((b) => b.active)?.id ?? null)
              : null,
          assignedBarberId: null,
          status: 'waiting' as const,
          source: 'walkin' as const,
          createdAt: Date.now(),
          clientAccountId: null,
          shopId: s.salon.id,
          comingSoonNotifiedAt: null,
          estimateAnchorAt: null,
          estimateMaxMinutes: null,
          completedAt: null,
        }
        return track(
          maybeAlertForClient(
            refreshWaitingEstimates({ ...s, tickets: [...s.tickets, ticket] }),
          ),
          {
            event: 'walkin_added',
            summary: `Walk-in ajouté · ${ticket.label}`,
            entityType: 'ticket',
            entityId: id,
          },
        )
      })
    },
    [],
  )

  const callNext = useCallback((barberId: string) => {
    setState((s) => {
      const barber = s.barbers.find((b) => b.id === barberId)
      if (!barber || barber.workStatus !== 'available' || !barber.active) {
        return s
      }
      const nextTicket = nextEligibleTicket(s.tickets, barberId)
      if (!nextTicket) return s
      const tickets = s.tickets.map((t) =>
        t.id === nextTicket.id
          ? { ...t, status: 'called' as const, assignedBarberId: barberId }
          : t,
      )
      return track(
        maybeAlertForClient(refreshWaitingEstimates({ ...s, tickets })),
        {
          event: 'client_called',
          summary: `${barber.name} appelle · ${nextTicket.label}`,
          entityType: 'ticket',
          entityId: nextTicket.id,
        },
      )
    })
  }, [])

  const startService = useCallback((barberId: string) => {
    setState((s) => {
      const called = s.tickets.find(
        (t) => t.status === 'called' && t.assignedBarberId === barberId,
      )
      if (!called) return s
      const duration =
        s.services.find((x) => x.id === called.serviceId)?.durationMinutes ?? 25
      const startedAt = Date.now()
      const tickets = s.tickets.map((t) =>
        t.id === called.id ? { ...t, status: 'in_service' as const } : t,
      )
      const barbers = s.barbers.map((b) =>
        b.id === barberId
          ? {
              ...b,
              workStatus: 'serving' as const,
              remainingMinutes: duration,
              serviceStartedAt: startedAt,
              serviceDurationMinutes: duration,
              currentTicketId: called.id,
            }
          : b,
      )
      let next = refreshWaitingEstimates({ ...s, tickets, barbers })
      if (called.id === s.myTicketId) {
        next = { ...next, alert: null, clientStep: 'ticket' }
      }
      return track(maybeAlertForClient(next), {
        event: 'service_started',
        summary: `Service démarré · ${called.label}`,
        entityType: 'ticket',
        entityId: called.id,
      })
    })
  }, [])

  const finishService = useCallback((barberId: string) => {
    setState((s) => {
      const barber = s.barbers.find((b) => b.id === barberId)
      if (!barber?.currentTicketId) return s
      const finishedId = barber.currentTicketId
      const finished = s.tickets.find((t) => t.id === finishedId)
      const tickets = s.tickets.map((t) =>
        t.id === finishedId
          ? {
              ...t,
              status: 'completed' as const,
              completedAt: Date.now(),
            }
          : t,
      )
      const barbers = s.barbers.map((b) =>
        b.id === barberId
          ? {
              ...b,
              workStatus: 'available' as const,
              remainingMinutes: 0,
              serviceStartedAt: null,
              serviceDurationMinutes: null,
              currentTicketId: null,
            }
          : b,
      )
      let next = refreshWaitingEstimates({ ...s, tickets, barbers })
      if (finishedId === s.myTicketId) {
        next = {
          ...next,
          clientStep: 'done',
          alert: null,
          myTicketId: finishedId,
        }
      }
      return track(maybeAlertForClient(next), {
        event: 'service_finished',
        summary: `Service terminé · ${finished?.label ?? finishedId}`,
        entityType: 'ticket',
        entityId: finishedId,
      })
    })
  }, [])

  const markAbsentOrSkip = useCallback((ticketId: string) => {
    setState((s) => {
      const ticket = s.tickets.find((t) => t.id === ticketId)
      if (!ticket) return s
      const tickets = s.tickets.map((t) =>
        t.id === ticketId
          ? { ...t, status: 'absent' as const, assignedBarberId: null }
          : t,
      )
      const barbers = s.barbers.map((b) =>
        b.currentTicketId === ticketId
          ? {
              ...b,
              workStatus: 'available' as const,
              remainingMinutes: 0,
              serviceStartedAt: null,
              serviceDurationMinutes: null,
              currentTicketId: null,
            }
          : b,
      )
      let next = refreshWaitingEstimates({ ...s, tickets, barbers })
      if (ticketId === s.myTicketId) {
        next = { ...next, clientStep: 'done', alert: null }
      }
      return track(maybeAlertForClient(next), {
        event: 'ticket_absent',
        summary: `Client absent / retiré · ${ticket.label}`,
        entityType: 'ticket',
        entityId: ticketId,
      })
    })
  }, [])

  const setBarberWorkStatus = useCallback(
    (barberId: string, workStatus: 'available' | 'off') => {
      setState((s) => {
        const barber = s.barbers.find((b) => b.id === barberId)
        if (!barber || barber.workStatus === 'serving') return s
        return track(
          {
            ...s,
            barbers: s.barbers.map((b) =>
              b.id === barberId
                ? {
                    ...b,
                    workStatus,
                    remainingMinutes: 0,
                    serviceStartedAt: null,
                    serviceDurationMinutes: null,
                    currentTicketId: null,
                  }
                : b,
            ),
          },
          {
            event: workStatus === 'available' ? 'barber_available' : 'barber_pause',
            summary: `${barber.name} · ${workStatus === 'available' ? 'disponible' : 'pause'}`,
            entityType: 'barber',
            entityId: barberId,
          },
        )
      })
    },
    [],
  )

  const notifyNextClient = useCallback((barberId: string) => {
    let result:
      | { ok: true; clientLabel: string }
      | { ok: false; error: string } = {
      ok: false,
      error: 'Aucun prochain client à prévenir.',
    }

    setState((s) => {
      const barber = s.barbers.find((b) => b.id === barberId)
      if (!barber?.active) {
        result = { ok: false, error: 'Coiffeur introuvable.' }
        return s
      }

      const next = nextEligibleTicket(s.tickets, barberId)
      if (!next) {
        result = { ok: false, error: 'Aucun prochain client dans votre file.' }
        return s
      }

      const message = 'Votre tour approche — préparez-vous.'

      const tickets = s.tickets.map((t) =>
        t.id === next.id
          ? { ...t, comingSoonNotifiedAt: Date.now() }
          : t,
      )

      const notificationsByAccountId = { ...s.notificationsByAccountId }
      if (next.clientAccountId) {
        notificationsByAccountId[next.clientAccountId] = message
      }

      const alert =
        next.id === s.myTicketId ||
        (s.sessionAccountId && next.clientAccountId === s.sessionAccountId)
          ? message
          : s.alert

      result = { ok: true, clientLabel: next.label }
      return track(
        {
          ...s,
          tickets,
          notificationsByAccountId,
          alert,
        },
        {
          event: 'client_notified',
          summary: `Notification envoyée · ${next.label}`,
          entityType: 'ticket',
          entityId: next.id,
        },
      )
    })

    return result
  }, [])

  const clearAccountNotification = useCallback(() => {
    setState((s) => {
      if (!s.sessionAccountId) return { ...s, alert: null }
      const notificationsByAccountId = { ...s.notificationsByAccountId }
      delete notificationsByAccountId[s.sessionAccountId]
      return { ...s, alert: null, notificationsByAccountId }
    })
  }, [])

  const configureSheetsUrl = useCallback(async (url: string) => {
    const trimmed = url.trim()
    if (!trimmed) {
      return { ok: false as const, error: 'Collez l’URL du Web App Google.' }
    }
    try {
      const ping = await pingSheets(trimmed)
      if (!ping.ok) {
        return {
          ok: false as const,
          error: ping.error || 'Impossible de joindre le Web App.',
        }
      }
      const prev = loadSheetsConfig()
      saveSheetsConfig({
        ...prev,
        webAppUrl: trimmed,
        lastError: null,
        lastOkAt: Date.now(),
      })
      window.dispatchEvent(new CustomEvent('avantmoi-sheets-config'))
      return { ok: true as const }
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : String(err),
      }
    }
  }, [])

  const syncNow = useCallback(async () => {
    const result = await syncStateToSheets(state, {
      event: 'manual_sync',
      summary: 'Synchronisation manuelle admin',
      actor: session,
    })
    return result.ok
      ? { ok: true as const }
      : { ok: false as const, error: result.error || 'Échec sync' }
  }, [state, session])

  const value = useMemo(
    () => ({
      state,
      session,
      loginWithPhone,
      logout,
      setClientStep,
      selectService,
      selectPreference,
      selectUsualBarber,
      takeTicket,
      cancelMyTicket,
      enterShop,
      leaveShop,
      toggleFavorite,
      setShopBrowse,
      setClientLocation,
      setDirectory,
      focusMyTicket,
      dismissAlert,
      clearQueue,
      toggleRuleInfo,
      createBarberAccount,
      setBarberActive,
      addWalkIn,
      callNext,
      startService,
      finishService,
      markAbsentOrSkip,
      setBarberWorkStatus,
      notifyNextClient,
      clearAccountNotification,
      configureSheetsUrl,
      syncNow,
    }),
    [
      state,
      session,
      loginWithPhone,
      logout,
      setClientStep,
      selectService,
      selectPreference,
      selectUsualBarber,
      takeTicket,
      cancelMyTicket,
      enterShop,
      leaveShop,
      toggleFavorite,
      setShopBrowse,
      setClientLocation,
      setDirectory,
      focusMyTicket,
      dismissAlert,
      clearQueue,
      toggleRuleInfo,
      createBarberAccount,
      setBarberActive,
      addWalkIn,
      callNext,
      startService,
      finishService,
      markAbsentOrSkip,
      setBarberWorkStatus,
      notifyNextClient,
      clearAccountNotification,
      configureSheetsUrl,
      syncNow,
    ],
  )

  return <AppStore.Provider value={value}>{children}</AppStore.Provider>
}

export function useApp() {
  const ctx = useContext(AppStore)
  if (!ctx) throw new Error('useApp must be used within AppProvider')
  return ctx
}
