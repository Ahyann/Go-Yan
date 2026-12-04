// Status perjalanan yang bisa dipilih ojek di konsol saat misi berjalan. Disimpan di permintaanAktif.statusOjek dan
// dibaca Fajri di kartunya. Saat misi diterima statusnya "siap" (ojek biasanya bersiap dulu sebelum berangkat);
// permintaan lama tanpa statusOjek juga dianggap "siap".
// Ikon digambar sebagai piksel 8 x 8 supaya serasi dengan gaya piksel app.
export const STATUS_OJEK = [
  {
    id: 'siap', warna: '#FF9F43', teks: '#04192A',
    nama: { en: 'Getting ready', id: 'Bersiap' },
    fajri: { en: 'Ahyan is getting ready', id: 'Ahyan lagi siap-siap' },
    piksel: ['..####..', '.#####..', '########', '###.....', '###.####', '###.####', '.##.....', '..####..'],
  },
  {
    id: 'otw', warna: '#5ED0FF', teks: '#04192A',
    nama: { en: 'On the way', id: 'Menuju' },
    fajri: { en: 'Ahyan is heading to you', id: 'Ahyan menuju ke kamu' },
    piksel: ['..#.....', '..##....', '#####...', '######..', '#####...', '..##....', '..#.....', '........'],
  },
  {
    id: 'tunggu', warna: '#FFD23F', teks: '#04192A',
    nama: { en: 'Waiting', id: 'Menunggu' },
    fajri: { en: 'Ahyan is waiting for you', id: 'Ahyan menunggumu' },
    piksel: ['..####..', '.#....#.', '#...#..#', '#...#..#', '#..##..#', '#......#', '.#....#.', '..####..'],
  },
  {
    id: 'antar', warna: '#4ADE80', teks: '#04192A',
    nama: { en: 'Delivering', id: 'Mengantar' },
    fajri: { en: 'On the ride, enjoy!', id: 'Lagi di jalan, santai aja' },
    piksel: ['#...#...', '##..##..', '###.###.', '########', '###.###.', '##..##..', '#...#...', '........'],
  },
  {
    id: 'pulang', warna: '#FF7AB6', teks: '#04192A',
    nama: { en: 'Going home', id: 'Pulang' },
    fajri: { en: 'Ahyan is heading home', id: 'Ahyan lagi pulang' },
    piksel: ['...##...', '..####..', '.######.', '########', '.##..##.', '.##..##.', '.######.', '........'],
  },
  {
    id: 'bensin', warna: '#B794F6', teks: '#04192A',
    nama: { en: 'Refuel', id: 'Isi bensin' },
    fajri: { en: 'Ahyan is refueling, a bit late', id: 'Ahyan isi bensin, agak telat' },
    piksel: ['#####...', '#...#.#.', '#...#..#', '#####..#', '#####..#', '#####.##', '#####...', '######..'],
  },
]

export const STATUS_OJEK_AWAL = 'siap'

// selama status ini motor tidak berpindah: di peta riwayat tampil sebagai titik, bukan garis
export const STATUS_DIAM = ['siap', 'tunggu', 'bensin']

export function ambilStatusOjek(id) {
  return STATUS_OJEK.find((s) => s.id === id) || STATUS_OJEK[0]
}
