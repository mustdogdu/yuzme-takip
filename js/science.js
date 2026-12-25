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

const formatSigned = (n, unit = '') => {
  if (typeof n !== 'number' || !Number.isFinite(n)) return '';
  const sign = n > 0 ? '+' : '';
  return `${sign}${n}${unit}`;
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

export function computeAnthroMetrics(rawAnthro = {}) {
  const src = rawAnthro && typeof rawAnthro === 'object' ? rawAnthro : {};
  const heightCm = toPositiveNum(src.heightCm);
  const weightKg = toPositiveNum(src.weightKg);
  const wingspanCm = toPositiveNum(src.wingspanCm);
  const measuredAt = String(src.measuredAt || '').trim();

  const bmi =
    heightCm !== null && weightKg !== null
      ? roundTo(weightKg / ((heightCm / 100) ** 2), 1)
      : null;

  const apeIndexCm =
    heightCm !== null && wingspanCm !== null
      ? roundTo(wingspanCm - heightCm, 1)
      : null;

  const apeIndexRatio =
    heightCm !== null && wingspanCm !== null
      ? roundTo(wingspanCm / heightCm, 2)
      : null;

  const rawPrev = src.prev && typeof src.prev === 'object' ? src.prev : null;
  const prevHeight = rawPrev ? toPositiveNum(rawPrev.heightCm) : null;
  const prevWeight = rawPrev ? toPositiveNum(rawPrev.weightKg) : null;
  const prevWingspan = rawPrev ? toPositiveNum(rawPrev.wingspanCm) : null;
  const prevMeasuredAt = rawPrev ? String(rawPrev.measuredAt || '').trim() : '';

  const hasPrev =
    prevHeight !== null || prevWeight !== null || prevWingspan !== null;

  const prev = hasPrev
    ? {
        heightCm: prevHeight,
        weightKg: prevWeight,
        wingspanCm: prevWingspan,
        measuredAt: prevMeasuredAt
      }
    : null;

  const heightDeltaCm =
    heightCm !== null && prevHeight !== null ? roundTo(heightCm - prevHeight, 1) : null;
  const weightDeltaKg =
    weightKg !== null && prevWeight !== null ? roundTo(weightKg - prevWeight, 1) : null;
  const wingspanDeltaCm =
    wingspanCm !== null && prevWingspan !== null ? roundTo(wingspanCm - prevWingspan, 1) : null;

  return {
    heightCm,
    weightKg,
    wingspanCm,
    measuredAt,
    bmi,
    apeIndexCm,
    apeIndexRatio,
    prev,
    heightDeltaCm,
    weightDeltaKg,
    wingspanDeltaCm
  };
}

export function mergeAnthroWithHistory(existingAnthro = {}, nextInput = {}) {
  const oldA = computeAnthroMetrics(existingAnthro);
  const nextHeight = toPositiveNum(nextInput.heightCm);
  const nextWeight = toPositiveNum(nextInput.weightKg);
  const nextWingspan = toPositiveNum(nextInput.wingspanCm);
  const nextDate = String(nextInput.measuredAt || '').trim();

  const oldHasAny =
    oldA.heightCm !== null || oldA.weightKg !== null || oldA.wingspanCm !== null;
  const nextHasAny =
    nextHeight !== null || nextWeight !== null || nextWingspan !== null;

  let prev = oldA.prev;
  const dateChanged = Boolean(oldA.measuredAt && nextDate && oldA.measuredAt !== nextDate);
  const valueChanged =
    oldA.heightCm !== nextHeight ||
    oldA.weightKg !== nextWeight ||
    oldA.wingspanCm !== nextWingspan;

  if (oldHasAny && nextHasAny && dateChanged && valueChanged) {
    prev = {
      heightCm: oldA.heightCm,
      weightKg: oldA.weightKg,
      wingspanCm: oldA.wingspanCm,
      measuredAt: oldA.measuredAt
    };
  }

  return computeAnthroMetrics({
    heightCm: nextHeight,
    weightKg: nextWeight,
    wingspanCm: nextWingspan,
    measuredAt: nextHasAny ? nextDate : '',
    prev
  });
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
  const anthro = computeAnthroMetrics(base.anthro);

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
    updatedAt,
    anthro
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

export function buildAnthroSummary(scienceInput) {
  const s = computeScienceMetrics(scienceInput);
  const a = s.anthro;
  const hasAny =
    a.heightCm !== null || a.weightKg !== null || a.wingspanCm !== null;

  if (!hasAny) return null;

  const chips = [];
  if (a.heightCm !== null) {
    const delta = a.heightDeltaCm ? ` (${formatSigned(a.heightDeltaCm, ' cm')})` : '';
    chips.push({ label: `Boy ${a.heightCm} cm${delta}`, tone: 'info' });
  }
  if (a.weightKg !== null) {
    const delta = a.weightDeltaKg ? ` (${formatSigned(a.weightDeltaKg, ' kg')})` : '';
    chips.push({ label: `Kilo ${a.weightKg} kg${delta}`, tone: 'info' });
  }
  if (a.bmi !== null) {
    chips.push({ label: `BKİ ${a.bmi}`, tone: 'warn' });
  }
  if (a.wingspanCm !== null) {
    const delta = a.wingspanDeltaCm ? ` (${formatSigned(a.wingspanDeltaCm, ' cm')})` : '';
    chips.push({ label: `Kulaç ${a.wingspanCm} cm${delta}`, tone: 'info' });
  }
  if (a.apeIndexCm !== null) {
    const ratioText = a.apeIndexRatio !== null ? ` · ${a.apeIndexRatio}` : '';
    const tone = a.apeIndexCm >= 0 ? 'ok' : 'warn';
    chips.push({
      label: `Ape Index ${formatSigned(a.apeIndexCm, ' cm')}${ratioText}`,
      tone
    });
  }

  return {
    chips,
    measuredAt: a.measuredAt,
    prevMeasuredAt: a.prev?.measuredAt || '',
    data: a
  };
}
