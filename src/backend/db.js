// Group actions: create, join, preferences, shortlist, propose, vote. Owner: Abhijith.
// Spec: docs/BUILD_PLAN.md → "The group record" and "Functions in db.js".
//
// Group records are saved through store.js (Firebase across phones, or localStorage in one browser).
// Each person's own member ID is remembered on their device (see "who am I" below).
//
// Every action is async: screens call it with `await` inside try/catch.
// When an action is not allowed, it throws an Error with a friendly message for the screen to show.

import { STATUS, BUDGET, MAX_GROUP_SIZE } from './constants.js'
import { store } from './store.js'
import { breakTie } from './matching.js'
import restaurants from './data/restaurants.json'

export const storageMode = store.mode // 'firebase' or 'local'

const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789' // no 0/O or 1/I

// ---------- small helpers ----------

export function normalizeCode(code) {
  return String(code || '').trim().toUpperCase()
}

function randomCode() {
  let code = ''
  for (let i = 0; i < 6; i++) code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]
  return code
}

function randomMemberId() {
  return 'm_' + Math.random().toString(36).slice(2, 8)
}

function newMember(name) {
  return { name: name.trim(), cuisines: [], dietary: [], budget: BUDGET.default, ready: false }
}

// ---------- who am I (per device / per tab) ----------
// sessionStorage = this tab only, so several tabs on one laptop can be different people (testing).
// localStorage   = this browser, so on a phone you stay in the group after closing and reopening the tab.

const meKey = (code) => `mmh:me:${code}`

function rememberMe(code, memberId) {
  try { sessionStorage.setItem(meKey(code), memberId) } catch { /* ignore */ }
  try { localStorage.setItem(meKey(code), memberId) } catch { /* ignore */ }
}

/** This tab's member ID for the group, or null. */
export function getMyMemberId(code) {
  const c = normalizeCode(code)
  try {
    return sessionStorage.getItem(meKey(c)) || localStorage.getItem(meKey(c))
  } catch {
    return null
  }
}

/** Forget this device's membership (Create Another Group). */
export function leaveGroup(code) {
  const c = normalizeCode(code)
  try { sessionStorage.removeItem(meKey(c)) } catch { /* ignore */ }
  try { localStorage.removeItem(meKey(c)) } catch { /* ignore */ }
}

// ---------- reading ----------

/** Read the group once, or null. */
export async function getGroup(code) {
  return store.read(normalizeCode(code))
}

/** Call callback(group) now and on every change from any phone or tab. Returns unsubscribe(). */
export function subscribeGroup(code, callback) {
  return store.watch(normalizeCode(code), callback)
}

/** Members as an array: [{ id, name, cuisines, dietary, budget, ready }, ...] */
export function getMembers(group) {
  if (!group) return []
  return Object.entries(group.members).map(([id, m]) => ({ id, ...m }))
}

/** Link friends can open to join, e.g. https://site/join/K7P2QX */
export function inviteLink(code) {
  return `${window.location.origin}/join/${normalizeCode(code)}`
}

// ---------- actions ----------

/** Create a group; the creator is host. Returns { code, memberId }. */
export async function createGroup(name, start, hostName) {
  if (!name?.trim()) throw new Error('Please enter a group name')
  if (!hostName?.trim()) throw new Error('Please enter your name')

  let code = randomCode()
  while (await store.read(code)) code = randomCode() // avoid the rare clash

  const memberId = randomMemberId()
  const now = Date.now()
  await store.create({
    code,
    name: name.trim(),
    hostId: memberId,
    start,
    status: STATUS.LOBBY,
    members: { [memberId]: newMember(hostName) },
    shortlist: [],
    proposal: null,
    lastRejection: null,
    finalId: null,
    pick: null, // group pick in progress: { options, by, votes }
    decision: null, // how the final choice was made (shown on Confirmed)
    createdAt: now,
    updatedAt: now,
  })
  rememberMe(code, memberId)
  return { code, memberId }
}

/** Join a group still in the lobby. Returns memberId. */
export async function joinGroup(code, name) {
  const c = normalizeCode(code)
  if (c.length !== 6) throw new Error('Codes are 6 characters')
  if (!name?.trim()) throw new Error('Please enter your name')

  const memberId = randomMemberId()
  await store.update(c, (g) => {
    if (g.status !== STATUS.LOBBY) throw new Error('This group has already started')
    if (Object.keys(g.members).length >= MAX_GROUP_SIZE) throw new Error('This group is full')
    g.members[memberId] = newMember(name)
  })
  rememberMe(c, memberId)
  return memberId
}

/** prefs = { cuisines: [], dietary: [], budget: 20 }. Empty cuisines = no preference. Sets ready: true. */
export async function savePreferences(code, memberId, prefs) {
  await store.update(normalizeCode(code), (g) => {
    const m = g.members[memberId]
    if (!m) throw new Error('You are not in this group')
    g.members[memberId] = {
      ...m,
      cuisines: prefs.cuisines ?? [],
      dietary: prefs.dietary ?? [],
      budget: prefs.budget ?? BUDGET.default,
      ready: true,
    }
  })
}

