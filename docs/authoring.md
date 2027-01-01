# Running and extending the atlas

[Open the atlas](http://127.0.0.1:4731/?atlas) · [Visitor guide](../README.md) · [Architecture](architecture.md) · [Credits](credits.md)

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

The atlas ships with seven saved readings. They work as soon as you build. To prepare **all** readings for a Mac and its Wi-Fi guide, install `uv` and `curl` and run these commands once from the project root.

```sh
npm run narrator:install
npm run narrator:prepare
npm run build
```

The installer checks the Kokoro model and voices in `.cache/kokoro`. Allow several hours for the first recording session and about 3 GB of disk space for the tools and library. If interrupted, rerun `npm run narrator:prepare`. Completed clips are reused. The previous index stays in service until every clip in the new one has passed validation.

**After an edit**, run `npm run build` or reopen **Share Character Guide**. On a Mac with the model and an existing library, both refresh changed readings before serving the new edition. A change to a sentence or a [pronunciation](../tools/narrator/pronunciation.json) replaces only affected clips and updates the cue times on every page that uses them. Changing the [voice recipe](../tools/narrator/wizard.py) can require a full recording run. To build without recording, use `ATLAS_VOICE=off npm run build`. A stale reading is unavailable until you refresh it.

**For playback**, keep `recordings/archivist/index.json` together with its `clips/` directory. You can copy this whole folder to another atlas installation without installing Kokoro there. The desktop and Wi-Fi servers read it without generating, replacing or evicting audio. Refresh open pages after publishing. Keep this folder and the model out of Git and static deployments.

**To update a featured story**, prepare the library, install FFmpeg and run `npm run narrator:record`. It assembles changed tracks from saved clips. Listen to the previews in `.cache/archivist-preview`, then run `npm run narrator:record -- --publish` to update the tracks and captions. Rebuild and run `node tools/export-guide.mjs`. The static build carries both Welcome tracks, Gandalf’s profile and four lore stories. The single-file guide embeds its own Welcome and the other five readings. Other pages remain readable and show **Text only**.

**To verify**, run `npm test` and, after building, `npm run test:narration` for playback controls, the offline guide, the static site and a stale final caption in Chrome and WebKit. With the full library available, `npm run test:kokoro` checks saved playback and decoded sound with synthesis disabled. Pass a running Wi-Fi address to `node tests/kokoro.browser.mjs` to include the illustrated map and journey stops.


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
npm run test:narration
npm run test:browser
npm run test:music
npm run test:tour
```

The browser checks use a separate server and temporary profile. Chrome is the default. The music test requires the imported recordings. For the additional WebKit mobile check install the Playwright WebKit binary and run `npm run test:music -- --webkit`. The player tests measure an internal audio signal and send silence to the computer's output.

Rebuild the geographic data with `npm run prepare:world`. Refit roads after changing the road controls with `npm run prepare:roads`. Regenerate the optional Earth outline layer with `npm run prepare:earth`. The prepared vectors are already included. To refresh place previews, run the development server and use `npm run thumbnails` or pass selected IDs, such as `npm run thumbnails -- hobbiton view-mill`. These are captures from the actual WebGL viewer.
