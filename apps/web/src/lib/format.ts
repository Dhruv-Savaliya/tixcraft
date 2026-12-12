const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Formats integer paise as rupees, e.g. 50000 -> "₹500.00". */
export function formatInr(minor: number): string {
  return inr.format(minor / 100);
}

/** Date/time shown in India Standard Time with the zone made explicit. */
export function formatDateTime(iso: string): string {
  return `${new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(iso))} IST`;
}

/** Parses a rupee string such as "250.50" into integer paise, or null when invalid. */
export function rupeesToMinor(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return null;
  }
  return Math.round(Number(trimmed) * 100);
}

export function minorToRupees(minor: number): string {
  return (minor / 100).toFixed(2);
}
