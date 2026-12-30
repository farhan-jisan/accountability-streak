import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth } from 'firebase/auth'
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore'

const env = import.meta.env
// The browser tests set VITE_USE_EMULATORS so they never touch the real project.
const usingEmulators = env.DEV && (env.VITE_USE_EMULATORS === 'true' || !env.VITE_FIREBASE_API_KEY)

/** False when a production build was made without Firebase settings. */
export const configured = Boolean(env.VITE_FIREBASE_API_KEY) || usingEmulators

const app = initializeApp(
  usingEmulators || !configured
    ? { apiKey: 'demo', projectId: 'demo-accountability', authDomain: 'localhost' }
    : {
        apiKey: env.VITE_FIREBASE_API_KEY,
        authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
        projectId: env.VITE_FIREBASE_PROJECT_ID,
        appId: env.VITE_FIREBASE_APP_ID,
      },
)

export const auth = getAuth(app)
export const db = getFirestore(app)

if (usingEmulators) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
}
