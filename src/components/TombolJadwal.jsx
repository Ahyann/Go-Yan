// Tombol-tombol jadwal. Gayanya di index.css (.tombol-ikon dan .tombol-tambah).

const IKON = {
  pensil: <><path d="M4 20l4.2-1L19 8.2a2.3 2.3 0 0 0-3.2-3.2L5 15.8 4 20z" /><path d="M14 6.8l3.2 3.2" /></>,
  centang: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  ulang: <><path d="M19.5 12a7.5 7.5 0 1 1-2.4-5.5" /><path d="M18 3.5v4h-4" /></>,
}

// Tombol di judul halaman jadwal: kotak timbul berisi ikon saja. label dibacakan pembaca layar.
export function TombolIkon({ ikon, label, aktif = false, onClick }) {
  return (
    <button type="button" className={aktif ? 'tombol-ikon aktif' : 'tombol-ikon'} onClick={onClick} aria-label={label} title={label}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{IKON[ikon]}</svg>
    </button>
  )
}

// Tombol utama di layar "minggu ini selesai": kotak tambah yang berdenyut dengan tulisan di bawahnya
export function TombolTambah({ onClick, children }) {
  return (
    <button type="button" className="tombol-tambah" onClick={onClick}>
      <b>
        <svg width="28" height="28" viewBox="0 0 8 8" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true"><path d="M3 0h2v3h3v2H5v3H3V5H0V3h3z" /></svg>
      </b>
      {children}
    </button>
  )
}
