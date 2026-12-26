const SWOLF_BY_YEAR = [
  { years: [2012, 2013], limit: 38 },
  { years: [2014, 2015], limit: 41 },
  { years: [2016, 2017], limit: 45 },
  { years: [2018], limit: 50 },
  { years: [2019], limit: 54 }
];

function getSwolfLimit(birthYear) {
  const year = parseInt(birthYear, 10);
  if (!year) return 45;
  for (const entry of SWOLF_BY_YEAR) {
    if (entry.years.includes(year)) return entry.limit;
  }
  return year >= 2020 ? 58 : 38;
}

// isHizMakinesi fonksiyonunu bu şekilde güncelle:
function isHizMakinesi(data, athlete) {
  const limit = getSwolfLimit(athlete.birthYear);
  const isSwolfMet = data.lastSwolf && data.lastSwolf <= limit;
  const isPulseMet = data.lastPulseDelta >= 25;
  return Boolean(isSwolfMet || isPulseMet);
}

// getBadgeProgress altındaki hız makinesi açıklama metnini de dinamik yapalım:
// "SWOLF ≤ 45 veya 1 dk nabız ↓25+" satırını bununla değiştir:
const limit = getSwolfLimit(athlete.birthYear);
// Açıklama kısmında bu değişkeni (limit) kullanarak dinamik metin gösterebilirsin.
