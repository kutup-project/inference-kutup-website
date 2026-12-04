# inference-kutup-website

Website for [Kutup Inference](https://github.com/kutup-project/kutup-inference): vLLM on AMD
Radeon AI PRO R9700 (gfx1201). One part says what the project is; the other is a set of serving
**recipes**, one per model, with the setup, the launch command per card count and what was measured.
Lives at **inference.kutup.dev**.

Same stack and theme as [kutup.dev](https://github.com/kutup-project/kutup-website):

- Node.js 24 LTS, pnpm
- [Astro](https://astro.build) 7.3 (static output) + small [React](https://react.dev) islands
- [Tailwind CSS](https://tailwindcss.com) v4
- Deployed as [Cloudflare Workers static assets](https://developers.cloudflare.com/workers/static-assets/)

## Develop

```sh
pnpm install
pnpm run dev      # http://localhost:4321
pnpm run check    # type-check
pnpm run build    # static site in dist/
```

## Recipes

All recipe data is in [`src/data/recipes.ts`](src/data/recipes.ts). Pages, the benchmarks table
and the JSON API are generated from it:

| Path | What |
|---|---|
| `/recipes` | Index with search and hardware / status filters |
| `/recipes/<slug>` | One recipe; `?hardware=1x-r9700` or `2x-r9700` picks the configuration |
| `/benchmarks` | Every recipe's measured numbers, per card count |
| `/api/recipes.json`, `/api/recipes/<slug>.json` | The same data as JSON |

Every command and number must come from the kutup-inference repository; each recipe lists its
source files in `sources`. A configuration that was not measured has an empty `metrics` list, and
the page says so instead of showing an estimate.

To add a recipe: add an entry to `recipes`, run `pnpm run build`, and check the page.

## Deploy

The repo is meant to be connected to Cloudflare **Workers Builds** like kutup.dev: on push it runs
`pnpm run build` and `npx wrangler versions upload` (see `wrangler.toml`). The custom domain
`inference.kutup.dev` is attached in the Cloudflare dashboard. `pnpm run deploy` deploys by hand.

## License

Code: AGPL-3.0 (see `LICENSE`). The Kutup logo is a Kutup brand asset and is not covered by the
code license.
