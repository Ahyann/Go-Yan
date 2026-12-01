import { initializeApp, cert, getApps } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { getAuth } from 'firebase-admin/auth'

if (!getApps().length) {
  const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY)
  initializeApp({ credential: cert(serviceAccount) })
}

// Sama dengan UID akun ojek di src/lib/roles.js
const UID_OJEK = 'eHCzWlBeNtf97Ht4pcSEH72qHdA3'

// Status mode maintenance. Lewat server supaya pengunjung demo bisa membacanya tanpa aturan Firestore tambahan, dan
// hanya akun ojek yang bisa mengubahnya. Dokumennya sengaja satu untuk semua (tidak dipisah per demo).
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const dok = getFirestore().doc('state/maintenance')

    if (req.method === 'GET') {
      const snap = await dok.get()
      return res.status(200).json({ aktif: snap.data()?.aktif === true })
    }

    const authHeader = req.headers.authorization || ''
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null
    if (!idToken) return res.status(401).json({ error: 'Gak ada token' })

    let pengirim
    try {
      pengirim = await getAuth().verifyIdToken(idToken)
    } catch {
      return res.status(401).json({ error: 'Token gak valid' })
    }
    if (pengirim.uid !== UID_OJEK) return res.status(403).json({ error: 'Hanya akun ojek' })

    const { aktif } = req.body || {}
    if (typeof aktif !== 'boolean') return res.status(400).json({ error: 'aktif harus true atau false' })

    await dok.set({ aktif, diubahPada: Date.now() })
    return res.status(200).json({ aktif })
  } catch (err) {
    console.error('Gagal mengurus maintenance:', err)
    return res.status(500).json({ error: err.message })
  }
}
