/** "just now", "5 min ago", "3 h ago", or a short date for anything older. */
export const ago = (iso: string | null, never = 'not yet') => {
  if (!iso) return never;
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (m < 2) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 36) return `${h} h ago`;
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
};
