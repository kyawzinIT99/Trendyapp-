// Telegram alerts open the owner page for one customer. New alerts put the customer's details after "#",
// which the browser never sends to any server. Older alerts have them after "?".
export function ownerLink({ search = '', hash = '' } = {}) {
  const params = new URLSearchParams(search);
  for (const [key, value] of new URLSearchParams(hash.replace(/^#/, ''))) params.set(key, value);
  return params;
}

export function ownerTab(params) {
  const mode = params.get('mode');
  return mode === 'find' ? 'members' : mode ? 'give' : 'sales';
}
