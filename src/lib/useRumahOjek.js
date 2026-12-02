import { useAuth } from '../context/AuthContext.jsx'
import { RUMAH_AHYAN } from './constants'

// Demo memakai rumah contoh, bukan titik asli
const TITIK_DEMO = [-6.2075, 106.862]

// Titik rumah Ahyan (akun ojek), selalu tampil di peta seperti kantor dan kampus.
export function useRumahOjek() {
  const { isDemo } = useAuth()
  return isDemo ? TITIK_DEMO : RUMAH_AHYAN
}
