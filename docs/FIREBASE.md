# Firebase setup (joining from different phones)

Owner: Abhijith. Code: `src/backend/firebase.js` (config), `src/backend/store.js` (storage), `src/backend/db.js` (group actions).

## How it works

- Each group is one Firestore document: `groups/<CODE>` (same JSON shape as docs/BUILD_PLAN.md → "The group record").
- Every phone listens to that document with `onSnapshot`, so "3 of 4 Ready", proposals and votes update on all phones instantly.
- Every change runs in a Firestore **transaction**, so two people voting at the same moment cannot overwrite each other.
- Each phone remembers its own member ID in the browser (sessionStorage per tab + localStorage per browser), so closing and reopening the tab keeps you in the group.
- If `firebase.js` has no config, the app falls back to **same-browser mode** (localStorage): it still works across tabs on one computer.

## Setup (once)

1. console.firebase.google.com → Create project `meet-me-halfway` (Analytics off).
2. Build → Firestore Database → Create database → location `nam5 (United States)` → Start in test mode.
3. Project settings → Your apps → Web (`</>`) → register app → copy `firebaseConfig` into `src/backend/firebase.js`.
4. Firestore → **Rules** tab → paste the rules below → Publish. (Test mode stops working after 30 days; these rules don't expire.)

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Only the groups collection is used. Anyone with the app can read/write a group
    // if they know its 6-character code. Fine for a class prototype (no accounts, no personal data).
    match /groups/{code} {
      allow read: if code.size() == 6;
      allow create, update: if code.size() == 6
        && request.resource.data.code == code
        && request.resource.data.members.size() <= 8;
      allow delete: if false;
    }
  }
}
```

## Testing

- Two phones (or a phone + a laptop) on the live Vercel link: create on one, open the invite link on the other.
- You can still test on one laptop with several tabs.
- Data shows live in Firebase console → Firestore → `groups`.
