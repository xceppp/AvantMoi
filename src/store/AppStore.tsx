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
import {
  DEMO_ACCOUNT_IDS,
  DEMO_STORAGE_KEY,
  createDemoState,
} from '../data/demo'
import { createInitialState, migrateServices, STORAGE_KEY } from '../data/seed'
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
  setSheetsSyncEnabled,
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
import { POINTS_PER_CUT, REWARD_CATALOG } from '../data/rewards'
import type {
  AppState,
  ClientLocation,
  ClientProfileTab,
  ClientStep,
  DirectoryShop,
  FeedbackKind,
  RewardRedemption,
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
    expectedRole?: UserRole,
  ) => { ok: true } | { ok: false; error: string }
  registerClient: (input: {
    phone: string
    fullName: string
    city: string
    location?: { lat: number; lng: number } | null
  }) => { ok: true } | { ok: false; error: string }
  redeemReward: (
    rewardId: string,
  ) => { ok: true; title: string } | { ok: false; error: string }
  markRedemptionUsed: (redemptionId: string) => void
  submitFeedback: (input: {
    ticketId: string
    kind: FeedbackKind
    comment: string
  }) => { ok: true } | { ok: false; error: string }
  markFeedbackRead: (feedbackId: string) => void
  logout: () => void
  setClientStep: (step: ClientStep) => void
  openClientProfile: (tab?: ClientProfileTab) => void
  openAccountProfile: (tab?: ClientProfileTab) => void
  closeAccountProfile: () => void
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
  upsertService: (input: {
    id?: string
    name: string
    durationMinutes: number
    priceMad: number
  }) => { ok: true } | { ok: false; error: string }
  setServiceActive: (serviceId: string, active: boolean) => void
  addWalkIn: (
    label: string,
    preference: TicketPreference,
    barberId?: string,
    serviceId?: string,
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
  demoMode: boolean
  switchDemoRole: (role: UserRole) => void
  resetDemo: () => void
  addLoyaltyPoints: (points: number) => void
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

function loadState(mode: 'live' | 'demo' = 'live'): AppState {
  const storageKey = mode === 'demo' ? DEMO_STORAGE_KEY : STORAGE_KEY
  const create = mode === 'demo' ? createDemoState : createInitialState
  try {
    const raw = localStorage.getItem(storageKey)
    if (!raw) return create()
    const parsed = JSON.parse(raw) as AppState
    if (!parsed?.salon || !Array.isArray(parsed.accounts)) {
      return create()
    }
    const accounts = dedupeAccountsByPhone(
      (parsed.accounts ?? []).map((a) => ({
        ...a,
        city: a.city ?? null,
        loyaltyPoints: a.loyaltyPoints ?? 0,
        pointsEarnedTotal: a.pointsEarnedTotal ?? a.loyaltyPoints ?? 0,
      })),
    )
    const keptIds = new Set(accounts.map((a) => a.id))
    if (
      mode === 'demo' &&
      (!keptIds.has(DEMO_ACCOUNT_IDS.client) ||
        !keptIds.has(DEMO_ACCOUNT_IDS.admin) ||
        !keptIds.has(DEMO_ACCOUNT_IDS.barber))
    ) {
      return create()
    }
    const tickets = (parsed.tickets ?? []).map((t) => ({
      ...t,
      shopId: t.shopId || parsed.salon.id,
      serviceId:
        t.serviceId === 'coupe-barbe' ? 'coupe-masques' : t.serviceId,
      comingSoonNotifiedAt: t.comingSoonNotifiedAt ?? null,
      estimateAnchorAt: t.estimateAnchorAt ?? null,
      estimateMaxMinutes: t.estimateMaxMinutes ?? null,
      completedAt:
        t.completedAt ?? (t.status === 'completed' ? t.createdAt : null),
      pointsAwarded: t.pointsAwarded ?? null,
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
          serviceId:
            t.serviceId === 'coupe-barbe' ? 'coupe-masques' : t.serviceId,
          pointsAwarded: t.pointsAwarded ?? null,
        })),
        services: migrateServices(prev.services ?? shop.services),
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
      directory: (parsed.directory ?? []).map((shop) => ({
        ...shop,
        city: shop.city ?? shop.area ?? '',
        website: shop.website ?? null,
        description: shop.description ?? '',
        services: shop.services ?? [],
        tags: shop.tags ?? [],
        chairCount: shop.chairCount ?? null,
        coverSeed: shop.coverSeed ?? shop.id,
      })),
      shopBrowse: parsed.shopBrowse ?? 'nearby',
      clientStep,
      clientProfileTab: parsed.clientProfileTab ?? 'overview',
      showAccountProfile: parsed.showAccountProfile ?? false,
      sessionAccountId:
        parsed.sessionAccountId && keptIds.has(parsed.sessionAccountId)
          ? parsed.sessionAccountId
          : null,
      alert: null,
      notificationsByAccountId: parsed.notificationsByAccountId ?? {},
      showRuleInfo: parsed.showRuleInfo ?? false,
      redemptions: parsed.redemptions ?? [],
      feedbacks: parsed.feedbacks ?? [],
      services: migrateServices(parsed.services),
      barbers: (parsed.barbers ?? []).map((b) => ({
        ...b,
        serviceStartedAt: b.serviceStartedAt ?? null,
        serviceDurationMinutes: b.serviceDurationMinutes ?? null,
      })),
    }
  } catch {
    return create()
  }
}

