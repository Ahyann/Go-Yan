import { auth } from './firebase'
import { catat } from './debugLog'

// Perangkat yang pernah login akun ojek tetap boleh masuk demo selama maintenance. Pengaturan perangkat, jadi sengaja
// tidak ikut dihapus saat logout. Ini pemberitahuan, bukan kunci keamanan.
const KUNCI_PEMILIK = 'goyan:perangkat-pemilik'

export function tandaiPerangkatPemilik() {
  try { localStorage.setItem(KUNCI_PEMILIK, '1') } catch { /* abaikan */ }
}

export function perangkatPemilik() {
  try { return localStorage.getItem(KUNCI_PEMILIK) === '1' } catch { return false }
}

// true / false dari server, atau null kalau tidak bisa dipastikan (offline, server lambat, atau di `npm run dev` yang
// tidak menjalankan /api). Pemanggil menganggap null sebagai "tidak maintenance" supaya app tidak ikut terkunci.
export async function bacaMaintenance(batasMs = 4000) {
  const kontrol = new AbortController()
  const batas = setTimeout(() => kontrol.abort(), batasMs)
  try {
    const res = await fetch('/api/maintenance', { cache: 'no-store', signal: kontrol.signal })
    if (!res.ok) return null
    const data = await res.json()
    return data.aktif === true
  } catch (err) {
    catat('maintenance: gagal baca', err.message)
    return null
  } finally {
    clearTimeout(batas)
  }
}

export async function aturMaintenance(aktif) {
  const token = await auth?.currentUser?.getIdToken()
  const res = await fetch('/api/maintenance', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ aktif }),
  })
  if (!res.ok) throw new Error(`status ${res.status}`)
  return (await res.json()).aktif === true
}
