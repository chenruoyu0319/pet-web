import type { GrowthProgress, PetState } from './pet-state'

export interface Account {
  userId: string
  username: string
  nickname: string
  petId: string
  petName?: string | null
  eggChoice?: 'blue' | 'violet' | null
}

export type ReminderKind = 'hunger' | 'cleanliness' | 'rest'
export type ReminderPreferences = Record<ReminderKind, boolean>

export interface FirstDayProgress {
  step: 'hidden' | 'care' | 'start_activity' | 'finish_activity' | 'complete'
  expiresAt: string
}

export interface InventoryItem {
  itemCode: string
  displayName: string
  quantity: number
}

export interface PondView {
  serverTime: string
  fish: { id: string; readyAt: string } | null
  inventory: InventoryItem[]
}

export interface Friend {
  userId: string
  username: string
  nickname: string
  status: 'accepted' | 'incoming' | 'outgoing'
  roomId: string | null
}

export interface Room {
  roomId: string
  ownerId: string
  ownerNickname: string
  petId: string
  badgeCode?: string | null
  badgeRevision?: number
  settings?: RoomSettings
}

export interface RoomSettings {
  backdrop: 'warm' | 'garden'
  lighting: 'day' | 'lamplight' | 'moonlight'
  visitsOpen: boolean
  revision: number
}

export interface BadgeSelection {
  code: string | null
  revision: number
  choices: { code: string; label: string; condition: string; unlocked: boolean }[]
}

export interface GuestbookEntry {
  id: string
  authorId: string
  nickname: string
  content: string
  createdAt: string
}

export interface RecentVisitor {
  visitorId: string
  nickname: string
  roomId: string | null
  visitedAt: string
}

export interface GiftMailbox {
  remaining: number
  allowedItems: string[]
  entries: { requestId: string; senderId: string; senderName: string; recipientId: string; recipientName: string;
    itemCode: string; itemName: string; sentAt: string }[]
  inventory: InventoryItem[]
}

export interface WalletHistoryPage {
  balance: number
  entries: { kind: string; sourceId: string; label: string; delta: number; createdAt: string }[]
  nextCursor: string | null
}

export type FurnitureSlot = keyof typeof import('./furniture').furnitureSlots
export type FurnitureItem = keyof typeof import('./furniture').furnitureItems

export interface FurnitureLayout {
  revision: number
  placements: { slot: FurnitureSlot; itemCode: FurnitureItem }[]
}

export interface FurniturePreset {
  id: string
  name: string
  placements: FurnitureLayout['placements']
}

export type ActivityKind = 'work' | 'study' | 'travel' | 'rest'

export interface TravelDestination {
  code: string
  label: string
  durationSeconds: number
  itemCode: string
  itemName: string
  unlock?: { requirement: string; progress: number; target: number; unlocked: boolean } | null
  visited?: boolean
}

export interface CollectionStatus {
  balance: number
  entries: { code: string; label: string; reward: number; pieces: InventoryItem[]; complete: boolean; claimed: boolean }[]
  catalog?: (InventoryItem & { category: 'travel' | 'furniture'; source: string })[]
}

export interface RotationEntry {
  window: { code: string; label: string; kind: ActivityKind; target: number; reward: number; startsAt: string; endsAt: string; claimUntil: string }
  progress: number
  claimed: boolean
}

export interface RotationStatus {
  balance: number
  serverTime: string
  entries: RotationEntry[]
}

export interface MemoryView {
  id: string
  status: 'playing' | 'completed' | 'ended'
  revision: number
  moves: number
  cards: {symbol: number | null; matched: boolean}[]
  reward: number
  elapsedMs: number | null
}

export interface MemoryRecord { id: string; moves: number; elapsedMs: number; completedAt: string; reward: number }
export interface MemoryHistory { best: MemoryRecord | null; recent: MemoryRecord[] }
export interface MemoryFlip { requestId: string; card: number; revision: number }

export interface TeamCareGoal {
  id: string
  kind?: 'care' | 'outing'
  status: 'pending' | 'active' | 'declined' | 'completed' | 'expired'
  initiatedByMe: boolean
  actions: (DailyCareStatus['actions'][number] | 'study' | 'travel')[]
  mine: { userId: string; nickname: string; completed: TeamCareGoal['actions']; claimed: boolean }
  friend: TeamCareGoal['mine']
  canClaim: boolean
  reward: number
  expiresAt?: string | null
}

