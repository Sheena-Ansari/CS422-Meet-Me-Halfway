// // Owner: Sheena
// export default function Details() {
//   return <div className="todo">Details screen (coming soon)</div>
// }

import { useState } from 'react'
import { useParams } from 'react-router-dom'
import Header from '../components/Header'
import RestaurantPhoto from '../components/RestaurantPhoto'
import { PageState } from '../components/PageState'
import { useGroup } from '../../backend/useGroup'
import { toggleShortlist, propose } from '../../backend/db'
import { evaluate, hoursText, DAY_NAMES } from '../../backend/matching'
import restaurants from '../../backend/data/restaurants.json'

export default function Details() {
  const { id } = useParams()
  const { code, group, memberId, loaded } = useGroup()
  const [tab, setTab] = useState('overview')
  const [error, setError] = useState('')

  if (!loaded || !group) {
    return <PageState loaded={loaded} group={group} />
  }

  const raw = restaurants.find(r => r.id === id)

  if (!raw) {
    return <div className="empty">Restaurant not found.</div>
  }

  const r = evaluate(group, raw)
  const today = new Date().getDay()
  const saved = group.shortlist.includes(id)

  async function action(fn) {
    try {
      await fn()
      setError('')
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <>
      <Header
        title="Restaurant Details"
        back={`/g/${code}/results`}
      />

      <RestaurantPhoto restaurant={r} className="hero-photo" width={800} />

      <h1 className="restaurant-title">{r.name}</h1>

      <p className="muted">
        ★ {r.rating} ({r.reviewCount}) · {r.cuisine}
      </p>

      <div className="stat-row">
        <div>
          <strong>📍 {r.miles?.toFixed(1)} mi</strong>
          <small>{r.walkMin} min walk</small>
        </div>

        <div>
          <strong className={r.openNow ? 'green' : 'error'}>
            {r.openNow ? 'Open' : 'Closed'}
          </strong>
          <small>Today: {hoursText(r, today)}</small>
        </div>

        <div>
          <strong>${r.priceMin}–${r.priceMax}</strong>
          <small>per person</small>
        </div>
      </div>

      <div className="tabs">
        <button
          className={tab === 'overview' ? 'active' : ''}
          onClick={() => setTab('overview')}
        >
          Overview
        </button>

        <button
          className={tab === 'menu' ? 'active' : ''}
          onClick={() => setTab('menu')}
        >
          Menu
        </button>
      </div>

      {tab === 'overview' ? (
        <>
          <h3>About</h3>
          <p>{r.about}</p>

          <h3>Hours</h3>
          <div className="hours-list">
            {DAY_NAMES.map((day, i) => (
              <div key={day} className={`hours-row ${i === today ? 'today' : ''}`}>
                <span>{day}</span>
                <span>{hoursText(r, i)}</span>
              </div>
            ))}
          </div>

          <h3>Dietary Accommodations</h3>
          <div className="chips">
            {Object.entries(r.dietary || {}).map(([key, value]) => (
              <span
                key={key}
                className={`diet-tag ${value ? 'green' : 'muted'}`}
              >
                {value ? '✓' : '×'} {key}
              </span>
            ))}
          </div>

          <h3>Group Match: {r.matchPct}%</h3>
          <p className="muted">{r.badge}</p>

          {r.fans?.length > 0 && (
            <p>{r.fans.join(', ')} prefer this cuisine.</p>
          )}
        </>
      ) : (
        <>
          <h3>Menu Highlights</h3>
          {!r.menu?.length && (
            <p className="muted">We haven't added menu items for this place yet. Use the full menu link below.</p>
          )}
          {r.menu?.map((item, index) => (
            <div className="menu-row" key={index}>
              <span>{item.item}</span>
              <strong>${item.price}</strong>
            </div>
          ))}

          {r.menuApprox && r.menu?.length > 0 && (
            <p className="muted">Prices are approximate.</p>
          )}

          {r.menuUrl && (
            <a
              className="btn secondary"
              style={{ textDecoration: 'none', textAlign: 'center' }}
              href={r.menuUrl}
              target="_blank"
              rel="noreferrer"
            >
              See full menu ↗
            </a>
          )}
        </>
      )}

      <a
        className="map-link"
        href={r.mapsUrl}
        target="_blank"
        rel="noreferrer"
      >
        View on Google Maps ↗
      </a>

      {error && <p className="error">{error}</p>}

      <button
        className="btn secondary"
        onClick={() => action(() => toggleShortlist(code, id))}
      >
        {saved ? 'Remove from Shortlist' : 'Add to Shortlist'}
      </button>

      <button
        className="btn"
        onClick={() => action(() => propose(code, memberId, id))}
      >
        Propose to Group
      </button>
    </>
  )
}
