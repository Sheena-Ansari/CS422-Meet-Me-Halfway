// Where group records are saved. Owner: Abhijith.
// db.js only talks to this file, so the rest of the app never knows which storage is used.
//
//   Firebase mode (config filled in firebase.js): groups live in Firestore → works across phones.
//   Same-browser mode (no config): groups live in localStorage → works across tabs on one computer.
//
// Every store has the same 4 functions:
//   read(code)                → group or null
//   create(group)             → saves a new group
//   update(code, changeFn)    → reads the latest group, runs changeFn(group) to change it, saves it.
//                               In Firebase this is a transaction: if two phones save at the same
//                               moment, one of them retries with the newest data, so no vote is lost.
//   watch(code, callback)     → calls callback(group) now and on every change; returns stop()
import { doc, getDoc, setDoc, onSnapshot, runTransaction } from 'firebase/firestore'
import { firestore, firebaseEnabled } from './firebase.js'

// ---------- Firebase (Firestore) ----------

const groupDoc = (code) => doc(firestore, 'groups', code)

const firebaseStore = {
  mode: 'firebase',

  async read(code) {
    const snap = await getDoc(groupDoc(code))
    return snap.exists() ? snap.data() : null
  },

  async create(group) {
    await setDoc(groupDoc(group.code), group)
  },

  async update(code, change) {
    return runTransaction(firestore, async (tx) => {
      const snap = await tx.get(groupDoc(code))
      if (!snap.exists()) throw new Error('No group with that code')
      const group = snap.data()
      change(group)
      group.updatedAt = Date.now()
      tx.set(groupDoc(code), group)
      return group
    })
  },

  watch(code, callback) {
    return onSnapshot(
      groupDoc(code),
      (snap) => callback(snap.exists() ? snap.data() : null),
      (err) => {
        console.error('Firestore watch failed:', err)
        callback(null)
      }
    )
  },
}

// ---------- Same browser (localStorage) ----------

const key = (code) => `mmh:group:${code}`
const localListeners = new Map() // code -> Set of callbacks in THIS tab

function localRead(code) {
  try {
    const raw = localStorage.getItem(key(code))
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function localWrite(group) {
  localStorage.setItem(key(group.code), JSON.stringify(group))
  // Other tabs hear the browser's "storage" event; this tab must be told directly.
  localListeners.get(group.code)?.forEach((cb) => cb(group))
}

const localStore = {
  mode: 'local',

  async read(code) {
    return localRead(code)
  },

  async create(group) {
    localWrite(group)
  },

  async update(code, change) {
    const group = localRead(code)
    if (!group) throw new Error('No group with that code')
    change(group)
    group.updatedAt = Date.now()
    localWrite(group)
    return group
  },

  watch(code, callback) {
    if (!localListeners.has(code)) localListeners.set(code, new Set())
    localListeners.get(code).add(callback)
    const onStorage = (e) => {
      if (e.key === key(code)) callback(e.newValue ? JSON.parse(e.newValue) : null)
    }
    window.addEventListener('storage', onStorage)
    callback(localRead(code))
    return () => {
      localListeners.get(code)?.delete(callback)
      window.removeEventListener('storage', onStorage)
    }
  },
}

export const store = firebaseEnabled ? firebaseStore : localStore
