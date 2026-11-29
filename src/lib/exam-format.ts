export function formatCurrency(amount: number | null | undefined, currency = "TRY") {
  if (amount === null || amount === undefined || !Number.isFinite(amount) || amount <= 0) {
    return "Kapali";
  }

  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDurationLabel(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}
