# K2 SE Browser Slicer

A local-first slicer and simple CAD workspace for the Creality K2 SE. Create a basic part or upload an STL/3MF, arrange it on the printer plate, choose PLA settings, slice, inspect the layers, and download G-code without installing a desktop slicer.

**Use it online:** [mailtojaykanchan-del.github.io/k2-se-browser-slicer](https://mailtojaykanchan-del.github.io/k2-se-browser-slicer/)

Real slicing is performed in the browser by the open-source Kiri:Moto engine. Model data stays in the browser and is not uploaded to a slicing service. The engine, worker, and WebAssembly helper are bundled with this project, so slicing has no runtime dependency on Grid.Space or another remote service.

## K2 SE Profile

- Build volume: `220 x 215 x 245 mm`
- Filament: `1.75 mm`
- Nozzle: `0.4 mm`
- Nozzle maximum: `300 C`
- Bed maximum: `100 C`
- G-code flavor: generic Klipper-style, single filament
- CFS: not used

The generated start and end G-code is deliberately generic. Compare the first output with a known-good Creality K2 SE profile and run a small supervised test print before relying on it for long jobs.

## Run Locally

Requirements: Node.js 22.13 or newer and pnpm. No desktop slicer is required.

```bash
corepack enable
pnpm install
pnpm dev
```

Open `http://127.0.0.1:5173`.

## Production Build

```bash
pnpm build
pnpm start
```

Open `http://127.0.0.1:8787`.

The production Node server only serves the built web app. Browser slicing does not require the optional native slicing API.

## Deploy Online

The browser engine makes the main app deployable as a static site. Build with `pnpm build`, then publish the `dist` directory to Cloudflare Pages, Netlify, Vercel, or another static host. This project also includes a Sites deployment build through `pnpm build:site`.

### GitHub Pages

The repository includes `.github/workflows/deploy-pages.yml`. For a public GitHub repository, open **Settings > Pages**, set the source to **GitHub Actions**, and run the workflow. Future pushes to `main` publish automatically. The Vite build uses relative URLs so the slicer engine, worker, and WebAssembly files work from a GitHub Pages project address.

Docker is also supported:

```bash
docker build -t k2-se-browser-slicer .
docker run --rm -p 8787:8787 k2-se-browser-slicer
```

The `dist` directory includes the slicing engine under `kiri/` and its WebAssembly helper under `wasm/`. Keep those paths together when deploying. Once the site itself is available, slicing does not require an internet connection.

## Features

- CAD mode with editable boxes, cylinders, spheres, cones, and tubes
- Quick CAD workspace with a built-in natural-language shape interpreter and no download or API key
- Connect touching or slightly overlapping solids into one movable, exportable, printable compound
- Delete portion: select a model, move or size the red cutting box, then apply the cut. Works in Prepare, CAD, and AI CAD. Cancel preserves the model; Undo last cut restores the previous geometry and CAD parts. Cut models can be exported as STL/3MF and must be sliced again.
- CAD STL export plus isometric, top, front, and right camera views
- Dedicated Convert workspace for local CAD-to-STL, CAD-to-3MF, STL-to-3MF, and 3MF-to-STL conversion
- STL upload and browser preview
- 3MF upload and preview when its geometry can be parsed
- Orbit, pan, and zoom
- Move, rotate, scale, center, lay-flat, reset, duplicate, delete, and auto-arrange
- Model dimensions and K2 SE plate/height validation
- PLA layer height, walls, top/bottom layers, infill, supports, brim/skirt, temperatures, speeds, nozzle, filament diameter, and flow
- Real browser-based slicing with no installed slicer
- Parsed layer preview, print-time estimate, and filament estimate
- Local G-code download

## Optional Native Backend

The original PrusaSlicer/SuperSlicer wrapper remains available for development or server-side workflows. Run `pnpm dev:full` and set `PRUSASLICER_BIN` only if you explicitly want that optional API. The browser UI does not require it.

Kiri:Moto is an open-source Grid.Space project distributed under the MIT license. The bundled license is in `public/kiri/LICENSE.md`. See the [Kiri:Moto documentation](https://docs.grid.space/kiri-moto/) and [GridSpace/grid-apps repository](https://github.com/GridSpace/grid-apps).

AI CAD uses Puter.js cloud AI without a developer API key. It validates the returned primitive assembly and retries up to three times before using the built-in Quick CAD interpreter as an offline fallback. Puter's user-pays service may request user sign-in, and AI prompts are sent to Puter.
Detailed organic prompts use the anonymous three.ws text-to-3D REST service through Puter's network proxy and import the resulting GLB mesh. Generated GLBs are stored at public CDN URLs, and both services process request data. Puter may request sign-in. The free generation service is externally operated, rate-limited, and may be unavailable.
Multi-part AI plans must fit the K2 SE volume and form one touching assembly; accepted parts are automatically connected into one model.
Plans without explicit dimensions are automatically centered, grounded, and limited to a 100 mm maximum span before preview.

Quick CAD interprets common shape names and dimensions entirely in the page. It supports boxes, cylinders, spheres, cones, tubes, a printable basketball with raised seams, and an open strut-lattice airless ball. Cloud AI can approximate more requests with multi-part assemblies, but neither mode can guarantee arbitrary freeform meshes or accurate likenesses.
Nameplate prompts go through cloud AI first using the real text primitive. The deterministic fitted-nameplate builder is retained only as a fallback when cloud AI is unavailable or repeatedly returns an invalid plan.
The text extractor accepts common phrasing and the frequent `sais` misspelling.
Generating again automatically replaces the previous Quick CAD result without deleting uploaded models or manually created CAD parts.
