// Counts one use of a tool for the owner's report. Names are in supabase/functions/trendy-report/actions.js.
// public/trendy-tally.js sends it, or keeps quiet on robots and switched-off devices. The apps never count.
export function tally(action) {
  if (import.meta.env?.VITE_MOBILE_APP === '1' || typeof window === 'undefined') return;
  (window.trendyTallies ||= []).push(action);
}
const seen = new Set();
// Once for each picture, story or page while this page stays open.
export function tallyOnce(action, of = '') {
  const key = action + ' ' + of;
  if (seen.has(key)) return;
  seen.add(key); tally(action);
}
