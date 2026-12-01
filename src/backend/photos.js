// Real restaurant photos from Google Places API (New). Owner: Abhijith.
// Google's rules: we may store the place ID, but not the photos, so photos load live.
// Every photo must show its photographer's name (the "Photo: ..." credit).
// Setup: docs/PHOTOS.md. With no key, the app shows the 🍽️ placeholder.

const KEY = import.meta.env.VITE_GOOGLE_MAPS_KEY || 'AIzaSyB13FSVeTzovu7i8dHh1G8QWSBKXuiHsw4'
export const photosEnabled = Boolean(KEY)

// placeId -> Promise of the first photo's info. Kept only while the page is open.
const cache = new Map()

async function loadPhotoInfo(placeId) {
  const res = await fetch(`https://places.googleapis.com/v1/places/${placeId}`, {
    headers: { 'X-Goog-Api-Key': KEY, 'X-Goog-FieldMask': 'photos' },
  })
  if (!res.ok) throw new Error(`Places API ${res.status}`)
  const data = await res.json()
  const photo = data.photos?.[0]
  if (!photo) return null
  const author = photo.authorAttributions?.[0]
  return { name: photo.name, credit: author?.displayName || '', creditUrl: author?.uri || '' }
}

/** { url, credit, creditUrl } for a restaurant's main photo, or null (no key, no photo, or an error). */
export async function getPhoto(placeId, maxWidth = 600) {
  if (!KEY || !placeId) return null
  if (!cache.has(placeId)) {
    cache.set(placeId, loadPhotoInfo(placeId).catch((err) => {
      console.warn('Photo not loaded:', err.message)
      return null
    }))
  }
  const info = await cache.get(placeId)
  if (!info) return null
  return {
    url: `https://places.googleapis.com/v1/${info.name}/media?maxWidthPx=${maxWidth}&key=${KEY}`,
    credit: info.credit,
    creditUrl: info.creditUrl,
  }
}