export interface TravelJournalPage {
  entries: { id: string; destination: TravelDestination; startedAt: string; finishesAt: string; claimedAt: string;
    postcard?: { title: string; message: string } | null }[]
  nextCursor: string | null
}

export interface TravelJournalFilter { destination?: string; from?: string; through?: string }

export interface ActivityStatus {
  balance: number
  status: 'idle' | 'running' | 'ready' | 'claimed'
  serverTime: string
  destinations: TravelDestination[]
  training?: { completedLessons: number; requiredLessons: number; shiftDurationSeconds: number; shiftReward: number } | null
  run: {
    id: string
    kind: ActivityKind
    startedAt: string
    finishesAt: string
    reward: number
    growthReward: number
    souvenirItemCode: string | null
    claimedAt: string | null
    program?: 'plaza_shift' | null
  } | null
}

export interface DailyCareStatus {
  date: string
  resetsAt: string
  actions: ('feed' | 'play' | 'clean')[]
  completed: ('feed' | 'play' | 'clean')[]
  reward: number
  claimed: boolean
  balance: number
}

export interface CareCalendar {
  days: { date: string; completed: DailyCareStatus['actions']; counts?: Partial<Record<DailyCareStatus['actions'][number] | ActivityKind, number>> }[]
  resetsAt: string
  completedDays?: number
  streakDays?: number
}

export interface MilestoneStatus {
  balance: number
  entries: { code: string; label: string; requirement: string; progress: number; target: number; reward: number; claimed: boolean }[]
}

export interface ShopOffer {
  itemCode: string
  displayName: string
  cost: number
  ingredient?: { itemCode: string; displayName: string; quantity: number } | null
}

export interface ShopCatalog {
  balance: number
  offers: ShopOffer[]
}

interface Purchase {
  balance: number
  inventory: InventoryItem[]
}

export interface Credentials {
  petName?: string
  eggChoice?: NonNullable<Account['eggChoice']>
  username: string
  password: string
}

export type ServerPetState = PetState & { growthProgress?: GrowthProgress }
type PetSnapshot = Omit<ServerPetState, 'lastSettledAt'> & { lastSettledAt: string; petId: string }

export interface PetReturnReview {
  growthGained: number
  satietyLost: number
  readyActivity: ActivityKind | null
}

interface CareResponse {
  requestId: string
  pet: PetSnapshot
  inventory: InventoryItem[]
}

export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message)
  }
}

let accountContext: string | undefined
export function setAccountContext(userId?: string) {
  accountContext = userId
}

export const accountSessionChanged = 'pet-reborn:session-changed'

export function keepPending(error: unknown) {
  return !(error instanceof ApiError) || error.status === 0 || error.status >= 500
    || error.status === 401 || error.code === 'SESSION_ACCOUNT_CHANGED'
}

async function request<T>(path: string, method = 'GET', body?: object): Promise<T> {
  const expected = path === '/me' || path === '/auth/login' || path === '/auth/register' ? undefined : accountContext
  const headers = new Headers()
  if (body) headers.set('Content-Type', 'application/json')
  if (expected) headers.set('X-Pet-Account', expected)
  let response: Response
  try {
    response = await fetch('/api/v1' + path, {
      method,
      credentials: 'same-origin',
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(5000),
    })
  } catch {
    throw new ApiError(0, 'NETWORK_UNAVAILABLE', '服务器暂时无法连接，请重试')
  }

  if (response.status === 204) return undefined as T
  const json = response.headers.get('Content-Type')?.includes('application/json')
    ? await response.json().catch(() => undefined) : undefined
  if (expected && expected === accountContext && (response.status === 401 || json?.code === 'SESSION_ACCOUNT_CHANGED')) {
    window.dispatchEvent(new Event(accountSessionChanged))
  }
  if (response.ok && json === undefined) {
    throw new ApiError(0, 'RESPONSE_UNAVAILABLE', '服务器响应未读完整，请重试确认结果')
  }
  if (!response.ok || json === undefined) {
    throw new ApiError(response.status, json?.code ?? 'SERVER_UNAVAILABLE',
      json?.message ?? '账号服务暂时不可用，请重试')
  }
  return json as T
}

