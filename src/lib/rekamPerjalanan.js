import { useEffect } from 'react'
import { LOKASI_OFFICE, LOKASI_UPN, RUMAH_AHYAN, RUMAH_FAJRI, STATUS_PERMINTAAN } from './constants'
import { STATUS_OJEK, STATUS_OJEK_AWAL, STATUS_DIAM } from './statusOjek'
import { titikPermintaan } from './titikPermintaan'
import { useLokasiOjek } from './useLokasiOjek'
import { usePesanOjek } from './usePesanOjek'
import { usePesanPenumpang } from './usePesanPenumpang'
import { useRiwayatChat, bacaRiwayatChat } from './useRiwayatChat'
import { saatSesiBerakhir } from './bersihkanSesi'

// Rekaman perjalanan untuk detail riwayat: jalur GPS ojek, pergantian status, dan chat. Direkam di HP ojek selama
// pesanan berstatus diterima, disimpan di localStorage supaya tahan app ditutup, lalu ikut masuk ke catatan riwayat.
const KUNCI = 'goyan:rekam-perjalanan'
const JARAK_TITIK_METER = 12
const MAKS_TITIK = 600

function muat() {
  try { return JSON.parse(localStorage.getItem(KUNCI)) || null } catch { return null }
}

let rekaman = muat()

function simpan() {
  try {
    if (rekaman) localStorage.setItem(KUNCI, JSON.stringify(rekaman))
    else localStorage.removeItem(KUNCI)
  } catch { /* penyimpanan penuh atau diblokir: rekaman hanya bertahan selama app terbuka */ }
}

saatSesiBerakhir(() => { rekaman = null; simpan() })

