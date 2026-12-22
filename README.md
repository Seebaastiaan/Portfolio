# Sebastian Jara — Portfolio

My frontend portfolio, in two parts. The front page is a room at night where the visitor is the interviewer: sit down, look around, and each old television plays a project's real interface. `/work` is the same content as a single engineering drawing, for anyone in a hurry.

**Live:** https://portfolio-sebas-jara24.vercel.app

![The interview room: a desk with a folder and a tape recorder, facing five old televisions that show the projects](docs/cover.jpg)

## Stack

Next.js 16 (App Router, fully static), React 19, TypeScript, Tailwind CSS 4, three.js with React Three Fiber. The room was built and lit in Blender.

## Decisions worth a look

**The room is a picture, the interface is HTML.** Every object you can use is a real `<button>` placed over the canvas each frame, so the keyboard, screen readers and the browser's own focus work as on any page. All text is in the DOM. See [`Inside.tsx`](components/room/Inside.tsx).

**The mouse works as in a first-person game.** The room holds the pointer, reads raw movement without the system's acceleration, and turns 0.022° per step times the visitor's sensitivity, the scale many shooters use. Esc brings the cursor back with a pause menu. Where the browser refuses the pointer, dragging looks around and every object can still be clicked. See [`pointer.ts`](components/room/pointer.ts) and [`camera.ts`](components/room/camera.ts).

**The room never stands in the way.** The cover is plain HTML and works before any 3D is downloaded. Without WebGL, with reduced motion, with data saver on, or if the room takes more than 8 seconds, the page puts [`/work`](https://portfolio-sebas-jara24.vercel.app/work) first. The résumé link is visible in every view.

**The light is baked, the screens are not.** Blender computes the lamp, the window and the glow of each television once. The browser only adds them up, so a frame takes 15 draw calls, and a television lights the desk when it turns on. The scene stops drawing when nothing moves. See [`materials.ts`](components/room/materials.ts), and [`art/room`](art/room) to rebuild it.

**WebGL contexts live only while they are needed.** Browsers cap how many WebGL contexts a page can hold. three.js is downloaded the first time someone switches a figure to `Model`. From then on, an `IntersectionObserver` creates the context when that figure comes near the screen and destroys it, canvas included, when it leaves. The model's angle is remembered, so it comes back as it was left. If WebGL is missing, the figure returns to the capture. See [`ModelViewport.tsx`](components/ModelViewport.tsx) and [`FigureMedia.tsx`](components/FigureMedia.tsx).

**One file holds all the content.** [`lib/data.ts`](lib/data.ts) feeds the room, its terminal, the work page (`/work`), the static page of each featured project (`/work/[id]`), the metadata and the share images, which are drawn at build time in [`lib/og.tsx`](lib/og.tsx). Adding a project means adding one entry and one capture.

## Run it

```bash
npm install
npm run dev
```

Then open http://localhost:3000. `npm run build`, `npm run lint` and `npx tsc --noEmit` should all pass.

## Credits

The room uses CC0 models and materials from Poly Haven. The full list is in [CREDITS.md](CREDITS.md).
