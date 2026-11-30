// // Owner: Malika
// export default function Lobby() {
//   return <div className="todo">Lobby screen (coming soon)</div>
// }

import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import Header from '../components/Header'
import MemberAvatar from '../components/MemberAvatar'
import PageState from '../components/PageState'
import { useGroup } from '../../backend/useGroup'
import { startBrowsing, inviteLink } from '../../backend/db'
import { groupBudget } from '../../backend/matching'

export default function Lobby() {
  const { code } = useParams()
  const nav = useNavigate()
  const { group, memberId } = useGroup(code)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  if (!group) {
    return <PageState message="Loading group..." />
  }

  const members = Object.entries(group.members)
  const ready = members.filter(([, m]) => m.ready).length
  const isHost = memberId === group.hostId
  const allReady = ready === members.length

  // Copy works everywhere. Share opens the phone's share sheet (Messages, WhatsApp...) where supported.
  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(inviteLink(code))
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setError('Could not copy. Press and hold the link to copy it.')
    }
  }

  async function shareInvite() {
    try {
      await navigator.share({
        title: 'Meet Me Halfway',
        text: `Join my Meet Me Halfway group "${group.name}" (code ${code})`,
        url: inviteLink(code),
      })
    } catch {
      // the person closed the share menu: nothing to do
    }
  }

  async function findRestaurants() {
    try {
      await startBrowsing(code, memberId)
      nav(`/g/${code}/results`)
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <>
      <Header title="Group Preferences" />

      <div className="card">
        <h3>{ready} of {members.length} Ready</h3>
        <progress
          value={ready}
          max={members.length}
        />
      </div>

      <h3>Group Details</h3>

      <div className="card">
        <p><strong>Group Name</strong></p>
        <p>{group.name}</p>

        <p><strong>Location</strong></p>
        <p>{group.start.label}</p>

        <p><strong>Budget</strong></p>
        <p>Up to ${groupBudget(group)}</p>

        <p><strong>Group Code</strong></p>
        <h2>{code}</h2>
        <p className="muted" style={{ wordBreak: 'break-all' }}>{inviteLink(code)}</p>
        <button className="btn secondary" onClick={copyInvite}>
          {copied ? 'Link copied ✓' : 'Copy invite link'}
        </button>
        {navigator.share && (
          <button className="btn secondary" onClick={shareInvite} style={{ marginTop: 8 }}>
            Share…
          </button>
        )}
      </div>

      <h3>Members' Preferences</h3>

      <div className="card">
        {members.map(([id, member]) => (
          <div className="member-row" key={id}>
            <MemberAvatar name={member.name} />

            <div>
              <strong>{member.name}</strong>
              <p className="muted">
                {member.cuisines?.join(', ') || 'No cuisine preference'}
              </p>
              <p className="muted">
                {member.dietary?.join(', ') || 'No restrictions'}
              </p>
            </div>

            <span>
              {member.ready ? '✓' : 'Waiting'}
            </span>
          </div>
        ))}
      </div>

      {error && <p className="error">{error}</p>}

      {isHost ? (
        <button
          className="btn"
          disabled={!allReady || members.length < 2}
          onClick={findRestaurants}
        >
          Find Restaurants
        </button>
      ) : (
        <p className="muted">
          Waiting for the host to find restaurants...
        </p>
      )}

      <button
        className="btn secondary"
        onClick={() => nav(`/g/${code}/prefs`)}
      >
        Edit My Preferences
      </button>
    </>
  )
}