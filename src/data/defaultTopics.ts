import type { Topic } from '../types/game';

export const DEFAULT_TOPICS: Omit<Topic, 'id'>[] = [
  {
    text: 'Kalau kamu tiba-tiba jadi Presiden Indonesia selama 24 jam, aturan aneh apa yang pertama kali kamu sahkan?',
    category: 'Imajinatif',
    addedBy: 'System',
    eliminated: false,
  },
  {
    text: 'Apakah kerja remote selamanya lebih baik daripada kerja di kantor? Pertahankan argumenmu!',
    category: 'Opini & Debat',
    addedBy: 'System',
    eliminated: false,
  },
  {
    text: 'Jual pulpen biasa ini ke audiens seolah-olah ini adalah teknologi paling revolusioner abad ini!',
    category: 'Persuasif',
    addedBy: 'System',
    eliminated: false,
  },
  {
    text: 'Jika semua hewan bisa bicara bahasa manusia, hewan mana yang paling nyebelin dan kenapa?',
    category: 'Imajinatif',
    addedBy: 'System',
    eliminated: false,
  },
  {
    text: 'Bubur ayam diaduk vs tidak diaduk: buktikan bahwa pilihanmu adalah satu-satunya cara yang beradab.',
    category: 'Opini & Debat',
    addedBy: 'System',
    eliminated: false,
  },
  {
    text: 'Yakinkan teman-temanmu untuk ikut liburan dadakan ke tempat tanpa sinyal selama seminggu penuh!',
    category: 'Persuasif',
    addedBy: 'System',
    eliminated: false,
  },
];
