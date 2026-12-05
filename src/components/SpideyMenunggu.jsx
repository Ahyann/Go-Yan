import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLanguage } from '../context/LanguageContext.jsx'
import { playWhooshMasuk, playSpideySentuh, mulaiDengungHijau, playLevelKilat } from '../lib/sound'
import { getar, POLA_GETAR } from '../lib/getar'
import { bentukKotak, KOLOM } from './SplashLabaLaba.jsx'

const KOTAK_LABA = bentukKotak()
const BARIS_LABA = 23

// Angka acak yang selalu sama untuk kotak yang sama.
function acak(i, k = 1) {
  const x = Math.sin(i * 91.7 + k * 13.3) * 43758.5453
  return x - Math.floor(x)
}

// Parameter gerak tiap kotak logo (satuan = 1 kotak): arah meledak dari tengah saat masuk, arah melayang naik saat
// diterima, dan arah jatuh berputar saat dibatalkan, beserta jeda masing-masing supaya tidak serempak.
const PARAM_KOTAK = KOTAK_LABA.map(({ r, c }, n) => ({
  r,
  c,
  x: (c - 8.5) * -0.75,
  y: (r - 11) * -0.75,
  dMasuk: 0.3 + Math.hypot(r - 11, c - 8.5) * 0.05,
  naik: -14 - acak(n) * 11,
  geser: (acak(n, 3) - 0.5) * 5,
  dOk: (22 - r) * 0.02,
  jatuh: 22 + acak(n, 2) * 10,
  putar: ((acak(n, 7) - 0.5) * 240 * Math.PI) / 180,
  sisi: (acak(n, 8) - 0.5) * 6,
  dGagal: acak(n, 5) * 0.5 + r * 0.01,
}))

const biru = [158, 230, 255]
const putih = [255, 255, 255]
const hijau = [74, 222, 128]
const merah = [255, 90, 90]
const campur = (a, b, u) => `rgb(${Math.round(a[0] + (b[0] - a[0]) * u)},${Math.round(a[1] + (b[1] - a[1]) * u)},${Math.round(a[2] + (b[2] - a[2]) * u)})`

// Logo laba-laba latar digambar di SATU kanvas (bukan ratusan elemen SVG yang masing-masing dianimasikan, yang
// berat sekali di HP). Tiga keadaan: masuk (kotak meledak dari tengah lalu pita cahaya menyapu), diterima (menyala
// hijau lalu melayang naik), dibatalkan (memerah, bergetar, lalu berjatuhan).
// langsungJadi: logo tampil utuh sejak awal tanpa efek kotak meledak dari tengah (dipakai saat logo dari halaman login
// sudah membesar ke posisi ini, jadi perpindahannya menyambung tanpa logo dibangun ulang)
function LogoLatar({ sk, lebar, tinggi, mode, pusat = 0.47, modeMerah = false, langsungJadi = false }) {
  const refKanvas = useRef(null)
  const refMulai = useRef({ mode: null, t: 0 })
  useEffect(() => {
    const kanvas = refKanvas.current
    if (!kanvas) return undefined
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    kanvas.width = Math.round(lebar * dpr)
    kanvas.height = Math.round(tinggi * dpr)
    const ctx = kanvas.getContext('2d')
    const kurangGerak = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (refMulai.current.mode !== mode) refMulai.current = { mode, t: performance.now() }
    const mulai = refMulai.current.t
    const ox = lebar / 2 - (KOLOM * sk) / 2
    const oy = tinggi * pusat - (BARIS_LABA * sk) / 2
    let id = 0
    let terakhir = 0
    const gambar = (now) => {
      // saat menunggu (pita cahaya saja) cukup 30 gambar per detik supaya HP tidak bekerja berlebihan
      if (mode === 'masuk' && now - mulai > 2400 && now - terakhir < 33) { id = requestAnimationFrame(gambar); return }
      terakhir = now
      const t = kurangGerak ? 99 : (now - mulai) / 1000
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, lebar, tinggi)
      let hidup = false
      // posisi pita cahaya (baris) saat menunggu
      let yPita = null
      if (mode === 'masuk' && t >= 1.7) {
        const fase = ((t - 1.7) % 4.2) / 4.2
        const k = Math.min(fase / 0.7, 1)
        yPita = -10 + 33 * ((1 - Math.cos(Math.PI * k)) / 2)
      }
      for (const g of PARAM_KOTAK) {
        let tx = 0, ty = 0, skala = 1, rot = 0, alfa = 1, warna = modeMerah ? campur(merah, merah, 0) : campur(biru, biru, 0)
        if (mode === 'masuk') {
          const p = langsungJadi ? 1 : (t - g.dMasuk) / 1.1
          if (p < 0) { hidup = true; continue }
          // tiap kotak melambat saat mendekati tempatnya dan memudar masuk, lalu mengecil halus ke ukuran asli
          if (p < 0.5) { const u = 1 - (1 - p / 0.5) ** 3; tx = g.x * (1 - u); ty = g.y * (1 - u); skala = 1.25 * u; alfa = Math.min(1, p / 0.3) }
          else if (p < 0.85) skala = 1.25 - 0.25 * ((1 - Math.cos(Math.PI * ((p - 0.5) / 0.35))) / 2)
        } else if (mode === 'diterima') {
          const p = (t - g.dOk) / 1.8
          if (p >= 1) continue
          hidup = true
          const q = Math.max(p, 0)
          if (q < 0.15) warna = campur(biru, putih, q / 0.15)
          else if (q < 0.3) warna = campur(putih, hijau, (q - 0.15) / 0.15)
          else warna = campur(hijau, hijau, 0)
          if (q < 0.3) skala = 1 + 0.25 * (q / 0.3)
          else if (q < 0.45) skala = 1.25 - 0.25 * ((q - 0.3) / 0.15)
          else { const u = (q - 0.45) / 0.55; alfa = 1 - u; tx = g.geser * u; ty = g.naik * u }
        } else {
          const p = (t - g.dGagal) / 2.4
          if (p >= 1) continue
          hidup = true
          const q = Math.max(p, 0)
          if (q < 0.12) { warna = campur(biru, merah, q / 0.12); tx = -0.25 * (q / 0.12); ty = 0.12 * (q / 0.12) }
          else if (q < 0.36) {
            warna = campur(merah, merah, 0)
            const geser = [[0.12, -0.25, 0.12], [0.18, 0.25, -0.12], [0.24, -0.25, 0], [0.3, 0.25, 0.12], [0.36, 0, 0]]
            const i = geser.findIndex((k) => q < k[0])
            const dari = geser[i - 1] || geser[0]
            const ke = geser[i]
            const u = (q - dari[0]) / (ke[0] - dari[0])
            tx = dari[1] + (ke[1] - dari[1]) * u
            ty = dari[2] + (ke[2] - dari[2]) * u
          } else {
            warna = campur(merah, merah, 0)
            const u = (q - 0.36) / 0.64
            alfa = 1 - u
            tx = g.sisi * u
            ty = g.jatuh * u
            rot = g.putar * u
          }
        }
        const cx = ox + (g.c + 0.5 + tx) * sk
        const cy = oy + (g.r + 0.5 + ty) * sk
        const ukuran = 1.04 * sk * skala
        ctx.globalAlpha = alfa
        ctx.fillStyle = warna
        if (rot) {
          ctx.save()
          ctx.translate(cx, cy)
          ctx.rotate(rot)
          ctx.fillRect(-ukuran / 2, -ukuran / 2, ukuran, ukuran)
          ctx.restore()
        } else {
          ctx.fillRect(cx - ukuran / 2, cy - ukuran / 2, ukuran, ukuran)
        }
        if (yPita !== null) {
          const v = (g.r + 0.5 - yPita) / 10
          if (v > 0 && v < 1) {
            ctx.globalAlpha = 1 - Math.abs(2 * v - 1)
            ctx.fillStyle = '#FFFFFF'
            ctx.fillRect(cx - ukuran / 2, cy - ukuran / 2, ukuran, ukuran)
          }
        }
      }
      ctx.globalAlpha = 1
      if (mode === 'masuk' && !kurangGerak) id = requestAnimationFrame(gambar)
      else if (hidup) id = requestAnimationFrame(gambar)
    }
    id = requestAnimationFrame(gambar)
    return () => cancelAnimationFrame(id)
  }, [sk, lebar, tinggi, mode, modeMerah, langsungJadi])
  return <canvas ref={refKanvas} style={{ ...s.logoLatar, width: lebar, height: tinggi }} aria-hidden="true" />
}