/** Host only: status → browsing. Needs 2+ members, all ready. */
export async function startBrowsing(code, memberId) {
  await store.update(normalizeCode(code), (g) => {
    if (g.hostId !== memberId) throw new Error('Only the host can start')
    const members = Object.values(g.members)
    if (members.length < 2) throw new Error('Wait for at least one friend to join')
    if (!members.every((m) => m.ready)) throw new Error('Not everyone is ready yet')
    g.status = STATUS.BROWSING
  })
}

/** Add/remove from the shared shortlist (max 2). Returns the new shortlist. */
export async function toggleShortlist(code, restaurantId) {
  const g = await store.update(normalizeCode(code), (g) => {
    if (g.shortlist.includes(restaurantId)) {
      g.shortlist = g.shortlist.filter((id) => id !== restaurantId)
    } else {
      if (g.shortlist.length >= 2) throw new Error('Shortlist is full. Remove one to add another.')
      g.shortlist.push(restaurantId)
    }
  })
  return g.shortlist
}

/** Propose a restaurant; proposer votes yes; status → voting. */
export async function propose(code, memberId, restaurantId) {
  await store.update(normalizeCode(code), (g) => {
    if (!g.members[memberId]) throw new Error('You are not in this group')
    if (g.status === STATUS.VOTING) throw new Error('A vote is already happening')
    if (g.status === STATUS.PICKING) throw new Error('The group is picking between two places right now')
    g.proposal = {
      restaurantId,
      by: memberId,
      votes: { [memberId]: { vote: 'yes', reason: '' } },
    }
    g.lastRejection = null
    g.status = STATUS.VOTING
  })
}

/** yes = true/false. All yes → confirmed. Any no → browsing + lastRejection. */
export async function vote(code, memberId, yes, reason = '') {
  await store.update(normalizeCode(code), (g) => {
    if (!g.proposal) throw new Error('There is nothing to vote on')
    const m = g.members[memberId]
    if (!m) throw new Error('You are not in this group')

    if (!yes) {
      g.lastRejection = {
        memberId,
        name: m.name,
        restaurantId: g.proposal.restaurantId,
        reason: reason.trim(),
      }
      g.proposal = null
      g.status = STATUS.BROWSING
      return
    }

    g.proposal.votes[memberId] = { vote: 'yes', reason: '' }
    const allYes = Object.keys(g.members).every((id) => g.proposal.votes[id]?.vote === 'yes')
    if (allYes) {
      g.finalId = g.proposal.restaurantId
      g.decision = { method: 'approve', winnerId: g.finalId }
      g.status = STATUS.CONFIRMED
    }
  })
}

// ---------- group pick (tie-breaker) ----------
// The group chooses between the 2 shortlisted places. Everyone taps one.
// When the last person picks: most votes wins; a tie is broken by matching.breakTie
// (higher match % → shorter walk → cheaper → coin flip). The result is saved in g.decision
// so the Confirmed screen can explain how the group decided.

/** Start a group pick between the 2 shortlisted restaurants. Status → picking. */
export async function startGroupPick(code, memberId) {
  await store.update(normalizeCode(code), (g) => {
    if (!g.members[memberId]) throw new Error('You are not in this group')
    if (g.status === STATUS.VOTING) throw new Error('A vote is already happening')
    if (g.status === STATUS.PICKING) return // someone else already started it
    if (g.shortlist.length !== 2) throw new Error('Shortlist exactly 2 places first')
    g.pick = { options: [...g.shortlist], by: memberId, votes: {} }
    g.proposal = null
    g.lastRejection = null
    g.status = STATUS.PICKING
  })
}

/** Record (or change) this member's pick. When everyone has picked, decide and confirm. */
export async function pickVote(code, memberId, restaurantId) {
  await store.update(normalizeCode(code), (g) => {
    if (g.status !== STATUS.PICKING || !g.pick) throw new Error('There is no group pick right now')
    if (!g.members[memberId]) throw new Error('You are not in this group')
    if (!g.pick.options.includes(restaurantId)) throw new Error('Pick one of the two places')

    g.pick.votes[memberId] = restaurantId

    const memberIds = Object.keys(g.members)
    if (!memberIds.every((id) => g.pick.votes[id])) return // still waiting for someone

    const [a, b] = g.pick.options
    const tally = { [a]: 0, [b]: 0 }
    memberIds.forEach((id) => { tally[g.pick.votes[id]]++ })

    let decision
    if (tally[a] !== tally[b]) {
      const winnerId = tally[a] > tally[b] ? a : b
      decision = { method: 'pick', winnerId, tally, tie: false }
    } else {
      const ra = restaurants.find((r) => r.id === a)
      const rb = restaurants.find((r) => r.id === b)
      const { winnerId, reason } = breakTie(g, ra, rb)
      decision = { method: 'pick', winnerId, tally, tie: true, reason }
    }

    g.decision = decision
    g.finalId = decision.winnerId
    g.status = STATUS.CONFIRMED
  })
}

/** Stop the group pick and go back to browsing. */
export async function cancelGroupPick(code, memberId) {
  await store.update(normalizeCode(code), (g) => {
    if (!g.members[memberId]) throw new Error('You are not in this group')
    if (g.status !== STATUS.PICKING) return
    g.pick = null
    g.status = STATUS.BROWSING
  })
}
