// Group Pick: the group chooses between the 2 shortlisted places. Owner: Abhijith.
// Everyone taps one. When the last person picks, the most votes wins.
// A tie is broken by a fixed rule (backend/matching.js → breakTie):
// higher group match % → shorter walk → cheaper → coin flip.

import { useState } from 'react'
import Header from '../components/Header'
import RestaurantPhoto from '../components/RestaurantPhoto'
import MemberAvatar from '../components/MemberAvatar'
import { PageState } from '../components/PageState'
import { useGroup } from '../../backend/useGroup'
import { pickVote, cancelGroupPick, getMembers } from '../../backend/db'
import { evaluate } from '../../backend/matching'
import restaurants from '../../backend/data/restaurants.json'

export default function GroupPick() {
  const { code, group, memberId, loaded } = useGroup()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (!loaded || !group) {
    return <PageState loaded={loaded} group={group} />
  }

  const pick = group.pick
  if (!pick) {
    return <div className="empty">Waiting for the group pick to start…</div>
  }

  const options = pick.options
    .map(id => restaurants.find(r => r.id === id))
    .filter(Boolean)
    .map(r => evaluate(group, r))

  const members = getMembers(group)
  const myPick = pick.votes[memberId]
  const votedCount = members.filter(m => pick.votes[m.id]).length
  const countFor = id => members.filter(m => pick.votes[m.id] === id).length
  const nameOf = id => options.find(o => o.id === id)?.name ?? ''

  async function choose(id) {
    setBusy(true)
    try {
      await pickVote(code, memberId, id)
      setError('')
    } catch (err) {
      setError(err.message)
    }
    setBusy(false)
  }

  async function cancel() {
    try {
      await cancelGroupPick(code, memberId)
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <>
      <Header title="Group Pick" />

      <p className="muted centered">
        Tap the place you prefer. The one with the most votes wins.
      </p>

      <div className="pick-options">
        {options.map(r => {
          const mine = myPick === r.id
          return (
            <button
              key={r.id}
              className={`pick-card${mine ? ' selected' : ''}`}
              onClick={() => choose(r.id)}
              disabled={busy}
              aria-pressed={mine}
            >
              <RestaurantPhoto restaurant={r} className="pick-photo" width={300} linkCredit={false} />
              <strong>{r.name}</strong>
              <small>{r.cuisine} · {r.walkMin} min walk</small>
              <small>${r.priceMin}–${r.priceMax} · {r.matchPct}% match</small>
              <span className="pick-count">
                {countFor(r.id)} vote{countFor(r.id) === 1 ? '' : 's'}
              </span>
              {mine && <span className="pick-mine">✓ Your pick</span>}
            </button>
          )
        })}
      </div>

      <div className="notice">
        <strong>If it's a tie:</strong> the place with the higher group match wins,
        then the shorter walk, then the cheaper one.
      </div>

      <h3>Group Response</h3>

      <div className="card">
        <div className="ready-title">
          {votedCount} of {members.length} Picked
        </div>

        <div className="progress">
          <div
            style={{
              width: `${members.length ? votedCount / members.length * 100 : 0}%`
            }}
          />
        </div>

        {members.map(member => {
          const choice = pick.votes[member.id]
          return (
            <div className="member-row" key={member.id}>
              <MemberAvatar name={member.name} />
              <div className="grow">
                <strong>{member.name}</strong>
              </div>
              <span className={choice ? 'green' : 'muted'}>
                {choice ? `✓ ${nameOf(choice)}` : 'Waiting'}
              </span>
            </div>
          )
        })}
      </div>

      {error && <p className="error">{error}</p>}

      {myPick && (
        <p className="muted centered">
          You can change your pick until everyone has voted.
        </p>
      )}

      <button className="link-btn centered" onClick={cancel}>
        Cancel group pick
      </button>
    </>
  )
}