// Kartu "menunggu driver": Spiderman piksel (dari desain Figma) turun dari atas, menggantung
// sambil kepalanya menengok pelan dan gelembung titik-titik di sampingnya, di atas latar panel setengah
// transparan berlogo laba-laba.
// Saat pesanan diterima (prop `diterima`), gelembung jadi centang, tulisan berganti, lalu
// Spiderman tertarik ke atas keluar kartu. Saat dibatalkan (prop `dibatalkan`), gelembung
// jadi wajah sedih, kepala Spiderman tertunduk, warnanya memudar abu-abu lalu turun dan menghilang.

// Sprite 19 x 29, terbalik (kaki di atas, kepala di bawah). R merah, K hitam, N biru tua, W putih (mata).
const SPRITE = [
  '.......KKKKK.......',
  '......KRRRRRK......',
  '......KRRRRRK......',
  '.....KRRRRRRRK.....',
  '.....KRRRRRRRK.....',
  '....KRRRRRRRRRK....',
  '...KNRRRRRRRRRNK...',
  '..KNNNRRKKKRRNNNK..',
  '..KNNNNKKKKKNNNNK..',
  '..KNNNKKNKNKKNNNK..',
  '...KNKRRKKKRRKNK...',
  '....KRRRRKRRRRK....',
  '...KRRRRRKRRRRRK...',
  '..KRRRRRKRKRRRRRK..',
  '.KRRRNNKRKRKNNRRRK.',
  'KRRRNNKRRKRRKNNRRRK',
  'KRRNNKNRRRRRNKNNRRK',
  '.KRRNNRRKKKKKNNRRK.',
  '..KRRRRKRRRRRKRRK..',
  '...KKKKRRRRRRRKK...',
  '.....KRRRKKKRKKK...',
  '....KRRRKWWWKWWK...',
  '....KRRKWWWKRKWK...',
  '....KRRKWWKRRRKK...',
  '....KRRKKKRRRRRK...',
  '....KRRRRRRRRRRK...',
  '.....KRRRRRRRRK....',
  '......KRRRRRRK.....',
  '.......KKKKKK......',
]
const JANGKAR = [
  '#######',
  '.#####.',
  '..###..',
]
const KOTAK_MATA = [
  { r0: 20, r1: 24, c0: 7, c1: 12 },
  { r0: 20, r1: 22, c0: 13, c1: 14 },
]
const WARNA = { R: '#E20101', K: '#0A0A0A', N: '#0B2E5C', W: '#FFFFFF' }
// Panah hijau piksel (7 x 6 kotak) untuk pesta naik level, naik terus dari sekeliling badan Spiderman
const PANAH = ['...#...', '..###..', '.#####.', '#######', '..###..', '..###..']
// posisi tiap panah: [geser dari tengah kartu (px), jarak dari atas Spiderman (px)]
const PANAH_PESTA = [[-87, 152], [59, 162], [-67, 82], [47, 68], [-97, 212], [79, 218], [-29, 226], [17, 220]]
const PAD = 12 // ruang kiri untuk gelembung
const LEBAR = 19
const TINGGI = SPRITE.length
const BARIS_KEPALA = 19
const SKALA = 6

function Kotak({ x, y, w = 1, h = 1, warna, className }) {
  return <rect x={x} y={y} width={w} height={h} fill={warna} className={className} />
}

function bagian(r0, r1) {
  const hasil = []
  for (let r = r0; r < r1; r++) {
    for (let c = 0; c < LEBAR; c++) {
      const ch = SPRITE[r][c]
      if (ch === '.') continue
      // Kotak di dalam area mata digambar merah sebagai dasar wajah; mata aslinya (putih + garis hitam) digambar
      // terpisah di atasnya supaya bisa mengecil dan menyisakan wajah merah polos.
      if (dalamMata(r, c)) hasil.push(<Kotak key={`${r}-${c}`} x={c + PAD} y={r} warna={WARNA.R} />)
      else if (ch !== 'W') hasil.push(<Kotak key={`${r}-${c}`} x={c + PAD} y={r} warna={WARNA[ch]} />)
    }
  }
  return hasil
}

function dalamMata(r, c) {
  return KOTAK_MATA.some((k) => r >= k.r0 && r <= k.r1 && c >= k.c0 && c <= k.c1)
}

// Satu mata = putih matanya beserta garis hitam di sekelilingnya. Saat berkedip seluruh mata ini mengecil
// tingginya saja (panjang tetap) jadi celah tipis, lalu kembali. Garis pembungkus kepala tidak ikut bergerak.
function mataSprite(k) {
  const hasil = []
  for (let r = k.r0; r <= k.r1; r++) {
    for (let c = k.c0; c <= k.c1; c++) {
      const ch = SPRITE[r][c]
      if (ch === 'W') hasil.push(<Kotak key={`m${r}-${c}`} x={c + PAD} y={r} warna="#FFFFFF" />)
      else if (ch === 'K') hasil.push(<Kotak key={`m${r}-${c}`} x={c + PAD} y={r} warna={WARNA.K} />)
    }
  }
  return hasil
}

// Kalimat dipotong per kata menjadi baris-baris pendek supaya muat di gelembung.
function bungkusKata(teks, maks) {
  const baris = []
  let sekarang = ''
  for (const kata of teks.split(' ')) {
    if (sekarang && (sekarang + ' ' + kata).length > maks) { baris.push(sekarang); sekarang = kata } else sekarang = sekarang ? sekarang + ' ' + kata : kata
  }
  if (sekarang) baris.push(sekarang)
  return baris
}

