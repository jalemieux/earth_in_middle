# Running and extending the atlas

[Open the atlas](http://127.0.0.1:4731/) · [Visitor guide](../README.md) · [Architecture](architecture.md) · [Credits](credits.md)

## First launch

On the configured Mac, double-click **Open Middle-earth.command**. It starts a loopback-only server on port 4731. The launcher checks the compiled pages and the tile set on each launch. Local logs go to `.cache/production.log`.

For a fresh checkout, install Node.js 22.13 or newer, npm and [uv](https://docs.astral.sh/uv/). The initial terrain build downloads a roughly 731 MiB verified source archive. Allow several GB for the archive, temporary elevation grids, Python packages and generated tiles. The launcher installs dependencies and prepares missing files. To perform those steps in a shell, run the following in the project directory.

```sh
npm ci
npm run prepare:world
npm run build
npm run open
```

After preparation, the dataset, textures, fonts, outlines, optional music and local planner work offline. The development command is `npm run dev` on port 5198. For a foreground production server run `npm start` after a build. To use another port set `ATLAS_PORT`. A different origin has its own saved preferences.

## The Archivist

The local and Wi-Fi servers can read a page aloud with Kokoro. On a fresh checkout with `uv` and `curl` installed, run the following once. The second command is optional and caches the opening lines for faster starts.

```sh
npm run narrator:install
npm run narrator:warm
```

The installer sets up a private Python environment and checks the downloaded model and voices under `.cache/kokoro`. Allow about 0.5 GB plus a speech cache that the server periodically trims to 256 MiB. After setup, narration works without internet access. Refresh the page and choose **Read to me**. Use `ATLAS_VOICE=off npm start` to run a server with just the saved recordings and device voices.

The [server](../tools/narrator/server.mjs) accepts known page IDs and sentence numbers. It resolves the [reading text](../tools/narrator/pages.ts) itself and checks that the browser has the same revision. It starts a local speech process as needed and releases it after 90 seconds of inactivity. Restart running servers after editing the text, [pronunciations](../tools/narrator/pronunciation.json) or [voice](../tools/narrator/wizard.py).

To refresh the featured readings, install FFmpeg and run `npm run narrator:record`. Listen to the previews in `.cache/kokoro/recordings`. Run `npm run narrator:record -- --publish` to copy the audio and cue times into the project. Rebuild with `npm run build` and `node tools/export-guide.mjs`. When a page changes, the reader skips any saved recording with different text.

Run `npm run test:narration` after a build to check the recordings, offline guide, device voice fallback and reading controls in Chrome and WebKit. With Kokoro installed, `npm run test:kokoro` also checks on-demand speech, including the decoded audio signal. Supply the current Wi-Fi URL to `node tests/kokoro.browser.mjs` to include the illustrated map and journey stops.

## Soundtrack

The player is optional. The score uses the seven supplied movies. The source directory can be anywhere on the machine. To reimport, install FFmpeg with ffprobe and run the following command, substituting the folder containing the movies.

```sh
npm run soundtrack -- "$HOME/Downloads"
```

The expected filenames are the titles in [soundtrack.json](../data/soundtrack.json) followed by `.mov`. The importer copies the first AAC stream without transcoding, removes container metadata, measures integrated loudness and peak, and records playback gain. The locally served M4A files stay under `.cache/soundtrack`. They are excluded from source control, the site build and the landscape exporter. Reload the viewer to pick up the new tracks.

A click or **P** starts playback. Opening [the music player](http://127.0.0.1:4731/?music) alone stays silent. In Follow map mode the camera, active place or traveling marker chooses the theme. After a track ends the player rotates through related recordings. A manual choice starts the full playlist in order. See [the geography mapping](../src/audio/regions.ts) to change these choices.

**Ambient sounds** is optional. It loads local effects only when enabled and in hearing range. The [listener model](../src/audio/landscape.ts) uses camera heading, surface height, nearby rooms, waterways and time of day. The [mixer](../src/audio/ambience.ts) positions these sounds and shares the music output. The six loops ship under `public/ambience`. To prepare replacements from stereo 16-bit WAV recordings in `.cache/location-audio/<name>/`, use `uv run tools/ambience.py` with FFmpeg installed. Rebuilding the atlas does not require the original sound effects.

For **Footsteps while walking**, the four `step-*.wav` files in that folder each contain six half-second contacts. The replacement takes belong in `.cache/location-audio/{stone,wood,grass,trail}-step/`. Edit the onset times in [footsteps.py](../tools/footsteps.py) for the new recordings before running `uv run tools/footsteps.py`. The player loads each surface once on first use during a walk.

**Scenic tour** uses [local camera paths](../src/view/scenery.ts) timed to the seven tracks. With the development server running, `npm run thumbnails -- --tour` captures the midpoint of each scene for the picker. Rebuild after updating the thumbnails. Playback time includes the transitions between consecutive tracks. The optional `npm run test:tour` plays the entire programme on a separate origin with silent output. Allow about 21 minutes. It samples each recording before the silent output, checks the camera sequence and verifies the original route on return. Use `npm run test:tour -- --webkit` for the same run in a phone-sized WebKit window.

## Generate a region

**Add detail** works with no prompt. **Finish this area** builds the remaining passes in one preview. Geographic constraints and the existing plan guide each pass. Additions appear in a live preview. Use **Before** and **After** at the same location. Keep changes saves to browser storage and **Explore → Regions** can restore the original. Changes remain local until you explicitly export and import a region.

For automated work, these shell commands create new files and leave saved browser data untouched. Output paths must be unused.

```sh
npm run refine -- rivendell --out exports/valley.json
npm run refine -- --region exports/valley.json --passes 2 --out exports/valley-3.json
npm run export -- --region exports/valley-3.json --out exports/valley-scene
```

A region has up to three detail passes. Use `--rules-only` for deterministic choices without the optional model. Use `--radius 20` for a 20 km influence radius. A custom coordinate uses the x,z form in kilometres, such as `1031.4,1912.8`. The radius controls the terrain blending area. Dense architecture and props concentrate around the site and its streets.

For the optional local text planner, place `llama-completion` on the launcher's PATH and run `sh tools/fetch-planner.sh` to fetch and check the pinned Qwen weights. The status endpoint reports planner availability. Model proposals have fixed fields. The application validates each choice. The UI and automatic CLI fall back to geographic rules on failure. The CLI also accepts `--request` for authors who specifically want to change a layout or motif. This custom mode requires the model and can change the street plan.

The region JSON records the seed, culture, detail sequence and model version. The review compares 32 radial directions on and just inside and outside the boundary, checks feature spacing and reports nearby streets and source notes. The review is a sample-based check. Read the source notes and inspect the scene for visual and lore issues before adopting it. To apply a file, open **Explore → Regions → Import** and preview it.

## Build and review a region automatically

Run a complete build from the project root. This requires Chrome or another installed Chromium channel and the Playwright package included in the development setup.

```sh
npm run build
npm run develop:region -- hobbiton --passes 3 --out exports/shire-review
```

Open `exports/shire-review/review.html`. Drag across the paired views, then choose **Preview in the atlas** for the whole result or **Explore pass** for an intermediate version. **Keep changes** writes to the local browser only. Links point to the standard local launcher port 4731. **Download region file** saves a portable plan for import on another instance.

The command reads the same reference notes and elevation samples as the interactive planner. It runs the requested passes, checks the boundary and feature spacing, and captures paired views with motion and residents disabled on a separate temporary browser origin. It verifies a visible change on each pass, the dimensions of the terrain and masks, and the GLB with the Khronos validator. These checks can detect missing output and geometry errors. The comparison remains important for visual and lore review.

The output appears only after validation, in a new directory. `review.json` keeps the stages, use of the local model and image measurements. The standard region, terrain, mask and model files are alongside it. Choose one to three passes, or continue a prior file with `--region` and the number of additional passes. Use `--rules-only` to skip the language model. The same `--width` and `--side` options as the landscape exporter control the baked crop.

## Export terrain and buildings

```sh
npm run export -- hobbiton --width 2.016 --side 1009 --out exports/hobbiton
npm run export -- minas-tirith --width 12 --side 2017 --terrain-only --out exports/pelennor
```

Set the square width in kilometres from 0.1 to 150. Available side lengths are 505, 1009, 2017 and 4033. Repeat `--region` to supply multiple different overlays. The browser's **Download 3D landscape** exports the central 2.016 km at 2 m spacing, including the active overlay. Larger windows can include complete nearby site models, even if parts of a site extend beyond the crop.

| Output | Contents |
| --- | --- |
| manifest.json | Origin, height datum, window, units, mask descriptions, attribution and landscape scale |
| height.r16 | Unsigned little-endian height samples in row-major order |
| roads.r8, rivers.r8, trees.r8, crops.r8 | Single-channel 8-bit masks |
| sites.json, farms.json, vectors.json | Local plans, resident rosters, work posts, streets, farm parcels and world-space vectors |
| structures.glb | Static textured structures if requested and present |
| region.json or regions.json | Settings for supplied overlays |
| README.txt | Coordinate and import notes specific to the crop |

For Unreal Landscape, import `height.r16` at the recorded resolution. Use `manifest.unreal.scaleXY` for both horizontal scale values and `scaleZ` for vertical scale. The recorded datum uses Z = 0. The sample height in metres relative to that datum is `(raw - 32768) × scaleZ / 12800`. Rows go north to south, columns west to east. Import the GLB as a scene with its origin at the horizontal centre of the crop. In the source glTF coordinate system, X is east, Y is up and Z is south. Check orientation against a known road or landmark after the importer's axis conversion.

See the [Landscape technical guide](https://dev.epicgames.com/documentation/en-us/unreal-engine/landscape-technical-guide-in-unreal-engine), [heightmap import documentation](https://dev.epicgames.com/documentation/en-us/unreal-engine/importing-and-exporting-landscape-heightmaps-in-unreal-engine) and [glTF importing](https://dev.epicgames.com/documentation/en-us/unreal-engine/importing-gltf-files-into-unreal-engine). The automated tests check the height conversion and GLB structure. Native Unreal Editor import has not been exercised on this Mac. Runtime lighting, trees, weather effects, residents and animated water require a renderer.

## Edit the lore

See [Adding or revising a reading](lore.md#adding-or-revising-a-reading) for article links, family records, book references and export checks.

## Verification

```sh
npm test
npm run test:terrain
npm run build
npm run test:lore
npm run test:browser
npm run test:music
npm run test:tour
```

The browser checks use a separate server and temporary profile. Chrome is the default. The music test requires the imported recordings. For the additional WebKit mobile check install the Playwright WebKit binary and run `npm run test:music -- --webkit`. The player tests measure an internal audio signal and send silence to the computer's output.

Rebuild the geographic data with `npm run prepare:world`. Refit roads after changing the road controls with `npm run prepare:roads`. Regenerate the optional Earth outline layer with `npm run prepare:earth`. The prepared vectors are already included. To refresh place previews, run the development server and use `npm run thumbnails` or pass selected IDs, such as `npm run thumbnails -- hobbiton view-mill`. These are captures from the actual WebGL viewer.
