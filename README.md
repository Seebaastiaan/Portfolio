# Sebastian Jara — Portfolio

My frontend portfolio, laid out as a single engineering drawing: one paper, one ink, one red accent. Every project shows its real interface first, with an optional 3D model beside it.

**Live:** https://portfolio-sebas-jara24.vercel.app

![The work page: name, role and prizes next to a capture of the Stuff+ 2240 pitch simulator](docs/cover.jpg)

## Stack

Next.js 16 (App Router, fully static), React 19, TypeScript, Tailwind CSS 4, three.js.

## Two decisions worth a look

**WebGL contexts live only while they are needed.** Browsers cap how many WebGL contexts a page can hold. three.js is downloaded the first time someone switches a figure to `Model`. From then on, an `IntersectionObserver` creates the context when that figure comes near the screen and destroys it, canvas included, when it leaves. The model's angle is remembered, so it comes back as it was left. If WebGL is missing, the figure returns to the capture. See [`ModelViewport.tsx`](components/ModelViewport.tsx) and [`FigureMedia.tsx`](components/FigureMedia.tsx).

**One file holds all the content.** [`lib/data.ts`](lib/data.ts) feeds the front page, the work page (`/work`), the static page of each featured project (`/work/[id]`), the metadata and the share images, which are drawn at build time in [`lib/og.tsx`](lib/og.tsx). Adding a project means adding one entry and one capture.

## Run it

```bash
npm install
npm run dev
```

Then open http://localhost:3000. `npm run build`, `npm run lint` and `npx tsc --noEmit` should all pass.