function stepWhenEnteringClient(state: AppState, accountId: string) {
  const open = findOpenTicket(state, accountId)
  if (open) return 'ticket' as const
  const mine = state.myTicketId
    ? state.tickets.find(
        (t) => t.id === state.myTicketId && t.clientAccountId === accountId,
      )
    : null
  if (
    mine &&
    (mine.status === 'completed' ||
      mine.status === 'cancelled' ||
      mine.status === 'absent')
  ) {
    if (state.clientStep === 'history' || state.clientStep === 'profile') {
      return state.clientStep
    }
    return 'done' as const
  }
  if (state.clientStep === 'ticket' || state.clientStep === 'done') {
    return 'discover' as const
  }
  return state.clientStep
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

export function AppProvider({
  children,
  mode = 'live',
}: {
  children: ReactNode
  mode?: 'live' | 'demo'
}) {
  const [state, setState] = useState<AppState>(() => loadState(mode))
  setSheetsSyncEnabled(mode !== 'demo')

  useEffect(() => {
    setSheetsSyncEnabled(mode !== 'demo')
    return () => {
      if (mode === 'demo') setSheetsSyncEnabled(true)
    }
  }, [mode])

  useEffect(() => {
    const key = mode === 'demo' ? DEMO_STORAGE_KEY : STORAGE_KEY
    localStorage.setItem(key, JSON.stringify(state))
  }, [mode, state])

  const session = useMemo(
    () =>
      state.accounts.find((a) => a.id === state.sessionAccountId && a.active) ??
      null,
    [state.accounts, state.sessionAccountId],
  )

  const loginWithPhone = useCallback(
    (phone: string, expectedRole?: UserRole) => {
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

        if (!existing) {
          error =
            expectedRole === 'client'
              ? 'Aucun compte pour ce numéro. Créez votre compte pour continuer.'
              : expectedRole === 'admin'
                ? 'Aucun compte gérant pour ce numéro.'
                : 'Aucun compte coiffeur pour ce numéro. Le gérant doit d’abord le créer.'
          return s
        }

        if (expectedRole && existing.role !== expectedRole) {
          error =
            expectedRole === 'admin'
              ? 'Ce numéro n’est pas un compte gérant. Utilisez /admin avec le numéro admin.'
              : expectedRole === 'barber'
                ? 'Ce numéro n’est pas un compte coiffeur. Demandez au gérant de vous créer un accès.'
                : 'Ce numéro a déjà un compte. Connectez-vous à l’espace correspondant.'
          return s
        }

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
      })

      if (error) return { ok: false as const, error }
      return { ok: true as const }
    },
    [],
  )

  const registerClient = useCallback(
    (input: {
      phone: string
      fullName: string
      city: string
      location?: { lat: number; lng: number } | null
    }) => {
      const normalized = canonicalPhone(input.phone)
      if (!isValidAccountPhone(normalized)) {
        return {
          ok: false as const,
          error: normalized.startsWith('+')
            ? 'Entrez un numéro valide pour ce pays.'
            : 'Entrez un numéro marocain valide (ex. 06XXXXXXXX).',
        }
      }

      const fullName = input.fullName.trim()
      if (fullName.length < 2) {
        return {
          ok: false as const,
          error: 'Entrez votre nom complet.',
        }
      }

      const city = input.city.trim()
      if (city.length < 2) {
        return {
          ok: false as const,
          error: 'Indiquez votre ville, ou localisez-la.',
        }
      }

      let error: string | null = null
      setState((s) => {
        const existing = s.accounts.find((a) => a.phone === normalized)
        if (existing) {
          error =
            existing.role === 'client'
              ? 'Ce numéro a déjà un compte. Connectez-vous avec votre numéro.'
              : 'Ce numéro est déjà utilisé. Un seul compte par numéro.'
          return s
        }

        const id = `acc-client-${Date.now()}`
        const account: UserAccount = {
          id,
          phone: normalized,
          name: fullName,
          role: 'client',
          city,
          loyaltyPoints: 0,
          pointsEarnedTotal: 0,
          barberId: null,
          active: true,
          createdAt: Date.now(),
        }

        const clientLocation = input.location
          ? {
              lat: input.location.lat,
              lng: input.location.lng,
              exact: true,
              label: city,
            }
          : s.clientLocation

        return track(
          {
            ...s,
            accounts: dedupeAccountsByPhone([...s.accounts, account]),
            sessionAccountId: id,
            clientStep: 'discover',
            myTicketId: null,
            selectedServiceId: null,
            selectedPreference: null,
            clientLocation,
            alert: null,
          },
          {
            event: 'client_registered',
            summary: `Nouveau client · ${account.name} · ${account.city} · ${account.phone}`,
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
        showAccountProfile: false,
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
    setState((s) => {
      const open = findOpenTicket(s, s.sessionAccountId)
      if (
        open &&
        (clientStep === 'discover' ||
          clientStep === 'home' ||
          clientStep === 'service' ||
          clientStep === 'compare')
      ) {
        return {
          ...s,
          myTicketId: open.id,
          selectedShopId: open.shopId,
          clientStep: 'ticket',
        }
      }
      return { ...s, clientStep }
    })
  }, [])

  const openAccountProfile = useCallback(
    (tab: ClientProfileTab = 'overview') => {
      setState((s) => {
        const account = s.accounts.find((a) => a.id === s.sessionAccountId)
        if (!account) return s
        if (account.role === 'client') {
          return {
            ...s,
            clientStep: 'profile',
            clientProfileTab: tab,
            showAccountProfile: false,
          }
        }
        return { ...s, showAccountProfile: true }
      })
    },
    [],
  )

  const openClientProfile = openAccountProfile

  const closeAccountProfile = useCallback(() => {
    setState((s) => ({
      ...s,
      showAccountProfile: false,
      clientStep: s.clientStep === 'profile' ? 'discover' : s.clientStep,
    }))
  }, [])

  const selectService = useCallback((serviceId: string) => {
    setState((s) => {
      const open = findOpenTicket(s, s.sessionAccountId)
      if (open) {
        return {
          ...s,
          myTicketId: open.id,
          selectedShopId: open.shopId,
          clientStep: 'ticket',
          alert: 'Vous avez déjà une place en cours dans ce salon.',
        }
      }
      return {
        ...s,
        selectedServiceId: serviceId,
        selectedPreference: null,
        clientStep: 'compare',
      }
    })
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
        pointsAwarded: null,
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
      const open = findOpenTicket(s, s.sessionAccountId)
      if (open) {
        // Place déjà prise : reste sur ce salon / ticket, pas de hop.
        return {
          ...s,
          myTicketId: open.id,
          selectedShopId: open.shopId,
          clientStep: 'ticket',
          alert:
            open.shopId !== shopId
              ? 'Vous avez déjà une place en cours. Terminez ou annulez avant de changer de salon.'
              : null,
        }
      }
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
    setState((s) => {
      const open = findOpenTicket(s, s.sessionAccountId)
      if (open) {
        return {
          ...s,
          myTicketId: open.id,
          selectedShopId: open.shopId,
          clientStep: 'ticket',
          alert:
            'Vous avez une place en cours. Annulez-la pour voir les autres salons.',
        }
      }
      return { ...s, clientStep: 'discover', alert: null }
    })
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
                city: null,
                loyaltyPoints: 0,
                pointsEarnedTotal: 0,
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

  const upsertService = useCallback(
    (input: {
      id?: string
      name: string
      durationMinutes: number
      priceMad: number
    }) => {
      const name = input.name.trim()
      if (name.length < 2) {
        return { ok: false as const, error: 'Entrez le nom du service.' }
      }
      const durationMinutes = Math.round(Number(input.durationMinutes))
      if (!Number.isFinite(durationMinutes) || durationMinutes < 5) {
        return {
          ok: false as const,
          error: 'Durée invalide (minimum 5 minutes).',
        }
      }
      const priceMad = Math.round(Number(input.priceMad))
      if (!Number.isFinite(priceMad) || priceMad < 0) {
        return { ok: false as const, error: 'Prix invalide.' }
      }

      setState((s) => {
        if (input.id) {
          const exists = s.services.some((svc) => svc.id === input.id)
          if (!exists) {
            return s
          }
          return track(
            {
              ...s,
              services: s.services.map((svc) =>
                svc.id === input.id
                  ? { ...svc, name, durationMinutes, priceMad }
                  : svc,
              ),
            },
            {
              event: 'service_updated',
              summary: `Service modifié · ${name} · ${priceMad} MAD · ${durationMinutes} min`,
              entityType: 'service',
              entityId: input.id,
            },
          )
        }

        const id = `svc-${Date.now()}`
        return track(
          {
            ...s,
            services: [
              ...s.services,
              {
                id,
                name,
                durationMinutes,
                priceMad,
                active: true,
              },
            ],
          },
          {
            event: 'service_created',
            summary: `Service ajouté · ${name} · ${priceMad} MAD · ${durationMinutes} min`,
            entityType: 'service',
            entityId: id,
          },
        )
      })

      return { ok: true as const }
    },
    [],
  )

  const setServiceActive = useCallback(
    (serviceId: string, active: boolean) => {
      setState((s) => {
        const service = s.services.find((svc) => svc.id === serviceId)
        if (!service) return s
        return track(
          {
            ...s,
            services: s.services.map((svc) =>
              svc.id === serviceId ? { ...svc, active } : svc,
            ),
          },
          {
            event: active ? 'service_activated' : 'service_deactivated',
            summary: `${active ? 'Service réactivé' : 'Service retiré du menu'} · ${service.name}`,
            entityType: 'service',
            entityId: serviceId,
          },
        )
      })
    },
    [],
  )

  const addWalkIn = useCallback(
    (
      label: string,
      preference: TicketPreference,
      barberId?: string,
      serviceId?: string,
    ) => {
      setState((s) => {
        const fallbackService =
          s.services.find((svc) => svc.active)?.id ??
          s.services[0]?.id ??
          'coupe-homme'
        const id = `t-walkin-${Date.now()}`
        const ticket = {
          id,
          label: label.trim() || 'Walk-in',
          phone: null,
          serviceId: serviceId || fallbackService,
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
          pointsAwarded: null,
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
      const canAward =
        !!finished &&
        finished.clientAccountId &&
        !finished.pointsAwarded &&
        finished.source === 'app'
      const points = canAward ? POINTS_PER_CUT : 0

      const tickets = s.tickets.map((t) =>
        t.id === finishedId
          ? {
              ...t,
              status: 'completed' as const,
              completedAt: Date.now(),
              pointsAwarded: points > 0 ? points : t.pointsAwarded,
            }
          : t,
      )
      const accounts =
        points > 0 && finished?.clientAccountId
          ? s.accounts.map((a) =>
              a.id === finished.clientAccountId
                ? {
                    ...a,
                    loyaltyPoints: a.loyaltyPoints + points,
                    pointsEarnedTotal: a.pointsEarnedTotal + points,
                  }
                : a,
            )
          : s.accounts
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
      let next = refreshWaitingEstimates({
        ...s,
        tickets,
        barbers,
        accounts,
      })
      if (finishedId === s.myTicketId) {
        next = {
          ...next,
          clientStep: 'done',
          alert:
            points > 0
              ? `+${points} points fidélité ajoutés à votre profil`
              : null,
          myTicketId: finishedId,
        }
      }
      return track(maybeAlertForClient(next), {
        event: 'service_finished',
        summary:
          points > 0
            ? `Service terminé · ${finished?.label ?? finishedId} · +${points} pts`
            : `Service terminé · ${finished?.label ?? finishedId}`,
        entityType: 'ticket',
        entityId: finishedId,
        payload: points > 0 ? { pointsAwarded: points } : undefined,
      })
    })
  }, [])

  const redeemReward = useCallback((rewardId: string) => {
    const offer = REWARD_CATALOG.find((r) => r.id === rewardId && r.active)
    if (!offer) {
      return { ok: false as const, error: 'Cette offre n’est plus disponible.' }
    }

    let error: string | null = null
    let title = offer.title
    setState((s) => {
      const account = s.accounts.find((a) => a.id === s.sessionAccountId)
      if (!account || account.role !== 'client') {
        error = 'Connectez-vous en client pour échanger des points.'
        return s
      }
      if (account.loyaltyPoints < offer.pointsCost) {
        error = `Il vous faut ${offer.pointsCost} points (solde : ${account.loyaltyPoints}).`
        return s
      }

      const redemption: RewardRedemption = {
        id: `rdm-${Date.now()}`,
        accountId: account.id,
        rewardId: offer.id,
        shopId: offer.shopId,
        shopName: offer.shopName,
        title: offer.title,
        pointsSpent: offer.pointsCost,
        status: 'active',
        createdAt: Date.now(),
        usedAt: null,
      }

      return track(
        {
          ...s,
          accounts: s.accounts.map((a) =>
            a.id === account.id
              ? {
                  ...a,
                  loyaltyPoints: a.loyaltyPoints - offer.pointsCost,
                }
              : a,
          ),
          redemptions: [redemption, ...s.redemptions],
          alert: `Extra réservé : ${offer.title} chez ${offer.shopName}`,
        },
        {
          event: 'reward_redeemed',
          summary: `Échange points · ${offer.title} · −${offer.pointsCost} pts · ${account.name}`,
          entityType: 'reward',
          entityId: redemption.id,
          payload: {
            rewardId: offer.id,
            shopId: offer.shopId,
            pointsSpent: offer.pointsCost,
          },
        },
      )
    })

    if (error) return { ok: false as const, error }
    return { ok: true as const, title }
  }, [])

  const markRedemptionUsed = useCallback((redemptionId: string) => {
    setState((s) => {
      const item = s.redemptions.find((r) => r.id === redemptionId)
      if (!item || item.status === 'used') return s
      if (item.accountId !== s.sessionAccountId) return s
      return track(
        {
          ...s,
          redemptions: s.redemptions.map((r) =>
            r.id === redemptionId
              ? { ...r, status: 'used' as const, usedAt: Date.now() }
              : r,
          ),
        },
        {
          event: 'reward_used',
          summary: `Extra utilisé · ${item.title} · ${item.shopName}`,
          entityType: 'reward',
          entityId: redemptionId,
        },
      )
    })
  }, [])

  const submitFeedback = useCallback(
    (input: { ticketId: string; kind: FeedbackKind; comment: string }) => {
      const comment = input.comment.trim()
      if (input.kind === 'reclamation' && comment.length < 4) {
        return {
          ok: false as const,
          error: 'Décrivez le problème pour la réclamation.',
        }
      }

      let error: string | null = null
      setState((s) => {
        const session = s.accounts.find((a) => a.id === s.sessionAccountId)
        if (!session || session.role !== 'client') {
          error = 'Connectez-vous en client pour laisser un avis.'
          return s
        }
        const ticket = findTicket(s, input.ticketId)
        if (!ticket || ticket.status !== 'completed') {
          error = 'Avis possible uniquement après une coupe terminée.'
          return s
        }
        if (
          ticket.clientAccountId !== session.id &&
          ticket.phone !== session.phone
        ) {
          error = 'Cette coupe ne correspond pas à votre compte.'
          return s
        }
        if (s.feedbacks.some((f) => f.ticketId === ticket.id)) {
          error = 'Vous avez déjà laissé un avis pour cette coupe.'
          return s
        }

        const floor = resolveFloor(s, ticket.shopId)
        const barberId = ticket.assignedBarberId
        const barber =
          (barberId &&
            (floor?.barbers.find((b) => b.id === barberId) ??
              s.barbers.find((b) => b.id === barberId))) ||
          null

        const id = `fb-${Date.now()}`
        const kindLabel =
          input.kind === 'good'
            ? 'Bon avis'
            : input.kind === 'bad'
              ? 'Mauvais avis'
              : 'Réclamation'

        return track(
          {
            ...s,
            feedbacks: [
              {
                id,
                ticketId: ticket.id,
                shopId: ticket.shopId,
                barberId: barber?.id ?? barberId,
                barberName: barber?.name ?? null,
                accountId: session.id,
                clientLabel: session.name || ticket.label,
                kind: input.kind,
                comment,
                createdAt: Date.now(),
                readByAdmin: false,
              },
              ...s.feedbacks,
            ],
          },
          {
            event: 'feedback_submitted',
            summary: `${kindLabel} · ${session.name}${barber ? ` · ${barber.name}` : ''}`,
            entityType: 'feedback',
            entityId: id,
          },
        )
      })

      if (error) return { ok: false as const, error }
      return { ok: true as const }
    },
    [],
  )

  const markFeedbackRead = useCallback((feedbackId: string) => {
    setState((s) => {
      const item = s.feedbacks.find((f) => f.id === feedbackId)
      if (!item || item.readByAdmin) return s
      return {
        ...s,
        feedbacks: s.feedbacks.map((f) =>
          f.id === feedbackId ? { ...f, readByAdmin: true } : f,
        ),
      }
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

  const switchDemoRole = useCallback(
    (role: UserRole) => {
      if (mode !== 'demo') return
      setState((s) => {
        const accountId = DEMO_ACCOUNT_IDS[role]
        const account = s.accounts.find((a) => a.id === accountId && a.active)
        if (!account || s.sessionAccountId === accountId) return s
        const open =
          role === 'client' ? findOpenTicket(s, accountId) : null
        return {
          ...s,
          sessionAccountId: accountId,
          showAccountProfile: false,
          alert: null,
          clientStep:
            role === 'client' ? stepWhenEnteringClient(s, accountId) : s.clientStep,
          myTicketId: open?.id ?? s.myTicketId,
          selectedShopId: open?.shopId ?? s.selectedShopId,
        }
      })
    },
    [mode],
  )

  const resetDemo = useCallback(() => {
    if (mode !== 'demo') return
    setState((current) => {
      const fresh = createDemoState()
      const role = current.accounts.find(
        (a) => a.id === current.sessionAccountId,
      )?.role
      if (!role) return fresh
      return { ...fresh, sessionAccountId: DEMO_ACCOUNT_IDS[role] }
    })
  }, [mode])

  const configureSheetsUrl = useCallback(async (url: string) => {
    if (mode === 'demo') {
      return {
        ok: false as const,
        error: 'La démonstration n’écrit pas dans Google Sheet.',
      }
    }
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
  }, [mode])

  const syncNow = useCallback(async () => {
    if (mode === 'demo') {
      return {
        ok: false as const,
        error: 'La démonstration n’écrit pas dans Google Sheet.',
      }
    }
    const result = await syncStateToSheets(state, {
      event: 'manual_sync',
      summary: 'Synchronisation manuelle admin',
      actor: session,
    })
    return result.ok
      ? { ok: true as const }
      : { ok: false as const, error: result.error || 'Échec sync' }
  }, [mode, state, session])

  const addLoyaltyPoints = useCallback((points: number) => {
    setState((s) => {
      if (!s.sessionAccountId || points <= 0) return s
      const next = {
        ...s,
        accounts: s.accounts.map((a) =>
          a.id === s.sessionAccountId
            ? {
                ...a,
                loyaltyPoints: a.loyaltyPoints + points,
                pointsEarnedTotal: a.pointsEarnedTotal + points,
              }
            : a,
        ),
      }
      return track(next, {
        event: 'points_earned',
        summary: `+${points} points après une coupe`,
        entityType: 'account',
        entityId: s.sessionAccountId,
      })
    })
  }, [])

  const value = useMemo(
    () => ({
      state,
      session,
      loginWithPhone,
      registerClient,
      redeemReward,
      markRedemptionUsed,
      submitFeedback,
      markFeedbackRead,
      logout,
      setClientStep,
      openClientProfile,
      openAccountProfile,
      closeAccountProfile,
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
      upsertService,
      setServiceActive,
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
      demoMode: mode === 'demo',
      switchDemoRole,
      resetDemo,
      addLoyaltyPoints,
    }),
    [
      state,
      session,
      loginWithPhone,
      registerClient,
      redeemReward,
      markRedemptionUsed,
      submitFeedback,
      markFeedbackRead,
      logout,
      setClientStep,
      openClientProfile,
      openAccountProfile,
      closeAccountProfile,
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
      upsertService,
      setServiceActive,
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
      mode,
      switchDemoRole,
      resetDemo,
      addLoyaltyPoints,
    ],
  )

  return <AppStore.Provider value={value}>{children}</AppStore.Provider>
}

export function useApp() {
  const ctx = useContext(AppStore)
  if (!ctx) throw new Error('useApp must be used within AppProvider')
  return ctx
}
