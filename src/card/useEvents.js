import { useEffect, useState } from 'react';
import { loadEvents } from './events.js';

// Draws the page again once the owner's changes have arrived.
export function useEvents() {
  const [ready, setReady] = useState(false);
  useEffect(() => { let live = true; loadEvents().then(() => { if (live) setReady(true); }); return () => { live = false; }; }, []);
  return ready;
}