// Gelembung piksel yang sama dengan gelembung titik-titik di kiri kepala, hanya diperlebar ke kiri dan ke atas
// untuk memuat kalimat. Sudut kanan-bawahnya tetap di tempat gelembung aslinya (ekor di kepala Spiderman).
function GelembungKalimat({ teks, kunci }) {
  const baris = bungkusKata(teks, 13)
  const tinggi = 2 + baris.length * 2.1
  const atas = 5 - tinggi
  // lebar mengikuti baris terpanjang (maks 17 kotak, supaya tidak keluar layar di kiri); sisi kanan tetap di tempatnya
  const lebar = Math.min(17, Math.max(8, Math.max(...baris.map((b) => b.length)) * 1.05 + 2.4))
  const kiri = 9 - lebar
  return (
    <g key={kunci}>
      <rect x={kiri} y={atas} width={lebar} height={tinggi} fill="#FFFFFF" />
      <rect x={kiri - 1} y={atas + 1} width={1} height={tinggi - 2} fill="#FFFFFF" />
      <rect x={9} y={atas + 1} width={1} height={tinggi - 2} fill="#FFFFFF" />
      <text fontSize="1.75" fontWeight="700" fill="#0A0A0A" style={{ fontFamily: 'var(--font-data)' }}>
        {baris.map((b, n) => <tspan key={n} x={kiri + 1.2} y={atas + 2.3 + n * 2.1}>{b}</tspan>)}
      </text>
    </g>
  )
}

function formatLama(ms) {
  const d = Math.max(0, Math.floor(ms / 1000))
  return `${String(Math.floor(d / 60)).padStart(2, '0')}:${String(d % 60).padStart(2, '0')}`
}

// Reaksi saat Spiderman disentuh; yang dimainkan dipilih acak (satu putaran acak memuat semuanya sekali).
// Garis bergelombang "spider sense" yang memancar di sekeliling kepala (pusat kepala di x = PAD + 9.5, y = 24.5).
// Digambar dua kali dengan sedikit selisih warna (merah muda dan biru) supaya tampak bergeser seperti di komiknya.
const SENSE = (() => {
  const hasil = []
  for (let n = 0; n < 9; n++) {
    const sudut = (n * 40 + 10) * (Math.PI / 180)
    const dx = Math.cos(sudut)
    const dy = Math.sin(sudut)
    if (dy < -0.5) continue // yang mengarah ke badan dilewati, tertutup merah
    const titik = []
    for (let k = 0; k <= 4; k++) {
      const jarak = 7.5 + k
      const geser = (k % 2 ? 1 : -1) * 0.85 * (k === 0 || k === 4 ? 0.4 : 1)
      titik.push(`${(PAD + 9.5 + dx * jarak - dy * geser).toFixed(2)} ${(24.5 + dy * jarak + dx * geser).toFixed(2)}`)
    }
    hasil.push({ d: `M${titik.join(' L')}`, grup: n % 2 })
  }
  return hasil
})()

// Kontur spider sense: garis tepi berwarna (merah muda di dalam, biru di luar, berkedip bergantian) yang mengelilingi
// seluruh siluet karakter, badan dan kepala. Dibuat dari baris-baris kotak sprite, digambar di bawah sprite.
function jalurKontur(r0, r1) {
  let d = ''
  for (let r = r0; r < r1; r++) {
    let c = 0
    while (c < LEBAR) {
      if (SPRITE[r][c] === '.') { c++; continue }
      let akhir = c
      while (akhir < LEBAR && SPRITE[r][akhir] !== '.') akhir++
      d += `M${c + PAD} ${r}h${akhir - c}v1h${c - akhir}z`
      c = akhir
    }
  }
  return d
}
const KONTUR_SILUET = jalurKontur(0, TINGGI)


// Gelembung bertulisan saat disentuh: teks, ukuran huruf, dan tinggi garis dasar di dalam gelembung.
const TEKS_GEL = {
  haci: { teks: 'HACI!', ukuran: 2.3, y: 3.6 },
  zzz: { teks: 'Zzz', ukuran: 2.8, y: 3.7 },
  ok: { teks: 'OK!', ukuran: 2.7, y: 3.7 },
  e404: { teks: '404', ukuran: 2.7, y: 3.7 },
  nada: { teks: '♪♪', ukuran: 2.8, y: 3.7 },
  tanya: { teks: '?', ukuran: 3.6, y: 3.9 },
}