export function jarakMeter(a, b) {
  const rad = Math.PI / 180
  const x = Math.sin(((b[0] - a[0]) * rad) / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(((b[1] - a[1]) * rad) / 2) ** 2
  return 12742000 * Math.asin(Math.sqrt(x))
}

const indeksStatus = (id) => Math.max(0, STATUS_OJEK.findIndex((s) => s.id === id))

function pastikan(permintaan) {
  if (rekaman?.kunci !== permintaan.dibuatPada) {
    const awal = permintaan.statusOjek || STATUS_OJEK_AWAL
    const mulai = awal === STATUS_OJEK_AWAL && permintaan.statusOjekPada ? permintaan.statusOjekPada : Date.now()
    rekaman = { kunci: permintaan.dibuatPada, mulai, titik: [], status: [{ s: awal, t: mulai }] }
    simpan()
  }
}

export function useRekamPerjalanan(permintaan) {
  const lokasi = useLokasiOjek()
  const { pesan: pesanOjek } = usePesanOjek()
  const { pesan: pesanPenumpang } = usePesanPenumpang()
  useRiwayatChat(pesanOjek, pesanPenumpang)
  const jalan = permintaan?.status === STATUS_PERMINTAAN.DITERIMA

  useEffect(() => {
    if (!jalan) return
    pastikan(permintaan)
    const s = permintaan.statusOjek || STATUS_OJEK_AWAL
    if (rekaman.status[rekaman.status.length - 1].s !== s) {
      rekaman.status.push({ s, t: permintaan.statusOjekPada || Date.now() })
      simpan()
    }
  }, [jalan, permintaan?.dibuatPada, permintaan?.statusOjek])

  useEffect(() => {
    if (!jalan || lokasi?.lat == null || lokasi?.lng == null) return
    // posisi sisa dari sebelum pesanan diterima tidak ikut jadi titik awal
    pastikan(permintaan)
    if (lokasi.updatedAt && lokasi.updatedAt < rekaman.mulai - 60000) return
    const baru = [Number(lokasi.lat.toFixed(5)), Number(lokasi.lng.toFixed(5))]
    const akhir = rekaman.titik[rekaman.titik.length - 1]
    if (akhir && jarakMeter(akhir, baru) < JARAK_TITIK_METER) return
    rekaman.titik.push([...baru, indeksStatus(permintaan.statusOjek || STATUS_OJEK_AWAL)])
    // perjalanan sangat panjang: titiknya dijarangkan separuh, titik terakhir tetap dipertahankan
    if (rekaman.titik.length > MAKS_TITIK) rekaman.titik = rekaman.titik.filter((_, i, a) => i % 2 === 0 || i === a.length - 1)
    simpan()
  }, [jalan, lokasi?.lat, lokasi?.lng])
}

// Bentuk yang disimpan di Firestore. Jalur dijadikan teks karena Firestore tidak menerima array di dalam array.
export function ambilRekaman(permintaan) {
  if (!permintaan) return null
  pastikan(permintaan)
  const selesai = Date.now()
  const titik = titikPermintaan(permintaan, RUMAH_FAJRI)
  const chat = bacaRiwayatChat()
    .filter((p) => p.waktu >= permintaan.dibuatPada)
    .map((p) => ({ siapa: p.siapa, teks: p.teks.slice(0, 300), foto: Boolean(p.foto), suara: Boolean(p.suara), waktu: p.waktu }))
  const hasil = {
    mulai: rekaman.mulai,
    selesai,
    jalur: rekaman.titik.map((p) => p.join(',')).join(';'),
    status: rekaman.status,
    chat,
    jemput: { lat: titik.jemput[0], lng: titik.jemput[1] },
    antar: { lat: titik.antar[0], lng: titik.antar[1] },
  }
  return hasil
}

// Dibuang baru setelah pesanan benar-benar tertutup, supaya slide selesai yang gagal bisa diulang tanpa kehilangan rute
export function hapusRekaman() {
  rekaman = null
  simpan()
}

const TEMPAT = [
  { nama: { id: 'Office', en: 'Office' }, titik: LOKASI_OFFICE, ikon: 'office.png' },
  { nama: { id: 'Rumah Fajri', en: "Fajri's home" }, titik: RUMAH_FAJRI, ikon: 'rumah.png' },
  { nama: { id: 'Rumah Ahyan', en: "Ahyan's home" }, titik: RUMAH_AHYAN, ikon: 'rumah.png' },
  { nama: { id: 'Kampus UPN', en: 'UPN Campus' }, titik: LOKASI_UPN, ikon: 'UPN.png' },
]

export const cariTempat = (titik) => (titik ? TEMPAT.find((t) => jarakMeter(t.titik, titik) < 90) || null : null)

// Data riwayat (termasuk yang lama tanpa rekaman) menjadi bentuk siap tampil
export function bacaPerjalanan(r, lang) {
  const d = r?.rekaman
  if (!d) return null
  const jalur = (d.jalur || '').split(';').filter(Boolean).map((p) => p.split(',').map(Number))
  const jemput = d.jemput ? [d.jemput.lat, d.jemput.lng] : null
  const antar = d.antar ? [d.antar.lat, d.antar.lng] : null
  const jarak = jalur.reduce((n, p, i) => (i ? n + jarakMeter(jalur[i - 1], p) : 0), 0)
  const durasi = Math.max(1, Math.round((d.selesai - d.mulai) / 60000))
  const status = (d.status || []).map((s, i, a) => ({ id: s.s, dari: s.t, sampai: a[i + 1]?.t ?? d.selesai }))
  const id = lang === 'id'
  const lain = r.where || (id ? 'Titik' : 'Point')
  // rumah pada data contoh demo berupa titik acak, jadi tidak dikenali dari koordinatnya
  const rumah = (sisi) => (d.rumah === sisi ? { nama: { id: 'Rumah', en: 'Home' }, ikon: 'rumah.png' } : null)
  const tempatAntar = rumah('antar') || cariTempat(antar)
  const namaJemput = (rumah('jemput') || cariTempat(jemput))?.nama[lang] || (r.aksi === 'jemput' ? lain : id ? 'Titik jemput' : 'Pickup')
  const namaAntar = tempatAntar?.nama[lang] || (r.aksi === 'antar' ? lain : id ? 'Tujuan' : 'Destination')
  return { contoh: Boolean(d.contoh), utuh: Boolean(d.utuh), jalur, jemput, antar, jarak, durasi, status, chat: d.chat || [], tempatAntar, mulai: d.mulai, selesai: d.selesai, namaJemput, namaAntar }
}

export const teksJarak = (meter, lang) => `${(meter / 1000).toLocaleString(lang === 'id' ? 'id-ID' : 'en-US', { maximumFractionDigits: 1 })} km`
export const teksJam = (t) => new Date(t).toTimeString().slice(0, 5)

// Akun penumpang hanya melihat jalur sejak titik jemput. Bagian ojek menuju ke sana dipotong, supaya garisnya tidak
// menjulur melewati ikon penumpang. Kalau jalurnya tidak pernah dekat titik jemput, jalur ditampilkan utuh.
export function jalurSejakJemput(data) {
  if (!data.jemput) return data.jalur
  let mulai = 0
  let terdekat = Infinity
  data.jalur.forEach((p, i) => {
    const j = jarakMeter(p, data.jemput)
    if (j <= terdekat) { terdekat = j; mulai = i }
  })
  return terdekat > 300 || data.jalur.length - mulai < 2 ? data.jalur : data.jalur.slice(mulai)
}

// Susunan untuk peta tab Waktu: garis hanya untuk status yang berjalan, status diam menjadi titik berhenti
export function petaWaktu(data) {
  const diam = (k) => STATUS_DIAM.includes(STATUS_OJEK[k]?.id)
  // titik GPS yang terekam selagi diam (goyangan GPS) ikut warna jalan sebelumnya, atau sesudahnya kalau di awal
  const pertama = data.jalur.find((p) => !diam(p[2]))?.[2] ?? 1
  let terakhir = pertama
  const garis = []
  data.jalur.forEach((p) => {
    if (!diam(p[2])) terakhir = p[2]
    const akhir = garis[garis.length - 1]
    if (akhir?.k === terakhir) akhir.titik.push([p[0], p[1]])
    else {
      akhir?.titik.push([p[0], p[1]])
      garis.push({ k: terakhir, titik: [[p[0], p[1]]] })
    }
  })
  // satu keterangan per status, urutannya sama dengan data.status: titik berhentinya, atau ruas yang dilalui
  const sisa = [...garis]
  let posisi = data.jalur[0] ? [data.jalur[0][0], data.jalur[0][1]] : data.jemput
  const bagian = data.status.map((s) => {
    if (STATUS_DIAM.includes(s.id)) return { diam: true, titik: posisi, garis: null }
    const i = sisa.findIndex((g) => STATUS_OJEK[g.k]?.id === s.id)
    if (i < 0) return { diam: false, titik: null, garis: null }
    const [g] = sisa.splice(i, 1)
    posisi = g.titik[g.titik.length - 1]
    return { diam: false, titik: g.titik[Math.floor(g.titik.length / 2)], garis: g.titik }
  })
  return { garis, bagian }
}
