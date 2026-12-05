import { useEffect, useRef, useState } from 'react'

// Menahan isi yang akan hilang sebentar supaya sempat beranimasi keluar (kelas .gp-pergi di index.css). Selama keluar,
// yang ditampilkan adalah isi terakhirnya dan tidak bisa dipencet. Pembungkusnya display: contents, jadi tata letak tetap.
export default function Hadir({ children, lama = 220 }) {
  const tampil = Boolean(children)
  const sisa = useRef(null)
  if (tampil) sisa.current = children
  const [ada, setAda] = useState(tampil)
  useEffect(() => {
    if (tampil) {
      setAda(true)
      return undefined
    }
    const id = setTimeout(() => setAda(false), lama)
    return () => clearTimeout(id)
  }, [tampil, lama])
  if (!tampil && !ada) return null
  return <div className={tampil ? undefined : 'gp-pergi'} style={{ display: 'contents' }} aria-hidden={tampil ? undefined : true}>{tampil ? children : sisa.current}</div>
}