const REAKSI = [
  { nama: 'kaget', gelembung: 'seru', durasi: 700, easing: 'ease-out', kf: [{ transform: 'translateY(0)' }, { transform: 'translateY(-20px)', offset: 0.2 }, { transform: 'translateY(8px)', offset: 0.5 }, { transform: 'translateY(-4px)', offset: 0.75 }, { transform: 'translateY(0)' }] },
  { nama: 'senang', gelembung: 'hati', durasi: 750, easing: 'ease-out', kf: [{ transform: 'translateY(0)' }, { transform: 'translateY(-14px)', offset: 0.3 }, { transform: 'translateY(0)', offset: 0.55 }, { transform: 'translateY(-10px)', offset: 0.77 }, { transform: 'translateY(0)' }] },
  { nama: 'bersin', gelembung: 'haci', durasi: 1500, easing: 'ease-in-out', kf: [{ transform: 'rotate(0) translateY(0)' }, { transform: 'rotate(-2deg) translateY(10px)', offset: 0.3 }, { transform: 'rotate(3.5deg) translateY(-12px)', offset: 0.45 }, { transform: 'rotate(-1deg) translateY(4px)', offset: 0.65 }, { transform: 'rotate(0.4deg) translateY(0)', offset: 0.85 }, { transform: 'rotate(0) translateY(0)' }] },
  { nama: 'ngantuk', gelembung: 'zzz', durasi: 2400, easing: 'ease-in-out', kf: [{ transform: 'translateY(0) rotate(0)' }, { transform: 'translateY(22px) rotate(1deg)', offset: 0.35 }, { transform: 'translateY(22px) rotate(1deg)', offset: 0.55 }, { transform: 'translateY(-6px) rotate(0)', offset: 0.7 }, { transform: 'translateY(3px)', offset: 0.85 }, { transform: 'translateY(0) rotate(0)' }] },
  { nama: 'angguk', gelembung: 'ok', durasi: 1500, easing: 'ease-in-out', asal: 'badan', kf: [{ transform: 'translateY(0) scaleY(1)' }, { transform: 'translateY(12px) scaleY(0.93)', offset: 0.14 }, { transform: 'translateY(0) scaleY(1)', offset: 0.27 }, { transform: 'translateY(12px) scaleY(0.93)', offset: 0.41 }, { transform: 'translateY(0) scaleY(1)', offset: 0.54 }, { transform: 'translateY(12px) scaleY(0.93)', offset: 0.68 }, { transform: 'translateY(-3px) scaleY(1)', offset: 0.84 }, { transform: 'translateY(0) scaleY(1)' }] },
  { nama: 'glitch', gelembung: 'e404', durasi: 900, easing: 'linear', kf: [{ transform: 'none', filter: 'none', easing: 'steps(1, end)' }, { transform: 'translateX(-7px)', filter: 'hue-rotate(120deg) saturate(2)', offset: 0.06, easing: 'steps(1, end)' }, { transform: 'translateX(6px)', filter: 'invert(1)', offset: 0.17, easing: 'steps(1, end)' }, { transform: 'translateX(-3px)', filter: 'hue-rotate(240deg)', offset: 0.28, easing: 'steps(1, end)' }, { transform: 'translateX(8px) scaleX(1.06)', filter: 'none', offset: 0.39, easing: 'steps(1, end)' }, { transform: 'translateX(-5px)', filter: 'hue-rotate(60deg) saturate(3)', offset: 0.5, easing: 'steps(1, end)' }, { transform: 'translateX(3px)', filter: 'invert(1)', offset: 0.67, easing: 'steps(1, end)' }, { transform: 'translateX(-2px)', filter: 'none', offset: 0.83, easing: 'steps(1, end)' }, { transform: 'none', filter: 'none' }] },
  { nama: 'joget', gelembung: 'nada', durasi: 1900, easing: 'ease-in-out', kf: [{ transform: 'rotate(0) translateY(0)' }, { transform: 'rotate(1.8deg) translateY(-8px)', offset: 0.12 }, { transform: 'rotate(-1.8deg) translateY(0)', offset: 0.24 }, { transform: 'rotate(1.8deg) translateY(-8px)', offset: 0.37 }, { transform: 'rotate(-1.8deg) translateY(0)', offset: 0.49 }, { transform: 'rotate(1.8deg) translateY(-8px)', offset: 0.61 }, { transform: 'rotate(-1.8deg) translateY(0)', offset: 0.73 }, { transform: 'rotate(1deg) translateY(-4px)', offset: 0.85 }, { transform: 'rotate(0) translateY(0)' }] },
  { nama: 'bungee', gelembung: null, durasi: 2200, easing: 'linear', asal: 'badan', kf: [{ transform: 'translateY(0) scaleY(1)', easing: 'ease-in' }, { transform: 'translateY(58px) scaleY(1.12)', offset: 0.15, easing: 'ease-out' }, { transform: 'translateY(-16px) scaleY(0.94)', offset: 0.3, easing: 'ease-in-out' }, { transform: 'translateY(20px) scaleY(1.04)', offset: 0.45, easing: 'ease-in-out' }, { transform: 'translateY(-6px) scaleY(1)', offset: 0.6, easing: 'ease-in-out' }, { transform: 'translateY(7px)', offset: 0.74, easing: 'ease-in-out' }, { transform: 'translateY(-2px)', offset: 0.87, easing: 'ease-in-out' }, { transform: 'translateY(0) scaleY(1)' }] },
  { nama: 'intip', gelembung: 'tanya', durasi: 2600, easing: 'linear', kf: [{ transform: 'translateY(0)', easing: 'cubic-bezier(0.5, 0, 0.9, 0.4)' }, { transform: 'translateY(-130px)', offset: 0.11 }, { transform: 'translateY(-130px)', offset: 0.38, easing: 'ease-out' }, { transform: 'translateY(-70px) rotate(-1deg)', offset: 0.51 }, { transform: 'translateY(-70px) rotate(-1deg)', offset: 0.66, easing: 'ease-in-out' }, { transform: 'translateY(8px) rotate(0.4deg)', offset: 0.82 }, { transform: 'translateY(-3px)', offset: 0.91 }, { transform: 'translateY(0) rotate(0)' }] },
  { nama: 'sense', gelembung: 'sense', durasi: 1300, easing: 'linear', kf: [{ transform: 'rotate(0)', filter: 'none' }, { transform: 'rotate(-0.9deg)', filter: 'drop-shadow(2px 0 0 #4B5BFF) drop-shadow(-2px 0 0 #E8245C)', offset: 0.08 }, { transform: 'rotate(0.9deg)', filter: 'drop-shadow(-2px 0 0 #4B5BFF) drop-shadow(2px 0 0 #E8245C)', offset: 0.16 }, { transform: 'rotate(-0.9deg)', filter: 'drop-shadow(2px 0 0 #4B5BFF) drop-shadow(-2px 0 0 #E8245C)', offset: 0.24 }, { transform: 'rotate(0.9deg)', filter: 'drop-shadow(-2px 0 0 #4B5BFF) drop-shadow(2px 0 0 #E8245C)', offset: 0.32 }, { transform: 'rotate(-0.6deg)', filter: 'drop-shadow(2px 0 0 #4B5BFF) drop-shadow(-2px 0 0 #E8245C)', offset: 0.42 }, { transform: 'rotate(0.6deg)', filter: 'drop-shadow(-2px 0 0 #4B5BFF) drop-shadow(2px 0 0 #E8245C)', offset: 0.52 }, { transform: 'rotate(-0.3deg)', filter: 'drop-shadow(1px 0 0 #4B5BFF) drop-shadow(-1px 0 0 #E8245C)', offset: 0.66 }, { transform: 'rotate(0)', filter: 'none' }] },
  { nama: 'kenyal', gelembung: null, durasi: 900, easing: 'ease-out', kf: [{ transform: 'scaleY(1)' }, { transform: 'scaleY(1.18)', offset: 0.2 }, { transform: 'scaleY(0.86)', offset: 0.45 }, { transform: 'scaleY(1.08)', offset: 0.7 }, { transform: 'scaleY(0.97)', offset: 0.88 }, { transform: 'scaleY(1)' }] },
  { nama: 'getar', gelembung: 'titik', durasi: 550, easing: 'linear', kf: [{ transform: 'rotate(0)' }, { transform: 'rotate(-1.6deg)', offset: 0.12 }, { transform: 'rotate(1.6deg)', offset: 0.3 }, { transform: 'rotate(-1.6deg)', offset: 0.48 }, { transform: 'rotate(1.3deg)', offset: 0.66 }, { transform: 'rotate(-0.6deg)', offset: 0.85 }, { transform: 'rotate(0)' }] },
]

// Layar blokir login: hanya enam reaksi ini yang dipakai. Urutannya sama dengan urutan kalimat blokPesan.
const REAKSI_BLOK = ['kaget', 'getar', 'angguk', 'glitch', 'intip', 'kenyal']

const SUDAH_WHOOSH = new Set()

