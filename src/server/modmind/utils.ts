// src/server/modmind/utils.ts

export function getDateKey(date: Date = new Date()): string {
  return date.toISOString().split('T')[0];
}

export function getRecentDateKeys(days: number): string[] {
  const keys: string[] = [];
  for (let i = 0; i < days; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    keys.push(getDateKey(d));
  }
  return keys;
}

export function hashContent(title: string): string {
  const stopWords = new Set([
    'the','a','an','is','in','it','of','to','and','or',
    'for','my','your','this','that','with','from','i','me'
  ]);
  const tokens = title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .split(/\s+/)
    .filter(w => w.length > 2 && !stopWords.has(w))
    .sort();
  let hash = 5381;
  const str = tokens.join(' ');
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash) ^ str.charCodeAt(i);
  }
  return (hash >>> 0).toString(16);
}

export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength - 1) + '…';
}