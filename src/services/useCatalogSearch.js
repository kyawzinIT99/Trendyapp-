import { useEffect, useState } from 'react';
import { resolveItemLocation } from './locations';

function searchableText(item) {
  const loc = resolveItemLocation(item);
  const specs = Object.entries(item.specs || {})
    .filter(([label]) => !String(label).startsWith('_'))
    .map(([label, value]) => `${label}: ${value}`);
  return [item.name, item.category_name, loc.fullLabel, item.description, ...specs]
    .filter(Boolean)
    .join('\n')
    .slice(0, 900);
}

export function useCatalogSearch(query, candidates, enabled) {
  const [completed, setCompleted] = useState(null);
  const eligible = enabled && query.length >= 2 && query.length <= 240 && candidates.length > 0;
  const current = completed?.query === query && completed?.candidates === candidates
    ? completed
    : null;

  useEffect(() => {
    if (!eligible) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      let matches = [];
      try {
        const response = await fetch('/api/catalog-search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query,
            products: candidates.map((item) => ({ id: item.id, text: searchableText(item) })),
          }),
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8500)]),
        });
        if (response.ok && response.headers.get('content-type')?.includes('application/json')) {
          const result = await response.json();
          if (Array.isArray(result.matches)) matches = result.matches;
        }
      } catch {
        // Keyword search is already available when the hosted model cannot respond.
      }
      if (!controller.signal.aborted) setCompleted({ query, candidates, matches });
    }, 450);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, candidates, eligible]);

  return {
    pending: eligible && !current,
    matches: eligible ? current?.matches : undefined,
  };
}
