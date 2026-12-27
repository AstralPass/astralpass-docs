# AGENTS.md

## Project

This repository contains the end-user documentation site for AstralPass.

- Framework: Astro Starlight
- Deployment target: Cloudflare Pages
- Production domain: `docs.astralpass.com`

## Content intent

These docs are for **end users** first.

Prefer:
- practical explanations
- short task-oriented pages
- calm, direct wording
- Star Atlas terms explained in plain English

Avoid:
- internal architecture detail unless it helps users complete a task
- speculative features presented as current behavior
- marketing fluff in place of useful guidance

## Structure

Current primary sections:
- `src/content/docs/core/`
- `src/content/docs/star-atlas/`
- `src/content/docs/websites/` (for developers who add AstralPass login to their own website)

Keep the navigation shallow and understandable.
If adding pages, prefer expanding these sections before inventing many new top-level groups.

## Branding

- Reuse the AstralPass branding already in the repo.
- Site logo in Starlight config should use an Astro-managed asset from `src/assets/`.
- Public pages may reference `/public/brand/*` assets directly when needed.
- The logo may intentionally exist in both `src/assets/` and `public/brand/` because those two use cases have different path requirements.
- Colors are `--ap-*` tokens in `src/styles/custom.css`, for dark and light mode. Check both modes after a style change.

## Workflow

- Run `npm run build` before claiming the docs site is in a good state.
- Treat `TEST_PLAN.md` as the current validation contract for this repo and update it when the quality gate changes.
- When changing copy or navigation, check for broken links and awkward page sequencing.
- If adding new sections, update both `astro.config.mjs` sidebar configuration and `README.md` when appropriate, and give the section a color in `src/styles/custom.css`.

## Style guidance

Write as if the reader is:
- intelligent
- busy
- not deeply familiar with AstralPass terminology yet

A good page should quickly answer:
1. what this means
2. why it matters
3. what the user should do next
