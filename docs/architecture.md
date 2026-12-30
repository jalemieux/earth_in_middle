# Atlas architecture

[Visitor guide](../README.md) · [Setup and export](authoring.md) · [Credits](credits.md)

## Components

**The canonical world** lives in [data](../data) and [src/world](../src/world). `world.json` defines the frame, seed and height pyramid. X increases east, Z increases south and a unit is one kilometre. Elevations are metres. Inside a site, distances and heights are metres relative to its anchor. Bearings and building rotations are radians. Viewpoint metadata explicitly stores angles in degrees.

**World** accepts an asynchronous tile reader. The browser fetches same-origin decompressed data. Node reads and inflates the same files locally. The loader deduplicates pending requests, retains the overview and trims less recent tiles. A snapshot shares loaded immutable arrays and replaces the overlay set independently.

**Plans** encode streets, crossings, quays, fields, buildings, doors and landmarks. Surface and collision functions describe what can be walked on. Geography, routing, population and export can be evaluated without creating a canvas. The browser renderer and the GLB exporter use one procedural structure builder.

**Navigation and presentation** live in [src/view](../src/view) and [src/ui](../src/ui). The viewer uses an orthographic overhead map and a perspective camera for tilted views, flight and walking. Adaptive terrain meshes sample the shared model. Near a site, the renderer adds instanced architecture, vegetation, surface materials, local light and water effects. Screen annotations, planned directions and book overlays have separate state. The local soundtrack is an optional [audio](../src/audio) module.

**The local server** serves built assets, generated elevation tiles and optional audio from separate roots. It binds to loopback. The optional planner accepts constrained inputs. The landscape download runs the Node exporter in a child process. Browser preferences are stored locally.

**Narration** is prepared when the author builds a new edition. The [catalogue](../tools/narrator/pages.ts) enumerates the possible readings, including ordered comparisons and family paths. The [authoring tools](../tools/narrator/library.mjs) share clips by spoken text, voice recipe and relevant pronunciation entries. They preserve the printed captions separately. After verifying the clips, the authoring command replaces the complete page index in a single rename. Existing sessions can finish with the earlier clips.

