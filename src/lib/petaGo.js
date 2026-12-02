import { useSyncExternalStore } from 'react'

// Penghubung antara popup GO dan peta Home. Popup tidak punya peta sendiri: peta Home tetap di tempatnya, dan
// LapisanGoBersama (dipasang di dalam peta Home) menggambar titik, rute, dan menggeser peta sesuai keadaan popup
// yang dipublikasikan di sini. Dengan begitu peta yang dipakai selalu peta yang sama, tidak berganti saat popup buka/tutup.
let keadaan = { aktif: false }
const pendengar = new Set()

export const setPetaGo = (sebagian) => {
  keadaan = { ...keadaan, ...sebagian }
  pendengar.forEach((f) => f())
}
export const resetPetaGo = () => {
  keadaan = { aktif: false }
  pendengar.forEach((f) => f())
}
export const usePetaGo = () =>
  useSyncExternalStore(
    (f) => { pendengar.add(f); return () => pendengar.delete(f) },
    () => keadaan
  )

// Hanya bendera aktif: dipakai PetaStatus (komponen berat) supaya tidak ikut render ulang tiap perubahan kecil popup
export const usePetaGoAktif = () =>
  useSyncExternalStore(
    (f) => { pendengar.add(f); return () => pendengar.delete(f) },
    () => keadaan.aktif
  )