// Kombo naik level di kartu atas: petir hijau menyambar dari benang ke badan, lalu cincin kejut, konfeti piksel, dan tulisan
// LEVEL UP! berurutan sekitar dua detik. Semua elemen dibuat sementara langsung di kartu (cx, cy = pusat badan, atas = tinggi
// tulisan dari tepi atas kartu) dan dibersihkan lagi. Mengembalikan fungsi pembersih.
function efekNaikLevel(kartu, cx, cy, atas, tubuh, gambar) {
  const dibuat = []
  const timer = []
  const buat = (css) => {
    const e = document.createElement('div')
    // angka tanpa satuan diberi px (di DOM langsung, tidak seperti React yang menambahkannya sendiri)
    const gaya = { position: 'absolute', pointerEvents: 'none', zIndex: 5, ...css }
    Object.keys(gaya).forEach((k) => { e.style[k] = typeof gaya[k] === 'number' && k !== 'zIndex' && k !== 'opacity' ? `${gaya[k]}px` : gaya[k] })
    kartu.appendChild(e)
    dibuat.push(e)
    return e
  }
  const nanti = (fn, ms) => timer.push(setTimeout(fn, ms))
  const palet = ['#6CF29A', '#5ED0FF', '#FFD84A', '#FF5A7A', '#FFFFFF', '#FF9A3C']

  const petir = () => {
    for (let k = 0; k < 4; k++) {
      let d = `M${cx} 0`
      let y = 0
      while (y < cy - 20) {
        y += 22 + Math.random() * 10
        d += ` L${(cx + (Math.random() - 0.5) * 60).toFixed(0)} ${y.toFixed(0)}`
      }
      const e = buat({ left: 0, top: 0, opacity: 0 })
      e.innerHTML = `<svg width="${cx * 2}" height="${cy + 40}" style="overflow:visible"><path d="${d}" stroke="#6CF29A" stroke-width="7" fill="none" opacity=".5"/><path d="${d}" stroke="#fff" stroke-width="3" fill="none"/></svg>`
      e.animate([{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 0, offset: 0.5 }, { opacity: 0 }], { duration: 160, delay: k * 130, fill: 'both' })
    }
    tubuh?.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(3.2)', offset: 0.15 }, { filter: 'brightness(1)', offset: 0.3 }, { filter: 'brightness(3.2)', offset: 0.45 }, { filter: 'brightness(1)', offset: 0.6 }, { filter: 'brightness(2.2)', offset: 0.75 }, { filter: 'brightness(1)' }], { duration: 650 })
  }
  const cincin = () => {
    for (let i = 0; i < 2; i++) {
      const e = buat({ left: cx - 30, top: cy - 30, width: 60, height: 60, boxSizing: 'border-box', border: '4px solid #6CF29A', boxShadow: '0 0 14px #6CF29A, inset 0 0 14px #6CF29A', opacity: 0 })
      e.animate([{ transform: 'scale(.3)', opacity: 0.95 }, { transform: 'scale(4.5)', opacity: 0 }], { duration: 900, delay: i * 160, easing: 'ease-out', fill: 'both' })
    }
    if (gambar) {
      gambar.style.transformOrigin = `${(PAD + 9.5) * SKALA}px 50%`
      gambar.animate([{ scale: 1 }, { scale: 1.3, offset: 0.2 }, { scale: 0.92, offset: 0.45 }, { scale: 1.08, offset: 0.7 }, { scale: 1 }], { duration: 800, easing: 'ease-out' })
    }
  }
  const konfeti = () => {
    for (let i = 0; i < 50; i++) {
      const ukuran = 5 + Math.floor(Math.random() * 5)
      const e = buat({ left: cx, top: cy, width: ukuran, height: ukuran, background: palet[i % palet.length] })
      const sudut = Math.random() * Math.PI * 2
      const laju = 70 + Math.random() * 130
      const dx = Math.cos(sudut) * laju
      const dy = Math.sin(sudut) * laju - 60
      e.animate([
        { transform: 'translate(0,0) rotate(0)', opacity: 1 },
        { transform: `translate(${dx}px,${dy}px) rotate(${Math.random() * 360}deg)`, opacity: 1, offset: 0.45 },
        { transform: `translate(${dx * 1.2}px,${dy + 190}px) rotate(${Math.random() * 720}deg)`, opacity: 0 },
      ], { duration: 1500 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'both' })
    }
  }
  const tulisan = () => {
    const e = buat({ left: 0, right: 0, top: atas, textAlign: 'center', fontFamily: 'var(--font-judul)', fontSize: 46, letterSpacing: 2, color: '#fff', textShadow: '0 0 14px #6CF29A, 0 0 28px #6CF29A, 3px 3px 0 #0b5a3a', opacity: 0 })
    e.textContent = 'LEVEL UP!'
    e.animate([
      { transform: 'scale(.2) rotate(-6deg)', opacity: 0 },
      { transform: 'scale(1.3) rotate(2deg)', opacity: 1, offset: 0.3 },
      { transform: 'scale(1) rotate(0)', opacity: 1, offset: 0.45 },
      { transform: 'scale(1) rotate(0)', opacity: 1, offset: 0.85 },
      { transform: 'scale(1.1) translateY(-20px)', opacity: 0 },
    ], { duration: 1900, fill: 'both' })
  }
  petir()
  nanti(cincin, 520)
  nanti(konfeti, 620)
  nanti(tulisan, 760)
  nanti(() => dibuat.forEach((e) => e.remove()), 3200)
  return () => { timer.forEach(clearTimeout); dibuat.forEach((e) => e.remove()) }
}