The desktop and Wi-Fi [servers](../tools/narrator/server.mjs) read the same published index. They return cue sheets for known pages and verify the requested audio against the saved digest. The [reader](../src/guide/recordings.ts) compares every caption and cue to the current page before offering the recording. The [player](../src/guide/playback.ts) uses either a bundled track or saved clips. Missing or out-of-date readings leave the text available. Neither server nor browser generates speech. The static site ships seven tracks, including two editions of Welcome. The standalone HTML embeds the six it uses and makes no network requests. See [The Archivist setup](authoring.md#the-archivist).

**The lore library** joins the records in [data/lore](../data/lore) to the atlas and guide by stable ID. [The index](../src/lore/library.ts) resolves inline references, return links and sources without a rendering engine. [The reader](../src/lore/reader.ts) uses the same text for the 3D atlas, illustrated guide and portable file. [The reader guide](lore.md) explains the format and the limits of the material.

## Flows

### From a place to its story

1. A place, journey stop or character opens a reading above the current view. The reader keeps the original address, pauses travel and restores the earlier view on close.
2. [Geographic links](../src/lore/geography.ts) group places with their approaches. Road and river distances follow the atlas lines. Journey stops retain the chronology and distances of their own route.
3. The [family graph](../src/lore/kinship.ts) builds relationships from recorded households. A path can cross marriages or a gap in the record. Cousin calculations use only continuous, explicitly recorded parentage.
4. The guide exporter compresses the JSON at build time. Search, family relationships and chapter lookups run on the device. The offline edition contains its own images, while the Wi-Fi edition fetches pictures as needed.

### From terrain archive to walking surface

1. `tools/terrain.py` checks the pinned archive, remaps raw values, and writes three levels of shared-edge, delta-coded, gzip-compressed signed elevation tiles. The finest has 32,256 cells per side. `tools/relief.py` produces the overview relief and intermediate environment maps.
2. `World.sampler` composes basin geometry, patches, climate-sensitive relief, local formations, river corridors and settlement foundations. Patches blend toward zero at their boundaries.
3. `planSite` clips the canonical road network into local lanes, generates the district from a seed and reserves its approaches. Farm parcels and yards use stable cells. The same seed and world version reproduce the same site.
4. The live terrain and exporter request windows of the model. Where a bridge, pier, staircase or ramp rises above ground, `deck` supplies the walking surface. Flight and map picking take that rise into account.

### From two pins to a visible path

1. Locations resolve to walkable entrances, crossing points or named banks. Raw pins can be projected to nearby entrances. A structured route is represented in the URL.
2. A worker fits a graph of split road edges, passages, ferries and local lanes to an adaptive terrain grid. Edge costs include grade and vegetation. Water, structures and cut edges restrict traversal. The same calculation can run locally if workers are unavailable.
3. The polyline becomes travel sections with cumulative distance, climb, descent and estimated time. A route may cross the same location twice. Along-route projection uses recent progress to distinguish repeated sections.
4. At map scale the overlay draws the curve, pins, direction arrows and off-road dashes. On foot a depth-tested ribbon follows the ground and decks. Closing the editor leaves the route active. Clearing its badge removes it.
5. Auto-walk advances in steps no longer than 32 cm, checks obstacles, looks into the next bend and follows the local grade. Manual movement cancels it. The optional score follows the traveling marker even when the panel offsets the camera.

### From the listener to the speakers

1. [regions.ts](../src/audio/regions.ts) resolves the location, camera scale or selected journey point to a theme. [player.ts](../src/audio/player.ts) waits for a stable region and overlaps two Web Audio sources. A shared gain controls the recording and environmental effects. An active tab announces playback to the other atlas tabs.
2. [landscape.ts](../src/audio/landscape.ts) computes local sources from geography, heading, interiors and daylight. [ambience.ts](../src/audio/ambience.ts) caches decoded loops and eases their gain and stereo position separately.
3. [footsteps.ts](../src/audio/footsteps.ts) measures displacement while walking and plays one of six short contacts for each material. The same plans that support the walking camera define the footprints of bridges, piers, floors and elevated walks. The gait resets on teleport, pause, a hidden tab and mode changes.
4. [scenery.ts](../src/view/scenery.ts) defines camera moves in metres relative to place anchors. The tour looks up a shot from the current track and playback time. Pausing, seeking and skipping therefore move the view with the soundtrack. The [scene picker](../src/ui/scene-picker.ts) uses the same chapter durations to jump to a shot. Each scene has a unique bookmark key. Closing the tour restores the saved camera and playback session. Choosing **Explore here** transfers the current camera, time of day and live recording to manual navigation. Any existing Directions path stays available.

### From a settlement to a resident

1. [community.ts](../src/world/community.ts) builds a connected network of work posts and streets, with walkable routes between them. [life.ts](../src/world/life.ts) schedules trips, reserves goods, keeps local stocks and chooses shifts from time of day and individual needs.
2. [population.ts](../src/view/population.ts) projects current activities into the scene. It saves a snapshot every 32 seconds and when leaving a district. The key includes a neighbourhood signature so a different plan has its own state. Catch-up on re-entry is bounded to 1,800 seconds. The browser owns the saved simulation.
3. The region export contains the starting population and street network in `sites.json`. Each visitor's evolving state stays in their browser.

### From one click to an exported region

1. `research` collects local terrain, nearby places and roads, the culture and curated reference notes. `allowedThemes` limits detail choices. A local model can suggest one theme from the eligible list.
2. `automaticDetail` retains the anchor, protected features, seed, streets and buildings. It appends one pass, up to three passes. `details` replays them in order and reserves occupied sites. Earlier placements remain stable.
3. A validation snapshot compares perimeter samples with the unmodified world. The reviewer checks feature clearance and reports warnings. A camera search aims at actual additions while accounting for terrain, bridge decks, buildings and the visible panel.
4. Before and After replace overlays at an unchanged viewpoint. Discard restores the saved set. Keep changes writes browser storage. Import validates world and version, bounds, identity, culture and settings.
5. `tools/export.ts` bakes the same model into a relative heightfield, masks and JSON plans. `tools/glb.ts` expands instanced geometry into standard glTF primitives, assigning texture coordinates and transforming normals.

## Patterns for extending the model

- **A new settlement** needs a stable ID and anchor in `places.json`. Declare its culture and optional approach. Add its long-range control roads, local approaches, water reaches and reference notes. Use `refinements.json` for baseline density. Name views in `viewpoints.json`.
- **A new landmark** should expose its walkable shape in `src/world`. Derive its mesh, step heights and road geometry from that same definition. The seven-gate street in `citadel.ts` and the spiral in `orodruin.ts` are examples.
- **A new renderer** can use the region exporter, or implement the same projected frame, height decoding and plan semantics. Keep placement decisions out of shaders and camera-dependent drawing code.
- **A new regression** should test the model under Node, then the visible result on a temporary browser origin. Confirm both the geometry and the interaction. The browser route test counts coloured pixels before and after closing Directions.
