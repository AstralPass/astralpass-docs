# AstralPass Docs

Documentation site for AstralPass, built with Astro Starlight and intended for deployment on Cloudflare Pages.

## Domain

Production domain:
- `https://docs.astralpass.com`

## Stack

- Astro
- Starlight
- static output for Cloudflare Pages
- Mermaid diagrams in ```` ```mermaid ```` code blocks (drawn during the build by `src/plugins/remark-mermaid.mjs`)
- links to other websites open in a new tab, with a dashed underline (`src/plugins/rehype-external-links.mjs`)

## Project structure

```text
.
├── public/
│   ├── brand/                 # public favicon, background, and brand assets
│   └── fonts/                 # website font files reused by the docs theme
├── src/
│   ├── assets/                # Astro-managed images (used by Starlight config)
│   ├── components/            # home page, logo drawing, and top bar icons
│   ├── content/
│   │   └── docs/              # documentation content
│   │       ├── core/
│   │       ├── star-atlas/
│   │       ├── websites/      # OAuth guide for third-party websites
│   │       └── index.mdx      # title and description only; see components/Home.astro
│   ├── pages/
│   │   └── 404.astro          # custom 404 page
│   ├── plugins/               # diagrams and links to other websites
│   └── styles/
│       └── custom.css         # the theme: color tokens for dark and light mode, and Starlight overrides
├── astro.config.mjs
└── package.json
```

## Main sections

### Core
- About AstralPass
- Getting Started
- Linking Wallets
- Hardware Wallets
- Discord Roles
- Troubleshooting
- FAQ

### Star Atlas
- Why AstralPass for Star Atlas
- Player Profiles
- What Is a DAC?
- Joining a DAC On-Chain
- DAC Membership and Discord Roles
- Glossary

### For Website Owners
- Add AstralPass Login to Your Website

## Commands

```bash
npm install
npm run dev
npm run build
npm run preview
```

## Notes

- The site URL is configured as `https://docs.astralpass.com` in `astro.config.mjs`.
- Starlight's site logo uses an Astro-managed asset from `src/assets/`.
- Public brand files remain in `public/brand/` for direct URL use.
- The home page (`src/components/Home.astro`) lists the pages in the sidebar, with the `description` of each page.
- Each sidebar section has its own color: `--ap-line-1`, `-2` and `-3` in `custom.css`. A fourth section needs a fourth color there.
- The slogan on the home page uses `MicrogrammaExt` from `public/fonts/`, as on the main AstralPass site. All other text uses Overpass and Overpass Mono.
- The logo exists in both `src/assets/` (SVG, for the top bar) and `public/brand/` (PNG, for direct URLs) on purpose.
- Copy should stay practical and user-facing. Avoid turning end-user docs into internal architecture notes.
