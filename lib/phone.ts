/** Normalize Nigerian local numbers and explicitly international numbers to E.164. */
export function normalizePhone(value: string): string {
  const input = value.trim();
  let digits = input.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (/^0[789]\d{9}$/.test(digits)) digits = `234${digits.slice(1)}`;
  else if (/^[789]\d{9}$/.test(digits)) digits = `234${digits}`;
  else if (/^2340[789]\d{9}$/.test(digits)) digits = `234${digits.slice(4)}`;
  if (digits.startsWith('234') && !/^234[789]\d{9}$/.test(digits)) return '';
  if (!/^[1-9]\d{7,14}$/.test(digits)) return '';
  if (!digits.startsWith('234') && !input.startsWith('+') && !input.startsWith('00')) return '';
  return `+${digits}`;
}
