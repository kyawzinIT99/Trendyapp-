# Trendy

Trendy is a mobile-first commerce app prototype with a customer storefront and an in-app admin panel. It is built with React and Vite.

## Local development

```bash
npm ci
npm run dev
```

The local preview uses `http://127.0.0.1:5174/` by default. Copy `.env.example` to `.env` and set only the integrations you use. `.env` is ignored by Git.

## Integrations

- Storefront events currently go to the existing n8n workflow. The workflow export stays outside this public repository because it contains integration references.
- Trigger.dev is installed for future server-side tasks. `trigger.config.ts` points to the linked development project. Run `npm run trigger:dev` after authenticating the CLI. The included `trendy-development-check` task has no external effects.
- Keep secret API keys out of `VITE_` variables and browser code. See `TRIGGER_SETUP.md` before adding Trigger.dev workflows.

No production deployment is configured by this repository.

### Semantic product search

The storefront uses BGE-M3 on Cloudflare Workers AI when keyword search finds
no matches. Add `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` to your
ignored `.env.local`, then restart Vite. Use an account-scoped Workers AI token
and keep both values out of browser code. The preview searches the visible
products in the active category and sends only the query and public product
descriptions and specifications to Workers AI. Keyword search works without
Workers AI credentials.

Vite serves the same-origin `/api/catalog-search` route locally. A static
deployment needs a server-side route for semantic search. The built storefront
can still perform keyword search on a static host.
