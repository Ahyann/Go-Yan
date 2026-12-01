// Posisi ikon chat di peta ojek (kanan-atas, kanan-bawah, atau kiri-bawah), dipilih ojek dengan menahan dan menyeret
// ikonnya. Disimpan di localStorage; peta membaca ini juga supaya tombol kompas pindah ke pojok kanan atas kalau
// ikon chat tidak lagi di sana.
export const SLOT_CHAT = ['kanan-atas', 'kanan-bawah', 'kiri-bawah']
export const KUNCI_SLOT_CHAT = 'goyan:slot-chat'
export const EVENT_SLOT_CHAT = 'goyan:slot-chat-berubah'

export function bacaSlotChat() {
  try {
    const nilai = localStorage.getItem(KUNCI_SLOT_CHAT)
    return SLOT_CHAT.includes(nilai) ? nilai : 'kanan-atas'
  } catch {
    return 'kanan-atas'
  }
}

export function simpanSlotChat(slot) {
  try { localStorage.setItem(KUNCI_SLOT_CHAT, slot) } catch { /* abaikan */ }
  window.dispatchEvent(new Event(EVENT_SLOT_CHAT))
}
