// Owner: Sheena

import { useNavigate } from 'react-router-dom'
import RestaurantPhoto from './RestaurantPhoto'

export default function RestaurantCard({
  restaurant: r,
  code,
  saved,
  onToggle
}) {
  const nav = useNavigate()

  return (
    <article className="restaurant-card">
      <button
        className="restaurant-main"
        onClick={() => nav(`/g/${code}/r/${r.id}`)}
      >
        <RestaurantPhoto restaurant={r} className="food-photo" width={240} linkCredit={false} />

        <div className="restaurant-info">
          <strong>{r.name}</strong>

          <div>
            ★ {r.rating} ({r.reviewCount}) ·
            ${r.priceMin}–${r.priceMax}
          </div>

          <small>
            {[
              r.cuisine,
              r.dietary?.halal && 'Halal options',
              r.dietary?.vegetarian && 'Vegetarian options',
              r.dietary?.vegan && 'Vegan options',
            ].filter(Boolean).join(' · ')}
          </small>

          <small>
            <span className={r.openNow ? 'green' : 'error'}>{r.openNow ? 'Open now' : 'Closed now'}</span>
            {' · '}◷ {r.miles?.toFixed(1)} mi
            ({r.walkMin} min walk)
          </small>

          <span className="badge">
            {r.badge || `${r.matchPct}% match`}
          </span>
        </div>
      </button>

      <button
        className="save"
        title="Toggle shortlist"
        aria-label="Toggle shortlist"
        onClick={() => onToggle(r.id)}
      >
        {saved ? '♥' : '♡'}
      </button>
    </article>
  )
}
