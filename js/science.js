const toPositiveNum = (v) => {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(String(v).replace(',', '.').trim());
  return Number.isFinite(n) && n > 0 ? n : null;
};

const roundTo = (n, decimals = 2) => {
  if (typeof n !== 'number' || !Number.isFinite(n)) return null;
  const factor = 10 ** decimals;
  return Math.round(n * factor) / factor;
};

export function getPushTypeLabel(pushType) {
  return pushType === 'blok' ? 'Blok Çıkışı' : 'Duvar İtişi';
}

export function getHrContextLabel(hrContext) {
  return hrContext === 'kenar' ? 'Havuz Kenarı' : 'Sabah';
}

export function parseScienceJson(raw) {
  if (!raw) return {};
  if (typeof raw === 'object' && !Array.isArray(raw)) return raw;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch (_) {
      return {};
    }
  }
  return {};
}

export function computeScienceMetrics(raw = {}, nowIso = null) {
  const base = parseScienceJson(raw);
  const effectiveNow = nowIso || new Date().toISOString();

  const stroke = String(base.stroke || 'Serbest').trim() || 'Serbest';
  const pushType = base.pushType === 'blok' ? 'blok' : 'duvar';
  const hrContext = base.hrContext === 'kenar' ? 'kenar' : 'sabah';

  const pool25TimeSec = toPositiveNum(base.pool25TimeSec);
  const strokes25 = toPositiveNum(base.strokes25);
  const restHr = toPositiveNum(base.restHr);
  const maxHr200 = toPositiveNum(base.maxHr200);
  const recHr1m = toPositiveNum(base.recHr1m);

  const projStrokes50 = strokes25 !== null ? Math.round(strokes25 * 2) : null;
  const projStrokes100 = strokes25 !== null ? Math.round(strokes25 * 4) : null;
  const dps = strokes25 !== null ? roundTo(25 / strokes25, 2) : null;
  const swolf =
    pool25TimeSec !== null && strokes25 !== null
      ? roundTo(pool25TimeSec + strokes25, 1)
      : null;

  const hrDelta1m =
    maxHr200 !== null && recHr1m !== null ? Math.round(maxHr200 - recHr1m) : null;
  const hrAnomaly = hrDelta1m !== null && hrDelta1m < 0;

  const measuredAt = String(base.measuredAt || '').trim();
  const splitFatigueNote = String(base.splitFatigueNote || '').trim();
  const updatedAt = String(base.updatedAt || '').trim() || effectiveNow;

  return {
    stroke,
    pushType,
    pool25TimeSec,
    strokes25,
    projStrokes50,
    projStrokes100,
    dps,
    swolf,
    splitFatigueNote,
    hrContext,
    restHr,
    maxHr200,
    recHr1m,
    hrDelta1m,
    hrAnomaly,
    measuredAt,
    updatedAt
  };
}

export function serializeScienceJson(raw = {}, nowIso = null) {
  return JSON.stringify(computeScienceMetrics(raw, nowIso));
}

export function buildParentScienceSummary(scienceInput) {
  const s = computeScienceMetrics(scienceInput);
  const hasAny =
    s.pool25TimeSec !== null ||
    s.strokes25 !== null ||
    s.restHr !== null ||
    s.maxHr200 !== null ||
    s.recHr1m !== null ||
    Boolean(s.measuredAt);

  if (!hasAny) return null;

  const chips = [];
  if (s.swolf !== null) chips.push(`SWOLF ${s.swolf}`);
  if (s.projStrokes50 !== null && s.projStrokes100 !== null) {
    chips.push(`50/100m Tahmin ${s.projStrokes50}/${s.projStrokes100}`);
  }
  if (s.restHr !== null) {
    chips.push(`${getHrContextLabel(s.hrContext)} Nabız ${s.restHr}`);
  }
  if (s.hrDelta1m !== null) {
    chips.push(`1dk ↓${s.hrDelta1m}`);
  }

  const leadParts = [`${s.stroke} (${getPushTypeLabel(s.pushType)})`];
  if (s.swolf !== null) leadParts.push('kulaç ekonomisi kayıtlı');
  if (s.hrDelta1m !== null && !s.hrAnomaly) {
    leadParts.push('1. dakika nabız düşüşü izleniyor');
  } else if (s.hrAnomaly) {
    leadParts.push('1. dakika nabız toparlanması kontrol ediliyor');
  }

  return {
    lead: `${leadParts.join(' · ')}.`,
    chips,
    measuredAt: s.measuredAt
  };
}
