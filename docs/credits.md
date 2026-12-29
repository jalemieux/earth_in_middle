# World data and credits

This is an independent fan interpretation of the world created by J. R. R. Tolkien. Geographic names, setting and lore remain associated with their original rights holders. The atlas does not claim official status, and third-party data licences apply only to their respective material.

## Lore and reading notes

The [library](lore.md) offers original summaries and interpretations of J. R. R. Tolkien’s work. Entry references identify books, chapters, appendices, maps and selected letters. Christopher Tolkien edited *The Silmarillion*, *Unfinished Tales* and *The History of Middle-earth*. Supplementary references include *The Nature of Middle-earth*, edited by Carl F. Hostetter, John D. Rateliff’s *The History of The Hobbit* and Wayne G. Hammond and Christina Scull’s *The Lord of the Rings · A Reader’s Companion*.

[Tolkien Gateway](https://tolkiengateway.net/) was used to cross-check names, dates, family connections and references. Each reading links to further information there. The chapter notes are a reading aid. The library contains no scans or chapters from the books. Site and scenery reconstructions, routes between stops and atlas measurements are interpretations.

## Geography

- The height source is Pete Lewis’s [32K terrain released through Arda](https://github.com/bburns/Arda/releases/tag/dem-32k-source-v1), based on ME-DEM by monks and Redrobes. See [Arda credits and licensing](https://github.com/bburns/Arda#license) and [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). This project rescaled and regraded the height data, built shared-edge tiles, produced hillshade, and added procedural relief, hydrology, vegetation, architecture and local landforms.
- Geographic cross-checks used [ME-GIS](https://github.com/andrewheiss/ME-GIS), credited to monks, SeerBlue and Redrobes, and [Andrew Heiss’s scale discussion](https://www.andrewheiss.com/blog/2023/04/26/middle-earth-mapping-sf-r-gis/). The projected atlas places Hobbiton and Rivendell about 737 km apart in a straight line. Travel distances follow modeled routes.
- The real-world comparison layer uses [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) public-domain boundaries at [the pinned revision](https://github.com/nvkelso/natural-earth-vector/tree/ca96624a56bd078437bca8184e78163e5039ad19/geojson). The compiler simplifies the outlines, projects each one with [Lambert azimuthal equal-area](https://proj.org/en/stable/operations/projections/laea.html), then quantizes local offsets. Area is preserved during projection. Shape and linear distances have projection distortion. The default US and France choices represent the contiguous states plus DC and metropolitan France including Corsica. Separate options include distant territories.
- The atlas takes its book geography and travel sequence from *The Hobbit* and *The Lord of the Rings*, including Appendix B. Chronology and place checks include the Tolkien Gateway pages for [2941](https://tolkiengateway.net/wiki/Third_Age_2941), [2942](https://tolkiengateway.net/wiki/Third_Age_2942), [3018](https://tolkiengateway.net/wiki/Third_Age_3018), [3019](https://tolkiengateway.net/wiki/Third_Age_3019), [3021](https://tolkiengateway.net/wiki/Third_Age_3021), [the Elf-path](https://tolkiengateway.net/wiki/Elf-path) and [Dol Baran](https://tolkiengateway.net/wiki/Dol_Baran). See also the [local source notes](../data/references.json). Intermediate positions and detailed scene designs are interpretations.

The western approach to Minas Tirith draws on the descriptions of [Fen Hollen](https://tolkiengateway.net/wiki/Fen_Hollen), [Rath Dínen](https://tolkiengateway.net/wiki/Rath_D%C3%ADnen) and the [city](https://tolkiengateway.net/wiki/Minas_Tirith). The atlas opens the gate for visitors. The street length, slope and buildings are interpretations. References for [the Front Gate of Erebor](https://tolkiengateway.net/wiki/Front_Gate), [the Great Chamber](https://tolkiengateway.net/wiki/Great_Chamber_of_Thr%C3%B3r), [Caras Galadhon](https://tolkiengateway.net/wiki/Caras_Galadhon), [the Black Gate](https://tolkiengateway.net/wiki/Morannon) and [the towers](https://tolkiengateway.net/wiki/Towers_of_the_Teeth) inform the local plans.

## Materials

Surface imagery and normal maps come from [Poly Haven](https://polyhaven.com/license) under CC0. The atlas uses resized, compressed copies. Place previews and the images in the visitor guide are captures of the local viewer.

| Material | Artists |
| --- | --- |
| [Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock) | Rob Tuytel |
| [Bark Willow](https://polyhaven.com/a/bark_willow) | Dario Barresi, Dimitrios Savva |
| [Brown Mud Dry](https://polyhaven.com/a/brown_mud_dry) | Rob Tuytel |
| [Byzantine Stone Wall](https://polyhaven.com/a/byzantine_stone_wall) | Dimitrios Savva |
| [Dark Rock 02](https://polyhaven.com/a/dark_rock_02) | Amal Kumar |
| [Grass Ground](https://polyhaven.com/a/grass_ground) | Charlotte Baglioni |
| [Grassy Cobblestone](https://polyhaven.com/a/grassy_cobblestone) | Dario Barresi, Charlotte Baglioni |
| [Leafy Grass](https://polyhaven.com/a/leafy_grass) | Charlotte Baglioni |
| [Medieval Wood](https://polyhaven.com/a/medieval_wood) | Rob Tuytel |
| [Mossy Stone Wall](https://polyhaven.com/a/mossy_stone_wall) | Amal Kumar |
| [Oak Wood Planks](https://polyhaven.com/a/oak_wood_planks) | Dimitrios Savva |
| [Reed Roof 03](https://polyhaven.com/a/reed_roof_03) | Rob Tuytel |
| [Rocky Terrain 02](https://polyhaven.com/a/rocky_terrain_02) | Amal Kumar |
| [Roof Slates 02](https://polyhaven.com/a/roof_slates_02) | Rob Tuytel |
| [Snow 02](https://polyhaven.com/a/snow_02) | Rob Tuytel |

## Audio and software

- The portable and Wi-Fi library builds use [fflate](https://github.com/101arrowz/fflate) for decompression. Both include its MIT licence.
- The seven music tracks are the audio streams of the project owner’s supplied movies. The player applies volume and transitions at runtime. The recordings are private local inputs. Their use in this atlas grants no redistribution rights.
- The Archivist is an original synthetic storyteller. The Mac generates speech and the bundled readings with [Hexgrad’s Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) via [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx). The [voice recipe](../tools/narrator/wizard.py) blends the [Kokoro voices](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md) Lewis, Santa and Michael with British English pronunciation. The [name pronunciations](../tools/narrator/pronunciation.json) are approximations informed by the books and [Tolkien Gateway’s language notes](https://tolkiengateway.net/wiki/Elven_tongues).
- OpenAI Sound generated six separate environmental effects for the atlas. The [preparation script](../tools/ambience.py) trims them, filters low rumble, evens the loudest fire transients and joins the loop ends. No music is mixed into these effects.
- OpenAI Sound supplied four more recordings of footsteps on grass, dirt, stone and wood. The [footstep editor](../tools/footsteps.py) cuts six contacts from each take and evens their levels before playback.
- The optional planner uses the [Qwen3-1.7B model](https://huggingface.co/Qwen/Qwen3-1.7B) via [Unsloth’s GGUF conversion](https://huggingface.co/unsloth/Qwen3-1.7B-GGUF) with [llama.cpp](https://github.com/ggml-org/llama.cpp).
- Runtime dependencies include Three.js, D3 Interpolate, Lucide and Fontsource distributions of Inter, Cinzel and EB Garamond. Versions are in [the lockfile](../package-lock.json). Package licences accompany installed dependencies. See [character art credits](character-art.md) for the separate guide.
