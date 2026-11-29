// Tombol kecil bersiku empat (gaya tab aktif di dock) dengan ikon piksel, dipakai di judul halaman jadwal.
// Gayanya ada di index.css (.tombol-siku).

// ikon piksel 8 x 8
const IKON = {
  pensil: 'M5 0h2v1h1v2H7V2H6V1H5zM4 1h1v1h1v1h1v1H6v1H5v1H4v1H3v1H0V5h1V4h1V3h1V2h1z',
  centang: 'M7 1h1v2H7v1H6v1H5v1H4v1H3V6H2V5H1V4H0V3h2v1h1v1h1V4h1V3h1V2h1z',
  ulang: 'M2 1h4v1H2zM1 2h1v1H1zM0 3h1v2H0zM1 5h1v1H1zM2 6h4v1H2zM6 5h1v1H6zM7 0h1v4H5V3h2z',
}

export default function TombolSiku({ ikon, aktif = false, onClick, children }) {
  return (
    <button type="button" className={aktif ? 'tombol-siku aktif' : 'tombol-siku'} onClick={onClick}>
      <svg width="12" height="12" viewBox="0 0 8 8" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true">
        <path d={IKON[ikon]} />
      </svg>
      {children}
      {['a', 'b', 'c', 'd'].map((k) => <i key={k} aria-hidden="true" />)}
    </button>
  )
}