export default function SpideyMenunggu({ dibuatPada, diterima = false, dibatalkan = false, menyusut = false, isDemo = false, teks = null, gayaTolak = false, info = null, tanpaWhoosh = false, kompak = false, selesai = false, keluar = false, pesta = false, sampai = null, pesanSentuh = null, bawahTeks = null, modeMerah = false, tanpaWaktu = false, logoLangsungJadi = false }) {
  const { t } = useLanguage()
  const [sekarang, setSekarang] = useState(() => Date.now())

  // Whoosh jaring dibunyikan tepat saat badan Spiderman mulai terlihat masuk ke kartu. Posisinya dipantau tiap
  // frame (bukan timer), karena animasi jatuhnya bisa tertunda di HP dengan peta berat. Hanya satu bunyi, dan
  // hanya untuk pesanan yang baru dikirim (tidak diulang kalau app dibuka ulang saat masih menunggu).
  const refKartu = useRef(null)
  const refSpidey = useRef(null)
  const refReaksi = useRef(null)
  const reaksiTerakhir = useRef(-1)
  const antrianReaksi = useRef([])
  const timerGelembung = useRef(null)
  const [gelembungSentuh, setGelembungSentuh] = useState(null)
  // pesanSentuh: kalimat-kalimat yang muncul bergiliran di gelembung besar tiap kali Spiderman dipencet
  const [pesanAktif, setPesanAktif] = useState(null)
  const urutPesan = useRef(0)
  const timerPesan = useRef(null)
  useEffect(() => () => { clearTimeout(timerGelembung.current); clearTimeout(timerPesan.current) }, [])

  // Pesta naik level: dengung yang membesar dan mengecil mengikuti pendar hijau (siklus 1,6 dtk). Waktunya dikunci ke fase
  // animasi pendar yang sedang berjalan, dan berhenti saat konsol diketuk.
  useEffect(() => {
    if (!pesta || keluar || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined
    const pendar = refKartu.current?.querySelector('.sp-hijau')?.getAnimations().find((a) => a.animationName === 'sp-hijau')
    const fase = pendar ? Number(pendar.currentTime) % 1600 : 0
    const hentikan = mulaiDengungHijau(((1600 - fase) % 1600) / 1000)
    return hentikan
  }, [pesta, keluar])

  function sentuh() {
    const el = refReaksi.current
    if (!el || diterima || dibatalkan || keluar) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const daftarReaksi = pesanSentuh?.length ? REAKSI_BLOK.map((nama) => REAKSI.findIndex((x) => x.nama === nama)) : REAKSI.map((_, n) => n)
    // Urutan diacak per putaran: semua reaksi keluar sekali dulu sebelum ada yang diulang, jadi tidak ada yang terlewat.
    if (antrianReaksi.current.length === 0) {
      const urutan = daftarReaksi.slice()
      for (let n = urutan.length - 1; n > 0; n--) {
        const k = Math.floor(Math.random() * (n + 1))
        ;[urutan[n], urutan[k]] = [urutan[k], urutan[n]]
      }
      // reaksi terakhir putaran lalu jangan langsung muncul lagi di awal putaran baru
      if (urutan[urutan.length - 1] === reaksiTerakhir.current) [urutan[0], urutan[urutan.length - 1]] = [urutan[urutan.length - 1], urutan[0]]
      antrianReaksi.current = urutan
    }
    const i = antrianReaksi.current.pop()
    reaksiTerakhir.current = i
    const r = REAKSI[i]
    el.getAnimations().forEach((a) => a.cancel())
    el.style.transformOrigin = r.asal === 'badan' || r.nama === 'kenyal' ? `${(PAD + 9.5) * SKALA}px 26px` : `${(PAD + 9.5) * SKALA}px ${-topSpidey}px`
    el.animate(r.kf, { duration: r.durasi, easing: r.easing })
    playSpideySentuh(r.nama)
    getar(POLA_GETAR[r.nama] || 20)
    clearTimeout(timerGelembung.current)
    if (pesanSentuh?.length) {
      // layar blokir: gelembung kalimat pendek yang cocok dengan reaksinya
      urutPesan.current += 1
      setPesanAktif({ teks: pesanSentuh[daftarReaksi.indexOf(i)] || '', kunci: urutPesan.current })
      clearTimeout(timerPesan.current)
      timerPesan.current = setTimeout(() => setPesanAktif(null), r.durasi + 1500)
      return
    }
    setGelembungSentuh(r.gelembung)
    if (r.gelembung) timerGelembung.current = setTimeout(() => setGelembungSentuh(null), r.durasi + 500)
  }

  // Kartu memenuhi layar dari atas sampai tepat di atas dock. Tinggi dan lebarnya diukur dari peta di
  // belakangnya (kartu menempel di dasar overlay, jadi tingginya = jarak dari atas peta ke dasar overlay).
  const [ukuran, setUkuran] = useState({ tinggi: 560, lebar: 375, bawah: 86 })
  useLayoutEffect(() => {
    const overlay = refKartu.current?.offsetParent
    const peta = overlay?.offsetParent
    if (!overlay || !peta) return undefined
    const ukur = () => {
      // tinggi = seluruh tinggi peta; bawah = jarak dasar overlay ke dasar peta (area di balik dock)
      const tinggi = Math.round(peta.clientHeight)
      const lebar = Math.round(peta.clientWidth)
      const bawah = Math.max(0, tinggi - Math.round(overlay.offsetTop + overlay.offsetHeight))
      setUkuran((u) => (u.tinggi === tinggi && u.lebar === lebar && u.bawah === bawah ? u : { tinggi, lebar, bawah }))
    }
    ukur()
    const pengamat = new ResizeObserver(ukur)
    pengamat.observe(peta)
    return () => pengamat.disconnect()
  }, [])
  const { tinggi: tinggiPenuh, lebar: lebarPenuh, bawah: bawahDock } = ukuran
  // Satu kotak logo selebar mungkin (maks 90% lebar, 62% tinggi), Spiderman menggantung di seperlima atas.
  const sk = Math.max(8, Math.min(Math.floor((lebarPenuh * 0.9) / KOLOM), Math.floor((tinggiPenuh * (kompak ? 0.64 : 0.62)) / BARIS_LABA)))
  // kompak (akun ojek): judul dan info di kartu dihilangkan karena sudah ada di konsol bawah, jadi logo dan Spiderman turun mengisi ruangnya
  const topSpidey = Math.round(tinggiPenuh * (kompak ? 0.23 : 0.2))
  const awalJatuh = -(topSpidey + 22 + TINGGI * SKALA + 40)

  // Kombo naik level (petir, cincin, konfeti, tulisan) sekali saat pesta dimulai
  useEffect(() => {
    if (!pesta || keluar || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined
    const kartu = refKartu.current
    if (!kartu) return undefined
    playLevelKilat()
    return efekNaikLevel(kartu, kartu.clientWidth / 2, topSpidey + 22 + 14 * SKALA + 10, Math.max(8, topSpidey - 44), refReaksi.current, kartu.querySelector('svg.sp-napas'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pesta, keluar])
  useEffect(() => {
    // Jaring hanya berbunyi sekali untuk tiap pesanan, dan tidak untuk kartu yang baru terpasang karena pindah tab
    // atau saat pesanan sedang dibatalkan (sebelumnya bunyi jaring ikut muncul saat batal lalu pindah ke Home).
    if (!dibuatPada || Date.now() - dibuatPada > 8000 || tanpaWhoosh || dibatalkan || diterima) return undefined
    if (SUDAH_WHOOSH.has(dibuatPada)) return undefined
    const mulai = performance.now()
    let frame = 0
    const pantau = () => {
      const gambar = refSpidey.current?.querySelector('svg')
      const kartu = refKartu.current
      if (gambar && kartu && gambar.getBoundingClientRect().bottom > kartu.getBoundingClientRect().top + 8) {
        SUDAH_WHOOSH.add(dibuatPada)
        playWhooshMasuk()
        return
      }
      if (performance.now() - mulai < 6000) frame = requestAnimationFrame(pantau)
    }
    frame = requestAnimationFrame(pantau)
    return () => cancelAnimationFrame(frame)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const id = setInterval(() => setSekarang(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    if (diterima) playSpideySentuh('sense')
  }, [diterima])

  const menyalaSense = gelembungSentuh === 'sense' || diterima
  const tampilInfo = !!info && !diterima && !dibatalkan
  // sampai: hitung mundur ke waktu itu (layar blokir login); tanpa itu, lama menunggu dihitung naik
  const lama = sampai ? formatLama(sampai - sekarang + 999) : dibuatPada ? formatLama(sekarang - dibuatPada) : '00:00'
  // Latar kartu setengah transparan, jadi peta kelihatan di baliknya; bayangan teks menjaga tulisan tetap terbaca.
  const bayang = { textShadow: '0 1px 3px rgba(0, 0, 0, 0.9), 0 0 2px rgba(0, 0, 0, 0.9)' }

  return (
    <div
      ref={refKartu}
      className={`sp-kartu${diterima ? ' sp-diterima' : ''}${dibatalkan ? ' sp-batal' : ''}${dibatalkan && gayaTolak ? ' sp-tolak' : ''}${modeMerah ? ' sp-merah' : ''}${menyusut ? ' sp-susut' : ''}${keluar ? ' sp-keluar' : ''}`}
      style={{ ...s.kartu, height: menyusut ? 0 : tinggiPenuh, bottom: -bawahDock }}
      role="status"
    >
      {/* Logo laba-laba dari layar pembuka sebagai latar. Masuk: kotak meledak dari tengah. Diterima: menyala
          hijau lalu kotaknya melayang naik. Dibatalkan: memerah, bergetar, lalu kotaknya berjatuhan. */}
      <LogoLatar sk={sk} lebar={lebarPenuh} tinggi={tinggiPenuh} mode={diterima ? 'diterima' : dibatalkan ? 'batal' : 'masuk'} pusat={kompak ? 0.5 : 0.47} modeMerah={modeMerah} langsungJadi={logoLangsungJadi} />

      <div className="sp-kilau" style={{ opacity: diterima || dibatalkan ? 0 : 1 }} aria-hidden="true" />

      {/* Spiderman. Pembungkus diam; di dalamnya ada jangkar benang yang menempel di tepi atas kartu. */}
      <div style={s.pembungkus}>
        {/* pesta naik level: panah hijau naik terus dari sekeliling badan sampai konsol diketuk */}
        {pesta && !keluar && PANAH_PESTA.map(([dx, dy], i) => (
          <svg
            key={i}
            className="sp-panah-naik"
            width={21}
            height={18}
            viewBox="0 0 7 6"
            shapeRendering="crispEdges"
            aria-hidden="true"
            style={{ position: 'absolute', left: `calc(50% + ${dx}px)`, top: topSpidey + dy, animationDelay: `${-(i * 0.19)}s` }}
          >
            {PANAH.flatMap((baris, y) => [...baris].map((ch, x) => (ch === '#' ? <rect key={`${x}-${y}`} x={x} y={y} width="1.05" height="1.05" fill="#6CF29A" /> : null)))}
          </svg>
        ))}
        {/* Area sentuh seluas logo laba-laba di belakang (di bawah Spiderman, jadi badannya tetap menangkap sentuhan sendiri). */}
        {!diterima && !dibatalkan && (<div onPointerDown={sentuh} style={{ position: 'absolute', left: '50%', top: '47%', width: KOLOM * sk, height: BARIS_LABA * sk, transform: 'translate(-50%, -50%)', pointerEvents: 'auto', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', cursor: 'pointer' }} aria-hidden="true" />)}
      <div ref={refSpidey} className="sp-masuk" style={{ ...s.spidey, top: topSpidey, ...(dibatalkan && gayaTolak ? { transformOrigin: `${(PAD + 9.5) * SKALA}px ${-topSpidey}px` } : null), left: `calc(50% - ${(PAD + 9.5) * SKALA}px)`, '--awal': `${awalJatuh}px` }} aria-hidden="true">
        <div
          ref={refReaksi}
          className={pesta && !keluar ? 'sp-pesta' : undefined}
          onPointerDown={sentuh}
          style={{ position: 'relative', paddingTop: 22, transformOrigin: `${(PAD + 9.5) * SKALA}px ${-topSpidey}px`, pointerEvents: 'auto', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', cursor: 'pointer' }}
        >
        {/* Benang satu garis lurus dari jangkar sampai badan. Berada di dalam pembungkus reaksi, jadi saat berayun atau bergetar
            ia berputar bersama badan dengan poros di jangkar (tepi atas kartu), bukan patah di tengah. */}
        {/* Area sentuh tak kasatmata yang lebih luas dari gambar badan (sekitar 28px di tiap sisi), supaya mudah diketuk jari. */}
        <span style={{ position: 'absolute', left: PAD * SKALA - 28, top: 0, width: LEBAR * SKALA + 56, height: 22 + TINGGI * SKALA + 28 }} aria-hidden="true" />
        <svg className={`sp-napas${pesta && !keluar ? ' sp-hijau' : ''}`} width={(LEBAR + PAD) * SKALA} height={TINGGI * SKALA} viewBox={`0 0 ${LEBAR + PAD} ${TINGGI}`} shapeRendering="crispEdges" style={{ display: 'block', overflow: 'visible' }}>
          {menyalaSense && (
            <g className="sp-kontur" fill="none" strokeLinejoin="miter" aria-hidden="true">
              <path d={KONTUR_SILUET} stroke="#4B5BFF" strokeWidth="1.7" className="sp-sense-b" />
              <path d={KONTUR_SILUET} stroke="#E8245C" strokeWidth="0.9" className="sp-sense-a" />
            </g>
          )}
          {bagian(0, BARIS_KEPALA)}
          {/* Benang menembus badan dari kaki turun 11 baris piksel ke badan (digambar di atas sprite, ikut bernapas bersama badan). */}
          
          <g className="sp-kepala">
            {bagian(BARIS_KEPALA, TINGGI)}
            {KOTAK_MATA.map((k, i) => <g key={i} className="sp-mata-kecil">{mataSprite(k)}</g>)}
          </g>
          {/* gelembung di kiri kepala: titik-titik saat menunggu, centang saat diterima, wajah sedih saat dibatalkan */}
          <g transform="translate(1 14)" opacity={gelembungSentuh === 'sense' ? 0 : 1}>
            <rect x="0" y="0" width="9" height="5" fill="#FFFFFF" />
            <rect x="-1" y="1" width="1" height="3" fill="#FFFFFF" />
            <rect x="9" y="1" width="1" height="3" fill="#FFFFFF" />
            <rect x="10" y="6" width="1" height="1" fill="#FFFFFF" />
            {pesanAktif ? (
              <GelembungKalimat teks={pesanAktif.teks} kunci={pesanAktif.kunci} />
            ) : diterima || (selesai && !gelembungSentuh) ? (
              <path d="M2.5 2.5h1v1h1v-1h1v-1h1v1h-1v1h-1v1h-1v-1h-1z" fill="#16A34A" />
            ) : dibatalkan ? (
              <>
                {/* silang merah: misi ditolak */}
                {gayaTolak ? (
                  <>
                    <rect x="3.5" y="1" width="1" height="1" fill="#E11D2E" /><rect x="5.5" y="1" width="1" height="1" fill="#E11D2E" />
                    <rect x="4.5" y="2" width="1" height="1" fill="#E11D2E" />
                    <rect x="3.5" y="3" width="1" height="1" fill="#E11D2E" /><rect x="5.5" y="3" width="1" height="1" fill="#E11D2E" />
                  </>
                ) : (
<>
                {/* wajah sedih */}
                <rect x="2.5" y="1.5" width="1" height="1" fill="#0A0A0A" />
                <rect x="5.5" y="1.5" width="1" height="1" fill="#0A0A0A" />
                <rect x="3" y="3.5" width="3" height="0.8" fill="#0A0A0A" />
                <rect x="2.4" y="4.1" width="0.8" height="0.6" fill="#0A0A0A" />
                <rect x="5.8" y="4.1" width="0.8" height="0.6" fill="#0A0A0A" />
              </>
                )}
              </>
            ) : gelembungSentuh === 'seru' ? (
              <>
                <rect x="4" y="0.8" width="1.2" height="2.6" fill="#BC1E2F" />
                <rect x="4" y="3.8" width="1.2" height="1" fill="#BC1E2F" />
              </>
            ) : gelembungSentuh === 'hati' ? (
              <path d="M2 1h2v1h1v-1h2v2h-1v1h-1v1h-1v-1h-1v-1h-1z" fill="#E20101" transform="translate(4.5 2.5) scale(0.78) translate(-4.5 -3)" />
            ) : TEKS_GEL[gelembungSentuh] ? (
              <text x="4.5" y={TEKS_GEL[gelembungSentuh].y} fontSize={TEKS_GEL[gelembungSentuh].ukuran} fontWeight="700" textAnchor="middle" fill="#0A0A0A" style={{ fontFamily: 'var(--font-data)' }}>{TEKS_GEL[gelembungSentuh].teks}</text>
            ) : gelembungSentuh === 'titik' ? (
              <>
                <rect x="1.5" y="2" width="1" height="1" fill="#0A0A0A" />
                <rect x="4" y="2" width="1" height="1" fill="#0A0A0A" />
                <rect x="6.5" y="2" width="1" height="1" fill="#0A0A0A" />
              </>
            ) : (
              <>
                <rect className="sp-t1" x="1.5" y="2" width="1" height="1" fill="#0A0A0A" />
                <rect className="sp-t2" x="4" y="2" width="1" height="1" fill="#0A0A0A" />
                <rect className="sp-t3" x="6.5" y="2" width="1" height="1" fill="#0A0A0A" />
              </>
            )}
          </g>
          {(gelembungSentuh === 'sense' || diterima) && (
            <g className="sp-sense-g" fill="none" strokeLinecap="square" strokeLinejoin="miter">
              {SENSE.map((g, n) => (
                <g key={n} className={g.grup ? 'sp-sense-b' : 'sp-sense-a'}>
                  <path d={g.d} stroke="#4B5BFF" strokeWidth="0.6" transform="translate(0.5 0.35)" />
                  <path d={g.d} stroke="#E8245C" strokeWidth="0.6" />
                </g>
              ))}
            </g>
          )}
        </svg>
        <span className="sp-benang" style={modeMerah ? { ...s.benang, boxShadow: '0 0 4px rgba(255, 90, 90, 0.9)' } : s.benang} />
        </div>
      </div>
        {dibatalkan && !gayaTolak && (
          <div className="sp-air-w" style={{ position: 'absolute', top: topSpidey + 22 + 20 * SKALA, left: `calc(50% + ${5.4 * SKALA}px)` }} aria-hidden="true">
            <svg className="sp-air" width={3 * SKALA * 0.8} height={4 * SKALA * 0.8} viewBox="0 0 3 4" shapeRendering="crispEdges" style={{ display: 'block', overflow: 'visible' }}>
              <rect x="1" y="0" width="1" height="1" fill="#7FD4FF" /><rect x="0" y="1" width="3" height="2" fill="#7FD4FF" /><rect x="0.5" y="3" width="2" height="1" fill="#7FD4FF" /><rect x="0.5" y="1" width="1" height="1" fill="#E8F8FF" />
            </svg>
          </div>
        )}
      {/* Jangkar benang: bercak jaring piksel di tepi atas supaya ujung benang tampak menempel, bukan terpotong. */}
      <svg style={s.jangkar} width={JANGKAR[0].length * 4} height={JANGKAR.length * 4} viewBox={`0 0 ${JANGKAR[0].length} ${JANGKAR.length}`} shapeRendering="crispEdges" aria-hidden="true">
        {JANGKAR.flatMap((baris, r) => [...baris].map((ch, c) => (ch === '#' ? <rect key={`${r}-${c}`} x={c} y={r} width="1.04" height="1.04" fill="#E8E8E8" /> : null)))}
      </svg>
      </div>

      <div className="sp-teks-muncul" style={{ ...s.teks, bottom: bawahTeks ?? 14 + bawahDock }}>
        {!(kompak && !diterima && !selesai) && <div style={{ ...s.judul, ...bayang, color: diterima || selesai ? '#4ADE80' : dibatalkan || modeMerah ? 'var(--merah-teks)' : '#FFFFFF' }}>
          {selesai ? teks?.selesai : diterima ? (teks?.diterima ?? t.spideyDiterima) : dibatalkan ? (teks?.batal ?? t.spideyBatal) : (teks?.menunggu ?? t.spideyMenunggu)}
        </div>}
        <div style={{ ...s.sub, ...bayang, ...(kompak && !diterima ? { fontSize: 11, marginTop: 0 } : null) }}>
          {selesai ? null : diterima ? (
            teks?.diterimaSub ?? (isDemo ? t.spideyMenujuDemo : t.spideyMenuju)
          ) : dibatalkan ? (
            teks?.batalSub ?? t.spideyBatalSub
          ) : (
            <>
              {teks?.menungguSub ?? (isDemo ? t.spideyBelumDemo : t.spideyBelum)}{!tanpaWaktu && <> · <span style={{ color: modeMerah ? 'var(--merah-teks)' : 'var(--warn)' }}>{lama}</span></>}
            </>
          )}
        </div>
        {tampilInfo && (
          <div style={{ ...s.info, ...bayang }}>
            {info.aksi} · {info.waktu} · {info.where}
          </div>
        )}
      </div>

    </div>
  )
}

const s = {
  jangkar: { position: 'absolute', left: '50%', top: 0, transform: 'translateX(-50%)', filter: 'drop-shadow(0 0 3px rgba(255, 255, 255, 0.6))' },
  pembungkus: { position: 'absolute', inset: 0, pointerEvents: 'none' },
  kartu: { position: 'absolute', bottom: 0, left: -14, right: -14, boxSizing: 'border-box', overflow: 'hidden', background: 'rgba(1, 42, 64, 0.8)', transition: 'height 0.5s cubic-bezier(0.6, 0, 0.2, 1), bottom 0.5s cubic-bezier(0.6, 0, 0.2, 1), left 0.5s cubic-bezier(0.6, 0, 0.2, 1), right 0.5s cubic-bezier(0.6, 0, 0.2, 1)' },
  logoLatar: { position: 'absolute', left: 0, top: 0, opacity: 0.3, pointerEvents: 'none' },
  // Poros (benang dan tengah badan) di kolom PAD + 9.5 sprite, diletakkan tepat di tengah kartu.
  spidey: { position: 'absolute', left: `calc(50% - ${(PAD + 9.5) * SKALA}px)`, top: 0 },
  // Benang dibuat sangat panjang ke atas (kartu yang memotongnya di tepi atas), jadi saat Spiderman
  // memantul turun atau jatuh masuk, benangnya tidak pernah putus atau menggantung pendek.
  benang: { position: 'absolute', left: (PAD + 9.5) * SKALA - 2, top: -2000, width: 4, height: 2088, background: '#E8E8E8', boxShadow: '0 0 4px rgba(94, 208, 255, 0.9)' },
  teks: { position: 'absolute', left: 0, right: 0, bottom: 28, textAlign: 'center' },
  // gelembung kalimat saat Spiderman dipencet (layar blokir login): kotak putih bergaris hitam ala komik piksel
  pesan: { position: 'absolute', left: '50%', width: 'min(280px, calc(100% - 48px))', transform: 'translateX(-50%)', background: '#FFFFFF', color: '#0A0A0A', border: '3px solid #0A0A0A', boxShadow: '4px 4px 0 rgba(0, 0, 0, 0.5)', padding: '10px 12px', fontFamily: 'var(--font-data)', fontSize: 13, fontWeight: 700, lineHeight: 1.35, textAlign: 'center', pointerEvents: 'none' },
  pesanEkor: { position: 'absolute', left: '50%', top: -12, width: 16, height: 16, marginLeft: -8, background: '#FFFFFF', borderLeft: '3px solid #0A0A0A', borderTop: '3px solid #0A0A0A', transform: 'rotate(45deg)' },
  info: { fontFamily: 'var(--font-data)', fontSize: 11, letterSpacing: '0.08em', color: 'var(--glow-blue)', marginTop: 6, textTransform: 'uppercase', padding: '0 16px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  judul: { fontFamily: 'var(--font-judul)', fontSize: 32, letterSpacing: 1, lineHeight: 1 },
  sub: { fontFamily: 'var(--font-data)', fontSize: 12, letterSpacing: '0.08em', color: '#E8EDF9', marginTop: 8 },
}
