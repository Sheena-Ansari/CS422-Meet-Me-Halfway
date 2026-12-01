# Restaurant photos (Google Places API) — Owner: Abhijith

Photos come live from Google for each restaurant's `placeId` in `restaurants.json`.
We don't save Google's photos (their rules only let us store the place ID), and every photo shows
its photographer's name ("Photo: …"), which Google requires.

## Setup (once)
1. Google Cloud console → project **meet-me-halfway-9fa6c** → link a **billing** account.
2. Enable **Places API (New)**.
3. APIs & Services → Credentials → **Create API key**. Restrict it:
   - Websites: `http://localhost:5173/*` and `https://<our-site>.vercel.app/*`
   - APIs: **Places API (New)** only
4. Places API (New) → Quotas → set the per-day request limit low (e.g. 300).

## Where the key goes
- **Your laptop:** create a file `.env.local` in the project root (it is git-ignored):
  `VITE_GOOGLE_MAPS_KEY=your-key-here` then restart `npm run dev`.
- **Vercel:** Project → Settings → Environment Variables → add `VITE_GOOGLE_MAPS_KEY`, then redeploy.

With no key, the app still works and shows 🍽️ placeholders.
