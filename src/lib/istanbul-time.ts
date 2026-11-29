/**
 * Türkiye 2016'dan beri yıl boyu UTC+3 kullanıyor (yaz saati yok).
 * Sunucu (Render) UTC'de çalıştığı için, saat dilimi bilgisi taşımayan
 * `<input type="datetime-local">` değerleri ve "bugün saat 10:00" gibi
 * hesaplamalar açıkça İstanbul saatine göre yapılmalıdır.
 */
export const ISTANBUL_TIME_ZONE = "Europe/Istanbul";
const ISTANBUL_OFFSET_MINUTES = 3 * 60;
const ISTANBUL_OFFSET_MS = ISTANBUL_OFFSET_MINUTES * 60_000;

const DATETIME_LOCAL_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;

/**
 * "2026-03-22T19:00" gibi bir datetime-local değerini İstanbul saati olarak yorumlar.
 * Saat dilimi içeren ISO değerleri (Z veya +hh:mm) olduğu gibi çözülür.
 */
export function parseIstanbulDateTimeLocal(value: string | null | undefined): Date | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;

  const match = DATETIME_LOCAL_PATTERN.exec(trimmed);
  if (!match) {
    const parsed = new Date(trimmed);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  const [, year, month, day, hour, minute, second] = match;
  const utcMs =
    Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute), Number(second ?? 0)) -
    ISTANBUL_OFFSET_MS;
  const parsed = new Date(utcMs);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** Bir tarihi İstanbul saatine göre datetime-local input değerine çevirir ("YYYY-MM-DDTHH:mm"). */
export function toIstanbulDateTimeLocalValue(date: Date | null | undefined) {
  if (!date) return "";
  return new Date(date.getTime() + ISTANBUL_OFFSET_MS).toISOString().slice(0, 16);
}

/** İstanbul takvimine göre (now + dayOffset) gününün verilen saatindeki anı döner. */
export function istanbulDateAtHour(now: Date, dayOffset: number, hour: number, minute = 0) {
  const shifted = new Date(now.getTime() + ISTANBUL_OFFSET_MS);
  return new Date(
    Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate() + dayOffset, hour, minute) -
      ISTANBUL_OFFSET_MS,
  );
}

/** Canlı ders bitiş anı. */
export function getLiveClassEndAt(liveClass: { scheduledAt: Date; durationMinutes: number }) {
  return new Date(liveClass.scheduledAt.getTime() + Math.max(0, liveClass.durationMinutes) * 60_000);
}

/** Ders henüz bitmediyse (başlamadıysa veya devam ediyorsa) true. Katıl bağlantısı bu süre boyunca görünür. */
export function isLiveClassNotFinished(liveClass: { scheduledAt: Date; durationMinutes: number }, now = new Date()) {
  return getLiveClassEndAt(liveClass) > now;
}

/**
 * Devam eden dersleri de yakalamak için sorgularda kullanılacak alt sınır.
 * Sorgu `scheduledAt >= bu değer` ile çekilir, ardından `isLiveClassNotFinished` ile süzülür.
 */
export const LIVE_CLASS_MAX_DURATION_LOOKBACK_MS = 12 * 60 * 60 * 1000;

export function getOngoingLiveClassLowerBound(now = new Date()) {
  return new Date(now.getTime() - LIVE_CLASS_MAX_DURATION_LOOKBACK_MS);
}