function petState(snapshot: PetSnapshot): ServerPetState {
  return {
    satiety: snapshot.satiety,
    mood: snapshot.mood,
    dirty: snapshot.dirty,
    growth: snapshot.growth,
    growthProgress: snapshot.growthProgress,
    lastSettledAt: Date.parse(snapshot.lastSettledAt),
    hungryTicks: snapshot.hungryTicks ?? 0,
    dirtyTicks: snapshot.dirtyTicks ?? 0,
  }
}

export const accountApi = {
  me: () => request<Account>('/me'),
  firstDay: () => request<FirstDayProgress>('/me/first-day'),
  pond: () => request<PondView>('/pond'),
  stockPond: (requestId: string) => request<PondView>('/pond', 'POST', { requestId }),
  harvestPond: (id: string) => request<PondView>('/pond/' + id + '/harvest', 'POST'),
  reminders: () => request<ReminderPreferences>('/me/reminders'),
  saveReminder: (kind: ReminderKind, enabled: boolean) =>
    request<{ enabled: boolean }>('/me/reminders/' + kind, 'PUT', { enabled }),
  signIn: (mode: 'login' | 'register', credentials: Credentials) =>
    request<Account>('/auth/' + mode, 'POST', credentials),
  signOut: () => request<void>('/auth/logout', 'POST'),
  async loadPet(petId: string): Promise<ServerPetState> {
    return petState(await request<PetSnapshot>('/pets/' + petId))
  },
  async importGuest(petId: string, save: { requestId: string; mood: 'normal' | 'happy'; dirty: boolean }) {
    return petState(await request<PetSnapshot>('/pets/' + petId + '/guest-import', 'POST', save))
  },
  async reviewPetReturn(petId: string): Promise<PetReturnReview & { pet: ServerPetState }> {
    try {
      const review = await request<PetReturnReview & { pet: PetSnapshot }>('/pets/' + petId + '/return', 'POST')
      return { ...review, pet: petState(review.pet) }
    } catch (failure) {
      if (!(failure instanceof ApiError) || failure.status !== 404) throw failure
      const pet = petState(await request<PetSnapshot>('/pets/' + petId))
      return { pet, growthGained: 0, satietyLost: 0, readyActivity: null }
    }
  },
  inventory: () => request<InventoryItem[]>('/inventory'),
  favoriteSupplies: () => request<string[]>('/inventory/favorites'),
  changeFavoriteSupply: (item: string, favorite: boolean) =>
    request<void>('/inventory/favorites/' + encodeURIComponent(item), 'PUT', { favorite }),
  dailyCare: () => request<DailyCareStatus>('/daily-care'),
  careCalendar: () => request<CareCalendar>('/daily-care/calendar'),
  claimDailyCare: (date: string) => request<DailyCareStatus>('/daily-care/claim', 'POST', { date }),
  milestones: () => request<MilestoneStatus>('/milestones'),
  collections: () => request<CollectionStatus>('/collections'),
  claimCollection: (code: string) => request<CollectionStatus>('/collections/' + encodeURIComponent(code) + '/claim', 'POST'),
  rotation: () => request<RotationStatus>('/rotation'),
  claimRotation: (code: string) => request<{ balance: number; entry: RotationEntry }>('/rotation/' + encodeURIComponent(code) + '/claim', 'POST'),
  memory: () => request<{game: MemoryView | null}>('/memory'),
  startMemory: (requestId: string) => request<MemoryView>('/memory', 'POST', { requestId }),
  flipMemory: (id: string, move: MemoryFlip) => request<MemoryView>('/memory/' + id + '/flip', 'POST', move),
  endMemory: (id: string) => request<MemoryView>('/memory/' + id + '/end', 'POST'),
  memoryHistory: () => request<MemoryHistory>('/memory/history'),
  teamCare: () => request<TeamCareGoal[]>('/team-care'),
  teamInvitations: () => request<TeamCareGoal[]>('/team-care/invitations'),
  inviteTeamCare: (friendId: string, requestId: string, kind: 'care' | 'outing') =>
    request<TeamCareGoal>('/team-care', 'POST', { friendId, requestId, kind }),
  answerTeamCare: (id: string, accept: boolean) => request<TeamCareGoal>('/team-care/' + id + '/answer', 'PUT', { accept }),
  claimTeamCare: (id: string) => request<TeamCareGoal>('/team-care/' + id + '/claim', 'POST'),
  claimMilestone: (code: string) => request<MilestoneStatus>('/milestones/' + encodeURIComponent(code) + '/claim', 'POST'),
  shop: () => request<ShopCatalog>('/shop'),
  walletHistory: (before?: string) => request<WalletHistoryPage>('/wallet/history' + (before ? '?before=' + encodeURIComponent(before) : '')),
  exchangeItem: (itemCode: string, requestId: string) =>
    request<Purchase>('/shop/exchange', 'POST', { itemCode, requestId }),
  activities: () => request<ActivityStatus>('/activities'),
  startActivity: (kind: ActivityKind, requestId: string, destination?: string, program?: 'plaza_shift') =>
    request<ActivityStatus>('/activities', 'POST', { kind, requestId, destination, program }),
  claimActivity: (id: string) => request<ActivityStatus>('/activities/' + id + '/claim', 'POST'),
  travelJournal: (filter: TravelJournalFilter, before?: string) => {
    const params = new URLSearchParams()
    for (const [key, value] of Object.entries({ ...filter, before })) {
      if (value) params.set(key, value)
    }
    return request<TravelJournalPage>('/travel-journal' + (params.size ? '?' + params : ''))
  },
  friends: () => request<Friend[]>('/friends'),
  gifts: () => request<GiftMailbox>('/gifts'),
  sendGift: (gift: { recipientId: string; requestId: string; itemCode: string }) => request<GiftMailbox>('/gifts', 'POST', gift),
  requestFriend: (username: string) => request<Friend>('/friends/requests', 'POST', { username }),
  acceptFriend: (userId: string) => request<Friend>('/friends/requests/' + userId + '/accept', 'POST'),
  room: (roomId: string) => request<Room>('/rooms/' + roomId),
  saveRoomSettings: (roomId: string, settings: RoomSettings) =>
    request<RoomSettings>('/rooms/' + roomId + '/settings', 'PUT', settings),
  badges: (roomId: string) => request<BadgeSelection>('/rooms/' + roomId + '/badges'),
  selectRoomBadge: (roomId: string, code: string | null) =>
    request<BadgeSelection>('/rooms/' + roomId + '/badges', 'PUT', { code }),
  recentVisits: (roomId: string) => request<RecentVisitor[]>('/rooms/' + roomId + '/visits'),
  guestbook: (roomId: string) => request<GuestbookEntry[]>('/rooms/' + roomId + '/guestbook'),
  guestbookUnread: (roomId: string) => request<{ count: number }>('/rooms/' + roomId + '/guestbook/unread'),
  markGuestbookRead: (roomId: string, throughId: string) =>
    request<{ count: number }>('/rooms/' + roomId + '/guestbook/read', 'PUT', { throughId }),
  leaveGuestbookEntry: (roomId: string, content: string, requestId: string) =>
    request<GuestbookEntry>('/rooms/' + roomId + '/guestbook', 'POST', { content, requestId }),
  removeGuestbookEntry: (roomId: string, id: string) => request<void>('/rooms/' + roomId + '/guestbook/' + id, 'DELETE'),
  furniture: (roomId: string) => request<FurnitureLayout>('/rooms/' + roomId + '/furniture'),
  saveFurniture: (roomId: string, layout: FurnitureLayout) =>
    request<FurnitureLayout>('/rooms/' + roomId + '/furniture', 'PUT', layout),
  furniturePresets: (roomId: string) => request<FurniturePreset[]>('/rooms/' + roomId + '/furniture/presets'),
  saveFurniturePreset: (roomId: string, id: string, name: string, layout: FurnitureLayout) =>
    request<FurniturePreset>('/rooms/' + roomId + '/furniture/presets/' + id, 'PUT', { name, ...layout }),
  removeFurniturePreset: (roomId: string, id: string) =>
    request<void>('/rooms/' + roomId + '/furniture/presets/' + id, 'DELETE'),
  async care(petId: string, action: 'feed' | 'clean' | 'play', requestId: string, itemCode?: string) {
    const result = await request<CareResponse>('/pets/' + petId + '/' + action, 'POST', { requestId, itemCode })
    return { pet: petState(result.pet), inventory: result.inventory }
  },
}

