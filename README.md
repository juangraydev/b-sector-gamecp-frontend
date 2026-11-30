# B-Sector GameCP frontend

See the [project README](../README.md) for configuration and startup instructions.

## Cloudflare Workers

Set the Cloudflare build root to the frontend repository root (`.`), use
Node.js 22.13+ or 24+, and install dev dependencies (do not omit them with
`NODE_ENV=production` or `NPM_CONFIG_PRODUCTION=true`). Use
`npm run build:cloudflare` as the build command and `npx wrangler deploy`
as the deploy command.

The OpenNext Wrangler configuration targets the `b-sector-gamecp-frontend` Worker. Its
`WORKER_SELF_REFERENCE` service must use the same name as the deployed Worker.
If the Worker name changes, update both names in `wrangler.jsonc` and the
Cloudflare build settings. Configure production environment variables and
secrets in Cloudflare; local `.env.local` values are not automatically deployed.
OpenNext currently warns that Next.js Cache Components are not fully supported
on Cloudflare; test the deployed application before relying on them.
