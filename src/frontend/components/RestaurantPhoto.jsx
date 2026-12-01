// Shows a restaurant's real Google photo with the photographer credit, or 🍽️ while loading / if none.
// Owner: Abhijith. Use linkCredit={false} when the photo sits inside a button (links can't go in buttons).
import { useEffect, useState } from 'react'
import { getPhoto } from '../../backend/photos'

export default function RestaurantPhoto({ restaurant, className, width = 400, linkCredit = true }) {
  const [photo, setPhoto] = useState(null)
  const placeId = restaurant?.placeId

  useEffect(() => {
    let active = true
    setPhoto(null)
    getPhoto(placeId, width).then((p) => {
      if (active) setPhoto(p)
    })
    return () => {
      active = false
    }
  }, [placeId, width])

  return (
    <div className={`${className} photo-box`}>
      {photo ? <img src={photo.url} alt={restaurant.name} loading="lazy" /> : <span>🍽️</span>}
      {photo?.credit &&
        (linkCredit && photo.creditUrl ? (
          <a className="photo-credit" href={photo.creditUrl} target="_blank" rel="noreferrer">
            Photo: {photo.credit}
          </a>
        ) : (
          <span className="photo-credit">Photo: {photo.credit}</span>
        ))}
    </div>
  )
}
