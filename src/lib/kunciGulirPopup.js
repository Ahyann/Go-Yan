// Selama ada popup (elemen bertanda data-popup), halaman di belakangnya tidak bisa digulir. overflow:hidden saja tidak
// cukup: layar app punya wadah gulir sendiri, dan di iPhone usapan di atas popup tetap diteruskan ke belakangnya. Jadi
// gerakan jari dan roda mouse ditahan, kecuali kalau di dalam popup itu sendiri ada daftar yang masih bisa digulir ke
// arah tersebut.

let awal = null

// Dari elemen yang disentuh naik sampai popupnya: adakah yang masih bisa digulir ke arah (dx, dy)?
// dx/dy positif = isi bergeser ke arah akhir (bawah / kanan).
function masihBisaGulir(elemen, popup, dx, dy) {
  const tegak = Math.abs(dy) >= Math.abs(dx)
  for (let el = elemen; el; el = el.parentElement) {
    const gaya = getComputedStyle(el)
    if (/(auto|scroll)/.test(tegak ? gaya.overflowY : gaya.overflowX)) {
      const posisi = tegak ? el.scrollTop : el.scrollLeft
      const maks = tegak ? el.scrollHeight - el.clientHeight : el.scrollWidth - el.clientWidth
      if (maks > 0 && ((tegak ? dy : dx) > 0 ? posisi < maks - 1 : posisi > 0)) return true
    }
    if (el === popup) break
  }
  return false
}

function tahan(e, dx, dy) {
  if (!e.cancelable || !document.querySelector('[data-popup]')) return
  const sasaran = e.target instanceof Element ? e.target : e.target?.parentElement
  // penggeser (slider) tetap bisa diseret
  if (sasaran?.matches('input[type="range"]')) return
  // peta Leaflet (juga yang dipakai bersama popup GO) menggeser isinya sendiri
  if (sasaran?.closest('.leaflet-container')) return
  const popup = sasaran?.closest('[data-popup]')
  if (!popup || !masihBisaGulir(sasaran, popup, dx, dy)) e.preventDefault()
}

export function kunciGulirPopup() {
  const opsi = { passive: false, capture: true }
  document.addEventListener('touchstart', (e) => {
    awal = { x: e.touches[0].clientX, y: e.touches[0].clientY }
  }, { passive: true, capture: true })
  document.addEventListener('touchmove', (e) => {
    if (!awal) return
    const { clientX: x, clientY: y } = e.touches[0]
    const dx = awal.x - x
    const dy = awal.y - y
    awal = { x, y }
    if (dx || dy) tahan(e, dx, dy)
  }, opsi)
  document.addEventListener('wheel', (e) => tahan(e, e.deltaX, e.deltaY), opsi)
}
