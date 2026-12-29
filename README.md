# joaoamarinho.github.io

Source of [joaoamarinho.github.io](https://joaoamarinho.github.io), João Marinho's portfolio site.

Static [Astro](https://astro.build) 7 site with no client framework. Fonts (Archivo, Martian
Mono) are self-hosted from Fontsource packages.

## Develop

Needs Node >= 22.23.4.

```sh
npm ci
npm run dev       # http://localhost:4321
npm run build     # static output in dist/
npm run preview
```

`src/data/site.json` and `public/resume.pdf` are generated from a separate source repository
and replaced on every publish, so edit the source rather than these files.

## Deploy

Every push to `main` builds the site and deploys it to GitHub Pages
(`.github/workflows/deploy.yml`).
