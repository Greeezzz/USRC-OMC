export interface ScoreCategory {
  label: string;
  description: string;
  badgeBg: string;
  badgeText: string;
}

export function getScoreCategory(score: number | null | undefined): ScoreCategory | null {
  if (score === null || score === undefined || Number.isNaN(score)) return null;
  if (score <= 20) {
    return {
      label: 'Sangat Tidak Bagus',
      description: 'Gagal memenuhi kriteria dasar',
      badgeBg: 'bg-[#7A1B29]',
      badgeText: 'text-white',
    };
  }
  if (score <= 40) {
    return {
      label: 'Tidak Bagus',
      description: 'Di bawah standar minimum',
      badgeBg: 'bg-[#E2C2C6]',
      badgeText: 'text-[#181818]',
    };
  }
  if (score <= 60) {
    return {
      label: 'Kurang / Cukup',
      description: 'Berada di bawah, perlu perbaikan',
      badgeBg: 'bg-[#F3E5D8]',
      badgeText: 'text-[#181818]',
    };
  }
  if (score <= 80) {
    return {
      label: 'Bagus / Cukup Baik',
      description: 'Memenuhi standar yang diharapkan',
      badgeBg: 'bg-[#FDEFA8]',
      badgeText: 'text-[#181818]',
    };
  }
  return {
    label: 'Sangat Bagus',
    description: 'Performa optimal, melampaui standar',
    badgeBg: 'bg-[#181818]',
    badgeText: 'text-[#FDEFA8]',
  };
}
