// Filtering, scoring, distance, time. Pure functions: no React, no storage.
// Owner: Fatima. Spec: docs/BUILD_PLAN.md → "Matching rules".
// Screens never compute these numbers themselves; they call these.
import { MAX_DISTANCE_MILES } from './constants.js'

const DIETARY_KEY = { Halal: 'halal', Vegetarian: 'vegetarian', Vegan: 'vegan' }

/** Straight-line miles between two { lat, lng } points (Haversine formula). */
export function distanceMiles(a, b) {
  if (!a || !b) return 0
  const R = 3958.8 // Earth radius in miles
  const rad = (d) => (d * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

/** Walking minutes at about 3 mph: max(1, round(miles × 20)). */
export function walkMinutes(miles) {
  return Math.max(1, Math.round(miles * 20))
}

// Hours are stored per day: { sun: [["11:00","21:00"]], mon: [], ... }
// [] = closed that day. Two ranges = closes mid-day. "24:00" = midnight.
// A range like ["16:00","01:00"] closes after midnight (the next morning).
export const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const toMin = (t) => {
  const [hh, mm] = t.split(':').map(Number)
  return hh * 60 + mm
}

/** The [open, close] ranges for one day (0 = Sunday). Also accepts the old { open, close } format. */
export function rangesFor(restaurant, dayIndex) {
  const h = restaurant?.hours
  if (!h) return []
  if (h.open && h.close) return [[h.open, h.close]]
  return h[DAY_KEYS[dayIndex]] || []
}

/** True if the restaurant is open at `date`, using that day's hours (and last night's, if they ran past midnight). */
export function isOpenNow(restaurant, date = new Date()) {
  const now = date.getHours() * 60 + date.getMinutes()
  const today = date.getDay()
  const yesterday = (today + 6) % 7
  const openToday = rangesFor(restaurant, today).some(([o, c]) => {
    const open = toMin(o)
    const close = toMin(c)
    return close > open ? now >= open && now < close : now >= open
  })
  const stillOpenFromYesterday = rangesFor(restaurant, yesterday).some(([o, c]) => {
    const close = toMin(c)
    return close < toMin(o) && now < close
  })
  return openToday || stillOpenFromYesterday
}

/** "11:00 AM" from "11:00". */
export function formatTime(t) {
  let [hh, mm] = t.split(':').map(Number)
  if (hh === 24) hh = 0
  const suffix = hh >= 12 ? 'PM' : 'AM'
  const h12 = hh % 12 === 0 ? 12 : hh % 12
  return `${h12}:${String(mm).padStart(2, '0')} ${suffix}`
}

/** One day's hours as text: "11:00 AM – 9:00 PM", "Open 24 hours" or "Closed". */
export function hoursText(restaurant, dayIndex) {
  const ranges = rangesFor(restaurant, dayIndex)
  if (!ranges.length) return 'Closed'
  if (ranges.length === 1 && ranges[0][0] === '00:00' && ranges[0][1] === '24:00') return 'Open 24 hours'
  return ranges.map(([o, c]) => `${formatTime(o)} – ${formatTime(c)}`).join(', ')
}

/** Members as an array (works with the group record's members object). */
function membersOf(group) {
  return group?.members ? Object.values(group.members) : []
}

/** Lowest budget among members (0 if no members). */
export function groupBudget(group) {
  const budgets = membersOf(group).map((m) => m.budget).filter((b) => typeof b === 'number')
  return budgets.length ? Math.min(...budgets) : 0
}

/** Every dietary need anyone in the group picked, e.g. ['Halal', 'Vegetarian']. */
export function groupDietary(group) {
  return [...new Set(membersOf(group).flatMap((m) => m.dietary || []))]
}

/**
 * One restaurant for the group:
 * { ...restaurant, miles, walkMin, openNow, matchPct, badge, fans, fails }
 * fails = [] when it passes, otherwise any of 'distance' | 'budget' | 'dietary'
 */
export function evaluate(group, restaurant) {
  const members = membersOf(group)
  const miles = Math.round(distanceMiles(group?.start, restaurant) * 10) / 10

  const fails = []
  if (miles > MAX_DISTANCE_MILES) fails.push('distance')
  if (restaurant.priceMin > groupBudget(group)) fails.push('budget')
  const needs = groupDietary(group)
  if (needs.some((n) => restaurant.dietary?.[DIETARY_KEY[n]] !== true)) fails.push('dietary')

  // Cuisine is soft: who wants this restaurant's cuisine (or has no preference)?
  const fans = members
    .filter((m) => !m.cuisines?.length || m.cuisines.includes(restaurant.cuisine))
    .map((m) => m.name)
  const matchPct = members.length ? Math.round((fans.length / members.length) * 100) : 0

  let badge
  if (matchPct === 100) badge = 'Matches all preferences'
  else if (matchPct >= 50) badge = `Matches ${matchPct}% of cuisine picks`
  else badge = "Meets everyone's needs and budget"

  return {
    ...restaurant,
    miles,
    walkMin: walkMinutes(miles),
    openNow: isOpenNow(restaurant),
    matchPct,
    badge,
    fans,
    fails,
  }
}

/**
 * Restaurants passing every hard check, sorted.
 * sort: 'match' (default: match %, then closest) | 'closest' | 'cheapest'
 */
export function getResults(group, restaurants, sort = 'match') {
  const passing = restaurants.map((r) => evaluate(group, r)).filter((r) => r.fails.length === 0)
  const sorters = {
    match: (a, b) => b.matchPct - a.matchPct || a.miles - b.miles,
    closest: (a, b) => a.miles - b.miles,
    cheapest: (a, b) => a.priceMin - b.priceMin || a.miles - b.miles,
  }
  return passing.sort(sorters[sort] || sorters.match)
}

/** For the empty state: how many places each hard check removed → { distance, budget, dietary }. */
export function whyNoResults(group, restaurants) {
  const counts = { distance: 0, budget: 0, dietary: 0 }
  restaurants.forEach((r) => evaluate(group, r).fails.forEach((f) => counts[f]++))
  return counts
}
/**
 * Group pick tie-breaker between two restaurants (used when the vote is tied).
 * Rule, in order: higher group match % → shorter walk → cheaper → coin flip.
 * Returns { winnerId, reason } where reason finishes the sentence "<winner> wins because it ...".
 * `random` can be passed in for testing.
 */
export function breakTie(group, a, b, random = Math.random) {
  const ea = evaluate(group, a)
  const eb = evaluate(group, b)

  if (ea.matchPct !== eb.matchPct) {
    const [w, l] = ea.matchPct > eb.matchPct ? [ea, eb] : [eb, ea]
    return { winnerId: w.id, reason: `matches more of the group (${w.matchPct}% vs ${l.matchPct}%)` }
  }
  if (ea.walkMin !== eb.walkMin) {
    const [w, l] = ea.walkMin < eb.walkMin ? [ea, eb] : [eb, ea]
    return { winnerId: w.id, reason: `is a shorter walk (${w.walkMin} min vs ${l.walkMin} min)` }
  }
  if (ea.priceMin !== eb.priceMin) {
    const [w, l] = ea.priceMin < eb.priceMin ? [ea, eb] : [eb, ea]
    return { winnerId: w.id, reason: `is cheaper (from $${w.priceMin} vs $${l.priceMin})` }
  }
  const w = random() < 0.5 ? ea : eb
  return { winnerId: w.id, reason: 'won the coin flip (both were equal on match, walk and price)' }
}
