export function count(number: number, noun: string): string {
  return `${number} ${noun}${number === 1 ? '' : 's'}`;
}

export function ordinal(number: number): string {
  const teen = number % 100 >= 11 && number % 100 <= 13;
  const suffix = teen ? 'th' : (['th', 'st', 'nd', 'rd'][number % 10] ?? 'th');
  return `${number}${suffix}`;
}

/** Run rates and economy rates are always written with two decimals. */
export function rate(value: number | null): string {
  return value === null ? '–' : value.toFixed(2);
}

/** Overs count from zero in the API and from one for people. */
export function overName(over: number): string {
  return `Over ${over + 1}`;
}

/** "6-10" as it is typeset. */
export function range(bucket: string): string {
  return bucket.replace('-', '–');
}

export function clock(timestamp: string): string {
  return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
