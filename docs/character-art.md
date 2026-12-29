# Illustration notes for the character guide

The guide uses 36 portraits, one welcome landscape, three featured character panoramas, six scene paintings and 24 additional landscape paintings. The built-in OpenAI image generation tool produced the illustrations. The guide uses WebP throughout. Images generated in sets were separated and trimmed before encoding. The prompt blocks below record the wording used for the finished artwork. For sets of pictures, concatenate the shared prompt and the individual block, separated by a newline.

## Welcome landscape

[A Walk Home to Hobbiton](../public/guide/welcome.webp) shows the lane from the watermill to a round green door. The dark oak frames the title on desktop. On narrow screens the mill falls mostly out of view, but the door remains visible. The heading, buttons and Wi-Fi code are separate page elements.

The built-in OpenAI image generation tool produced a single opaque 1983 × 793 PNG without a reference image. The watermill appears farther left than the prompt requested. The WebP keeps the full canvas, encoded with Sharp at quality 84 and effort 6.

```text
Original finished book frontispiece, one very wide 2.5:1 panorama (2000 x 800), full bleed. The Shire, a walk home to Hobbiton in early September. Enchantingly specific English rural pen and transparent watercolour on warm ivory rag paper. Delicate broken dark umber nib lines, economical parallel hatching, rhythmic scallops of copses and furrows, clean open luminous washes, visible reserved paper, beautifully designed flat shapes, a slightly elevated almost maplike view with distances stacked up the page. A master illustrator's confident handmade drawing. Restrained sage, rich moss, straw ochre, smoky blue and burnt sienna. Soft clear daylight. Compose very deliberately: the LEFT 38 percent is deep quiet low contrast blue-green shadow inside a great gnarled oak and hazel hedge, leafy canopy reaching in along top. Open out onto light at centre. Everything important is within the right half, middle height. At 73 percent across, halfway down the page, a very distinct large round bottle-green plank door with central brass knob, round deeply recessed windows in cream plaster and brick set INTO a rolling grassy bank, turf continuous with pasture above it, brick chimneys with a thread of blue smoke. A low paling gate, beans on long poles, cabbages, a wheelbarrow and washing drying on a line. Nearby a second smaller burrow. A rutted pale lane curves up from lower centre right between clipped thorn hedges to the door then curls down left over a little humpback stone bridge to a warm red tile roof watermill with a clearly visible wooden waterwheel on a narrow winding stream at x=53%, y=48%. Beyond it patchwork strips of harvested fields with stooks, orchards, one single distant soft rounded hill crowned by a small stand of trees against a pale sky and long curling cream clouds. A few red apples on a branch at far right. Quiet, intimate, readable from afar, details reward a closer look. No mountains, windmill, film styling, realism, oil impasto, digital gloss, sunbeams, lettering, symbols, borders, panels or watermark.
```

## Three featured character panoramas

Gandalf was the first painting. His panorama set the visual direction for the rest of the guide. The portraits of Gandalf, Smaug and Éowyn are crops of their own opening paintings.

### Gandalf

[gandalf.webp](../public/guide/spots/gandalf.webp) · [portrait](../public/guide/portraits/gandalf.webp)

```text
Use case: illustration-story. Create one gorgeous edge-to-edge WIDE PANORAMIC painted illustration, 3:1 aspect ratio landscape, for the opening spread of an illustrated children's field guide to the book characters of Middle-earth. No text, NO TYPE of any sort, no borders, no panels, no graphic overlays. A spectacular character-focused portrait IN a landscape, an inviting adventure for an 8 year old.
The focal point, placed at exactly 69 percent across the canvas, is Gandalf the Grey from the books, reimagined as an original, beautifully designed storybook illustration, not any actor. Large close waist-up, kind, wise, lively eyes looking left towards the reader, smiling just a little under bristling eyebrows and a big windblown long silver beard, striking long flowing wavy white hair, wide floppy grey pointed blue wizard hat that curls crookedly at the tip, textured steel blue-grey wool cloak with an antique clasp. His face must be clearly readable, well lit in broad side light, fully inside central vertical band. Place eyes about 42% down from top. On his right at 81% of width he holds a gnarled wooden staff crowned by a brilliant SMALL blue-white magical spark casting golden motes and soft cyan light. His silhouette dominates the right third; hat nearly touches top edge, lower body cropped off bottom. To the far right are painterly branches of an oak with a few golden leaves in the wind, the sloping grass of a hill.
Bright beautiful fantasy vista behind him: deep layers of distant blue and turquoise Misty Mountains, glimmers of warm sunlight piercing clouds, a winding river far below and tiny sunlit green rolling hills of the Shire dotted with little round-doored houses and smoking chimneys, trees. The left third is quiet, in deep cool blue-green shadow framed by painterly foliage and mist, no figures or strong highlights there. Warm luminous golden sunset in middle distance at x=50%, between character and darker far-left. Cinematic scale, magical travel and discovery. Children's book cover quality, stylized natural anatomy, almost tangible, hand-painted gouache / rich oils with visible confident brushwork, expressive face, crisp edges on focal subject, clean forms, bold rich saturated colors, golden rim lighting, nuanced warm-cool contrast, exquisite art direction, charming rather than ominous. No photo, no film stills, no adaptation likenesses, no other people, no letters or symbols or watermark.
```

### Shared prompt for the next two panoramas

```text
Use case: illustration-story. Paint a new very wide 3:1 panoramic spread for this same beautifully illustrated children's fantasy travel encyclopedia. Match the attached panorama's brushwork and adventurous lighting, cinematic composition with a strong central-right focal point and panoramic vista to the left. This is a NEW painting in a new location. Replace the wizard and all other elements in the reference with this new scene. The large main subject's face takes center stage at x=69%, eyes at y=40% of the picture. Foreground extends to the edge. Atmospheric epic fantasy landscape extending far to left, quiet and in shadow in the left third, strongest sunlight near the middle. Original book interpretations, no actors, no film stills. Very tactile painted forms, rich color, confident distinct oil paint brush strokes and expressive details. Beautiful single wide landscape illustration, no border, NO writing, no words, no text, no graphic elements or logos.
```

### Smaug

[smaug.webp](../public/guide/spots/smaug.webp) · [portrait](../public/guide/portraits/smaug.webp)

```text
Main subject: The magnificent gigantic red dragon Smaug from the book The Hobbit. A rich red sinuous DRAGON NECK rising from treasure on the right, and close portrait of an enormous intelligent red dragon head with one winding sweep of long fluted horns, warm burnished scarlet scales and a brilliantly glowing amber eye with a slit pupil. His smug knowing almost-smile faces left and slightly toward the reader, in 3/4 view, chin very slightly lowered, curious, mysterious. Dominates right half, entirely visible head, nose pointing to the left at x=52%, a bit of wing behind him to the far right. Luminous stream of golden light and red sparks catches golden coins tumbling into the foreground. Behind, a vast vaulted dwarf treasure hall with emerald-black squared-off pillars and descending stone stairways, glimpses of ancient sculpted archways, and hills of gold treasure in amber pools of light. A few tiny golden sparks drifting across dark left. Exciting and beautiful. Nothing violent. No people.
```

### Éowyn

[eowyn.webp](../public/guide/spots/eowyn.webp) · [portrait](../public/guide/portraits/eowyn.webp)

```text
Main subject: Éowyn of Rohan, a brave adult shieldmaiden, fine strong face, blue eyes and very long flowing straw-gold hair with two little braids tossed by the wind. She wears a pine-green mantle pinned at the shoulder with a golden horse brooch, silver scale armour under a leather jerkin, holding a round shield decorated with rich green and golden horses. Waist-up portrait. She looks into the distance toward the left, a confident smile, very friendly. The pale blue open sky and rolling grassy hilltops of Rohan shimmer in the golden afternoon. Pennants in the wind, sunbeams, distant thatched houses, a hilltop wooden golden hall with a steep carved roof illuminated at x=47%, far into the distance the white peaks of snow capped mountains. A few tiny wild horses galloping in distant grass. Framed by trees to the left, no other people, luminous and rich emerald green contrasted with sunlight. No violence.
```

## Portraits

Each plate contains two rows of two portraits. Names below follow the same order, starting in the upper left. Later paintings use earlier ones from this guide as style references.

```text
Use case: illustration-story. Create a new portrait plate for the same lavishly illustrated Middle-earth storybook field guide as the attached image. Use the reference painting for its charming, very detailed confident hand-painted gouache and oil brushwork, expressive faces, original book interpretation, warm rim light on rich vibrant colors, tactile materials and epic adventure mood. Entirely new page layout. Make a single VERTICAL 4:5 canvas divided PRECISELY into a 2 by 2 grid of FOUR equal 4:5 rectangular illustrations, seamless and edge-to-edge, NO borders, blank space, gutters or frames, no blending between rectangles. All four pictures are independent FULL BLEED close-up head and upper body portraits, one figure in each. Perfect straight cuts half way horizontally and vertically. Each cell has its own distinct painted landscape in vivid colors; crisp face in focus, softly painted background. In each image the character takes up almost the WHOLE panel, face large and centered, eyes 36-40% down each panel, head has space above, shoulders and chest extend down to bottom. Avoid live actor likenesses, no movie costumes, no photos, no digital gloss, no violence, no text, no watermark, no letters or numbers anywhere. Exceptionally inviting and beautiful pictures for a child aged 8, painted with care, full of personality, stylized natural anatomy.
```

### Portrait plate 1

[frodo.webp](../public/guide/portraits/frodo.webp) · [aragorn.webp](../public/guide/portraits/aragorn.webp) · [legolas.webp](../public/guide/portraits/legolas.webp) · [gimli.webp](../public/guide/portraits/gimli.webp)

```text
TOP LEFT: Frodo Baggins, small, friendly youthful adult hobbit, cherubic face with freckles, thick dark chestnut tousled curls, bright blue eyes, little pointed ears, a friendly and brave half-smile, rich green traveling cloak with a leaf brooch over warm brown vest and linen shirt, a tiny gold ring dangling on a thin chain. Green hills and round doors of the sunny Shire behind him, emerald and lime.
TOP RIGHT: Aragorn as a handsome rugged confident ranger, wind-blown wavy shoulder-length black hair, short dark beard, intense grey eyes and a strong face, dark green cloak, worn leather jerkin. A slant of cool silver sword blade along one edge. In a moody dramatic landscape, deep teal blue pine trees with misty jagged mountains.
BOTTOM LEFT: Legolas the graceful athletic elf archer prince, long flowing golden blond hair swept back behind one pointed ear, bright keen eyes, serene with a slight smile, very fine green and gold elvish tunic, tall thin ornate wooden bow at left, quiver of arrows at shoulder, against an autumn forest glowing with golden birch leaves and dappled sunshine.
BOTTOM RIGHT: Gimli the powerful stocky dwarven warrior, ruddy-cheeked scowling with a hint of a grin, huge ginger beard braided with brass bands, beautiful dark bronze and iron geometric etched dwarven helmet, gleaming chainmail, great axe blade at one shoulder. Rich warm dramatic red-orange fiery light, glowing sparks in dwarven forge.
```

### Portrait plate 2

[sam.webp](../public/guide/portraits/sam.webp) · [galadriel.webp](../public/guide/portraits/galadriel.webp) · [sauron.webp](../public/guide/portraits/sauron.webp) · [bilbo.webp](../public/guide/portraits/bilbo.webp)

```text
Reference 1 supplies ONLY the style and layout. Replace all four characters and backgrounds as follows.
TOP LEFT: Samwise Gamgee, kind adult gardener hobbit, cheerful, round ruddy cheeks, broad strong face, tousled short sandy curls and small hobbit ears, warm friendly smile, brown jacket over yellow waistcoat and cream linen shirt, travelling backpack with little copper pan strapped on at one shoulder, sunny Shire in late summer with sunflowers and green grass.
TOP RIGHT: Galadriel, powerful ageless lady of the Elves with long radiant white-golden wavy hair glowing like a halo of sunlight, fine pointed ears, a gold filigree circlet with a single star, a white and silver embroidered ethereal gown, underneath silver-barked trees and golden glowing lights in a magical cool blue enchanted forest. Knowing and regal.
BOTTOM LEFT: Sauron the Dark Lord, tall imposing humanoid silhouette, beautiful intimidating black and red ANGULAR ENGRAVED armour with a great dark steel helmet with many high jagged crown-shaped spires and two glowing gold ember eyes. Ominous ancient power, iron gauntlet raised displaying one bright plain gold ring on a finger. Red-orange sparks in smoky volcanic red sky, mountains of Mordor. No horror.
BOTTOM RIGHT: Bilbo Baggins, an adventurous, endearingly fussy middle-aged hobbit, cheerful and inquisitive, laughing eyes, floppy curly rich brown hair touched with grey, round nose and small pointed ears, burgundy red jacket, golden buttons on a dark green waistcoat over linen shirt, holding a rolled up parchment map. Behind are mint green hills and round green door of a hobbit hole.
```

### Portrait plate 3

[treebeard.webp](../public/guide/portraits/treebeard.webp) · [saruman.webp](../public/guide/portraits/saruman.webp) · [arwen.webp](../public/guide/portraits/arwen.webp) · [boromir.webp](../public/guide/portraits/boromir.webp)

```text
Reference 1 supplies ONLY the style and layout. Replace all four characters and backgrounds as follows.
TOP LEFT: Treebeard, a kindly and ancient Ent, a giant walking tree with a grandfatherly face of gnarled brown oak bark, deep gentle shiny amber eyes, long mossy beard of vines and long leaves, leafy branches growing from his head, tiny ferns on shoulder catching dappled golden sunlight in a lush ancient forest. Charming.
TOP RIGHT: Saruman the White, an imperious wizard in fine robes of shimmering pearl white drapery, long straight snowy white hair falling to his shoulders and a very long perfectly combed beard, a streak of black in the beard, hawk-like nose, old stern thin face, thick black eyebrows, eyes projecting intelligence and cunning, no hat or helmet, sinister black staff with a pearl orb. Dark distant tall stone spire against violet storm clouds, cold silver light.
BOTTOM LEFT: Arwen the Evenstar, beautiful adult elf lady, thick wavy raven-black hair, little silver stars in a delicate silver circlet, pointed elf ears, clear wise grey eyes, kind smile, wearing a luxurious dark blue and silver embroidered gown, pendant and silver necklace. Framed by a delicate carved arch, falling white petals, airy pink sunset in elven mountain valley with waterfalls.
BOTTOM RIGHT: Boromir, strong broad-shouldered captain of Gondor, noble and brave, square face, steel grey eyes, swept-back shoulder-length dark chestnut hair and neatly trimmed auburn-brown beard, a hint of a smile, rich crimson cape, chainmail and tooled leather vambraces, beautiful curved ivory signal horn tipped with silver at his chest. White stone towers of a grand city on mountain and pale blue sky behind him.
```

### Portrait plate 4

[merry.webp](../public/guide/portraits/merry.webp) · [pippin.webp](../public/guide/portraits/pippin.webp) · [balrog.webp](../public/guide/portraits/balrog.webp) · [witch-king.webp](../public/guide/portraits/witch-king.webp)

```text
Reference 1 supplies ONLY the style and layout. Replace all four characters and backgrounds as follows.
TOP LEFT: Merry Brandybuck, clever, confident youthful adult hobbit, thick curly medium brown hair parted on one side, lightly pointed small ears and a cheeky lopsided smile, dark green mantle of Rohan fastened with brass brooch, fine leather scale jerkin, with a little silver decorated bronze horse helmet tucked under one arm. Windy sunlit golden grass and green hills of Rohan.
TOP RIGHT: Pippin Took, curious, playful young adult hobbit, twinkling eyes, wild curly coppery sandy-red hair, freckled boyish face, pointed ears, black tunic with a silver embroidered white tree and stars, chainmail and blue-grey cloak, marvelling at the white high city of Minas Tirith with tower and flags against blue sky. Different appearance from Merry.
BOTTOM LEFT: the Balrog of Moria, a mysterious huge humanoid spirit of shadow and flame, curved dark ram horns, blazing mane like fiery hair and a dark charcoal face of cracked black volcanic rock lit from within by warm glowing orange lava, two burning gold eyes, dark smoke around massive shoulders, in the orange light in a huge underground hall with gigantic carved square columns. Epic and mysterious, closed mouth, no teeth.
BOTTOM RIGHT: The Witch-king of Angmar, imposing hooded leader of the Ringwraiths, crowned with an open ornate silver iron spiked crown OVER a dark hood. Empty dark shadow instead of a face and two tiny icy sparks for eyes under hood, billowing black cloak with tattered edges over chain mail, ornate sword hilt at edge of picture. Mysterious atmosphere on a windy night, ethereal pale green moon and cold glowing turquoise castle on a hill behind him.
```

### Portrait plate 5

[thorin.webp](../public/guide/portraits/thorin.webp) · [elrond.webp](../public/guide/portraits/elrond.webp) · [beorn.webp](../public/guide/portraits/beorn.webp) · [shelob.webp](../public/guide/portraits/shelob.webp)

```text
Reference 1 supplies ONLY the style and layout. Replace all four characters and backgrounds as follows.
TOP LEFT: Thorin Oakenshield, a mighty proud older king of Dwarves with long thick blue-black hair, generous dark beard with silver streaks braided with gold clasps, stern grey eyes and bushy brows. Fine angular carved silver crown set with a single sapphire, royal blue collar trimmed with brown fur. Dramatic snowy solitary mountain in background with snowy peaks.
TOP RIGHT: Lord Elrond of Rivendell, ageless adult elf with serene wise deep grey eyes, high cheekbones and angular face, long dark straight hair tucked behind pointed ears, elaborate delicate silver circlet. Rich red and gold elven robes. Framed by graceful arches, glowing waterfalls and autumnal leaves of Rivendell, warm sunset.
BOTTOM LEFT: Beorn, imposing muscular broad human, confident but gentle, dark curly wild black hair and great bushy black beard, giant shoulders, rustic russet tunic with dark fur, honeybees in sunbeams, oak leaves, alpine meadow behind him, silhouette of a big black bear in the mist.
BOTTOM RIGHT: Shelob, giant mythical old spider with rounded midnight purple carapace and a cluster of small shiny jewel violet eyes, tightly folded segmented legs framing her face, delicate luminous gossamer silvery cobwebs in a cool blue moonlit cavern. Like a giant fairy tale forest creature, stylized and mysterious not realistic, no fangs, gentle spooky and not frightening.
```

### Portrait plate 6

[faramir.webp](../public/guide/portraits/faramir.webp) · [radagast.webp](../public/guide/portraits/radagast.webp) · [bard.webp](../public/guide/portraits/bard.webp) · [gwaihir.webp](../public/guide/portraits/gwaihir.webp)

```text
Reference 1 supplies ONLY the style and layout. Replace all four characters and backgrounds as follows.
TOP LEFT: Faramir, youthful noble and gentle captain of Gondor with grey eyes, swept dark chestnut hair to his shoulders and a hint of stubble, a hooded forest green cloak, silver clasp and black tunic embroidered with a silver tree, brown quiver on his back. Slight knowing smile, a sunbeam crossing a verdant waterfall cascading behind.
TOP RIGHT: Radagast the Brown, an elderly friendly eccentric wizard with delightful smile, rosy nose, deep crinkles and messy warm brown beard with white streaks, floppy crooked brown felt hat and umber woolen robes with twigs, wooden staff with little robin perched on top near his ear. Dappled forest light and yellow birch leaves.
BOTTOM LEFT: Bard the Bowman, tall, stoic handsome human archer with short straight black hair and wind-swept bangs, strong mustache and a neatly trimmed short beard, dark blue cloth tunic, hide vest, large curved longbow at one side, black bird-feather arrow at shoulder. Little brown thrush by his ear, cool dusk sky and a medieval lake town.
BOTTOM RIGHT: Gwaihir the Windlord, regal and majestic GIANT golden eagle, portrait showing curved golden beak, bright fierce amber eye turned to left, exquisitely painted layered tawny brown feathers, pale gold feathers around head, windswept deep blue and pink sky above white clouds and soaring snow-capped mountain peaks.
```

### Portrait plate 7

[eomer.webp](../public/guide/portraits/eomer.webp) · [theoden.webp](../public/guide/portraits/theoden.webp) · [shadowfax.webp](../public/guide/portraits/shadowfax.webp) · [tom.webp](../public/guide/portraits/tom.webp)

```text
Reference 1 supplies ONLY the style and layout. Replace all four characters and backgrounds as follows.
TOP LEFT: Éomer, a strong, noble, young adult rider and warrior of the Rohirrim, thick shoulder-length golden hair swept by the wind beneath an elaborate bronze and gold horse-lord helmet with a flowing white horsehair plume, golden beard, steel mail and forest green cloak. A rolling grassy plain with a distant herd of horses.
TOP RIGHT: King Théoden, a deeply kind and resolute elderly king of horse lords, bright blue eyes, flowing thick white hair and long white mustache and white beard, a magnificently crafted golden crown with horse motifs, gold and crimson cloak with emerald brooch at shoulder, warm fire light, the carved timber beams of a golden mead hall.
BOTTOM LEFT: Shadowfax, majestic wild silver-white stallion, shining silver mane flying in the wind, big expressive dark eyes, close portrait showing the beautiful HORSE's head and neck in three quarter profile, turned slightly left, no bridle, no saddle, no rider. Behind him bright sunset clouds above the green plains of Rohan.
BOTTOM RIGHT: Tom Bombadil, a jolly round faced stocky old fellow laughing with mischief and merry blue eyes, ruddy cheeks and a thick curly brown beard, tall battered brown hat with a single tall vivid peacock-blue feather. Brilliant royal blue jacket with brass buttons, yellow waistcoat, bunch of white waterlilies, bright magical green forest and river bank behind.
```

### Portrait plate 8

[balin.webp](../public/guide/portraits/balin.webp) · [goldberry.webp](../public/guide/portraits/goldberry.webp) · [glorfindel.webp](../public/guide/portraits/glorfindel.webp) · [great-goblin.webp](../public/guide/portraits/great-goblin.webp)

```text
TOP LEFT: Balin, the kindly old Dwarf traveler. Immense long silver white beard carefully braided down his chest and tied in two little brass clasps, bright kindly eyes, bushy white eyebrows and smile lines, rosy round nose. A rich scarlet red pointed hood draped back a little from his forehead, warm rust-brown travel cloak with a glint of bronze, in a rocky alpine mountain pass with clear blue sky, sheep clouds and vivid grassy slopes.
TOP RIGHT: Goldberry, an adult river maiden, an infectious twinkling smile as if she has just finished a funny story, freckled cheeks, very long wavy honey gold hair, a small wreath of delicate white waterlilies, vivid green embroidered gown patterned like rushes. Shining bright summer afternoon. A lovely turquoise shallow river with lily pads and overhanging willows catching sunlight behind her.
BOTTOM LEFT: Glorfindel the mighty golden-haired elf lord of Rivendell, noble mature face with an alert and gentle expression, clear eyes, much windswept rich golden hair, pointed ears, no beard. Gleaming etched silver mail, cornflower blue cloak fastened with a jewel in the shape of a golden flower, background white-water river and dark pine trees under a radiant evening sky, brilliant light outlines his golden hair.
BOTTOM RIGHT: The Great Goblin, a funny and grouchy fantasy king of the mountain tunnels. Larger-than-life, chunky build, warm earthy grey-green skin, huge pointy ears, a massive hooked nose, just two short white tusks emerging from a comically sulky frown, grumpy bright orange eyes, a rough angular iron crown tilted slightly, deep plum and russet robe, bronze torc necklace. In a cozy purple-blue cavern lit by glowing orange torches. Full of mischief and memorable personality, no horror or aggression, keep it whimsical.
```

### Gollum

[gollum.webp](../public/guide/portraits/gollum.webp)

```text
Use case: illustration-story. One single painted PORTRAIT for the Middle-earth natural history guide, vertical 4:5 composition. Use the color-rich painterly illustration style of the reference, but make just one new full-bleed single portrait, NO grid, no panels, no letters or text. Subject: the curious old river-folk fisherman Sméagol / Gollum, from the book The Hobbit. Imagine an ancient, sad, slightly silly hobbit-like cave dweller, a whimsical wrinkled little fellow with a few wispy hairs on his bald grey head, large round blue grey eyes, elfin ears, a small broad nose, a gentle crooked smile. He wears a ragged moss green hooded cloak and a rustic dark tunic tied with a cord over the shoulders. Side lit by reflecting blue water, his hunched shoulders at the edge of a dark wooden boat, sitting in a beautiful blue-green cave lit by tiny glimmers of bioluminescent plants. Intimate close-up face and shoulders, head fills central area, eyes 36% down the page. Natural expressive painted textures, moody mysterious and also funny and warm. Kid-friendly. New literary interpretation, no actors, no movie likeness.
```

## Six imaginary challenges

Each painting is also used on the page for the location where the challenge takes place. The panels are listed from top to bottom.

```text
Use case: illustration-story. Make one square landscape illustration plate for the same beautiful adventure field guide. Reference is ONLY the warm cinematic light, style and level of hand painted detail, no characters. Format exactly THREE independent panoramic LANDSCAPE paintings, stacked vertically on top of one another on a square canvas. Each of the three broad pictures is 3:1 aspect ratio, taking EXACTLY one third the height of the canvas. Straight horizontal cuts at 33% and 66% height. Absolutely edge to edge, NO gutters, no margins, no frames, no text, no labels, no letters, no people or creatures at all. The center of each image contains the focal point and the most beautiful light, the left and right corners are shadowy. Original painterly fantasy landscapes for an illustrated book of the world of Middle-earth, sweeping vistas, awe-inspiring beauty, magical lighting and atmospheric depth, dramatic perspective, clear silhouettes, tactile gouache paintings with rich saturated gemstone colors and evocative brushwork. Never photorealistic.
```

### Scene plate 1

[duel.webp](../public/guide/scenes/duel.webp) · [speed.webp](../public/guide/scenes/speed.webp) · [stealth.webp](../public/guide/scenes/stealth.webp)

```text
TOP panorama: A slightly arched, very slender single span stone bridge crossing a glowing orange chasm deep in the vast underground city of Moria. Seen from the side. Giant geometric carved stone pillars receding into deep blue smoky gloom and sparks of fire, orange light from below illuminates the bridge and dust, a single golden beam of light falls on the middle of the bridge.
MIDDLE panorama: Beautiful sunlit Rohan meadows, rolling bright green hills with a dirt path stretching towards distant snowy peaks, pastoral valley, a hill crowned by a medieval thatched golden mead hall at middle distance, warm morning sun sending dramatic rays through the light blue sky, wild flowers foreground.
BOTTOM panorama: Mirkwood, ancient deep forest at night. A mossy path between twisting moss covered forest trees, fantastical luminous mushrooms, silver cobwebs glinting in shafts of moonlight and a few tiny fireflies. Magical rich green, turquoise, dark indigo shadows.
```

### Scene plate 2

[wits.webp](../public/guide/scenes/wits.webp) · [strength.webp](../public/guide/scenes/strength.webp) · [magic.webp](../public/guide/scenes/magic.webp)

```text
TOP panorama: A secret door high on the stone mountainside of the Lonely Mountain, a small square doorway edged with a tiny sliver of warm amber light in its joints, at center of a rocky overlook. At left and right below a beautiful sunset over the foothills. Violet dusk sky. A sense of mystery.
MIDDLE panorama: a huge gray boulder blocks a medieval arched gateway in the massive pale stone walls of a fortress in the mountains of Helm's Deep in Rohan. The gate takes up 1/4 of the image in the center. Sweeping dramatic storm clouds, green flags, old stone steps leading up to the battlements at both sides. Daytime break in the weather with silvery cool shadows and sunlight across stone.
BOTTOM panorama: a magical firework display of twinkling golden and pale blue stars over the cozy grassy hills at night of Hobbiton. Most of the fireworks in the center of the sky. Warm little windows and round doored hobbit-holes in the mounds of earth. A few trees in silhouette. Rich midnight blues and gold.
```

## Bag End, inside the gate

[Bag End](../public/guide/places/bag-end.webp) brings the viewer through the gate in [A Walk Home to Hobbiton](#welcome-landscape). The geraniums, brick arch and bean poles connect the two paintings. The same close view appears on Bilbo’s itinerary, Bilbo’s and Frodo’s profiles, lore thumbnails and the cover of *Morning by the Hearth*. The centred brass knob stays visible even when the narrowest phone frame trims both edges of the door.

The built-in OpenAI image generation tool used the original Welcome PNG as its sole reference. It produced one opaque 1902 × 827 PNG in a single pass. Sharp resized it to 760 × 331 and encoded it as WebP at quality 84 and effort 6.

```text
Paint a new full-bleed horizontal book illustration in exactly the attached painting's ink and watercolour hand, aspect 2.30:1, wide. We have walked through the gate to the doorstep of Bag End, the same green door seen on the right of the reference. Close frontal view from just inside the garden, at hobbit eye level. The doorway is the clear focus, its shiny brass knob located EXACTLY at centre of the whole image, 50% across and 50% down. Perfectly circular bottle green vertical plank door with tiny nail heads and subtle woodgrain, a simple dark wood jamb, single ring of radial weathered burnt sienna bricks set in old cream plaster, overhanging turf on top with a few exposed timber ends. Door diameter about 55% of canvas HEIGHT, no more, to preserve full circle in tight mobile and desktop crops. The twin small round mullioned windows with red geraniums in terracotta pots on brick sills flank the door. Keep the reference details: slender runner bean poles left, two willow baskets left of the threshold, a wooden water butt on the right and tall pale pink hollyhocks at right, sage cabbages. New discoveries: one basket holds freshly picked scarlet apples with a leaf, a little russet robin perched on the rim of the barrel. A worn shallow step and irregular pale flagstones lead out of frame to us between twisting low white garden flowers. Asymmetric natural growth, warm September afternoon. Fine broken dark umber nib lines with hand hatching, clean transparent washes on warm ivory rag paper, restrained moss, straw, sage and ochre, small bright accents. Preserve quiet broad shapes and legibility at thumbnail size. Only the house and kitchen garden fill the frame. No vista, no gate obscuring doorway, no figures, no letters or marks on door, no signs, no text, no borders, no graphic elements or digital shine.
```

## Landscape postcards

Each sheet has three rows of two pictures, listed in reading order.

```text
Use case: illustration-story. Paint a single sheet of SIX landscape postcards of 6 different locations in a Middle-earth illustrated children's travel encyclopedia. The attached spread supplies the style only, NOT the grid. The new layout is a precise GRID of TWO columns by THREE rows, six equal rectangular landscape panoramas, three left and three right. The 3:2 landscape sheet is cut vertically at its exact halfway mark; the two horizontal cuts are at 1/3 and 2/3 height. Straight sharp boundaries, no gutters, no border or margins, absolutely edge-to-edge. Each of the six panoramic scenes is fully independent with NO people and no text or labels or emblems. Every image has a clear unique silhouette in its upper center, the bottom quarter can be dark shadowy foreground. Sweeping vistas, magical atmosphere, confident detailed hand painted gouache and oil brushwork, atmospheric perspective, memorable landmarks with intricately crafted architecture, majestic scale, light and shadow. Warm sunlight on vivid jewel-like colors; distinct palettes for each. Beautiful and captivating illustrations for an 8 year old. No photography, no movie stills, no white space, no letters, no captions, no UI.
```

### Landscape plate 1

The original Bag End panel at top left has been replaced by [Bag End, inside the gate](#bag-end-inside-the-gate). The other five panels are still in use.

[elvenkings-halls.webp](../public/guide/places/elvenkings-halls.webp) · [rivendell.webp](../public/guide/places/rivendell.webp) · [erebor.webp](../public/guide/places/erebor.webp) · [edoras.webp](../public/guide/places/edoras.webp) · [goblin-town.webp](../public/guide/places/goblin-town.webp)

```text
Row 1 left: Bag End. Very inviting close face-on view of the circular forest green round front door set into the grass of a bright green English hill, round brass knob in the exact middle of door, two round lattice windows, brick path, flowers, little gate, morning sun. 
Row 1 right: Elvenking’s Halls in Mirkwood. Delicate tree-carved monumental pale stone gates in a shady forest hillside, reached by a narrow single arch bridge over a river; ferns and dappled gold sunlight, cool green shadows.
Row 2 left: Rivendell. Airy elven valley, elegant elven manor houses with arched windows, carved verandas and pointed copper roofs embedded in cliffs with cascading waterfalls and delicate arched bridges, warm gold autumn trees, violet distant peaks.
Row 2 right: Erebor. The Lonely Mountain, one towering solitary triangular dark slate peak capped with snow seen at a distance over the grasslands. A massive angular carved stone Dwarven gate emerging between two rocky spurs above a river.
Row 3 left: Edoras. The Golden Hall, a tall royal timber Viking-inspired great hall with golden thatch, crossed horse carvings above roof and green pennants. It crowns a hilltop stockade village in luminous windswept grasslands at the foot of snowy mountains. Close enough to see details of the great hall.
Row 3 right: Goblin-town. A maze of underground rocky caverns laced with rickety wooden walkways, hanging rope bridges, hoists, orange torches and a distant great hall under jagged dark rock, thrilling but no monsters.
```

### Landscape plate 2

[caras-galadhon.webp](../public/guide/places/caras-galadhon.webp) · [barad-dur.webp](../public/guide/places/barad-dur.webp) · [wellinghall.webp](../public/guide/places/wellinghall.webp) · [isengard.webp](../public/guide/places/isengard.webp) · [minas-tirith.webp](../public/guide/places/minas-tirith.webp) · [bucklebury.webp](../public/guide/places/bucklebury.webp)

```text
Row 1 left: Caras Galadhon. Elegant silver white treehouses with shining golden lights circling the enormous silvery tree trunks of an enchanted elven forest, elevated platforms and high rope bridges amid glowing golden leaves, magical evening blue light.
Row 1 right: Barad-dûr. Immense jagged dark medieval fortress with a single colossal tapering black steel tower with a pair of sharp prongs at its summit. Fire and a few bright red windows among the black battlements, dark ash clouds, glowing sunset over Mordor.
Row 2 left: Wellinghall. Home of a tree giant. Secret green opening in a forest where two massive trees form a living arch with a shady leafy canopy in front of a high rock face, a thin waterfall and a basin of water glowing in the dappled sunlight. No buildings.
Row 2 right: Isengard from a high aerial angle. A single huge elegant dark glossy black tower with a four-pronged crown rising from a flat green plain, encircled by ONE vast low stone rampart in a perfect circle, high mountains beyond, cold cloudy sky.
Row 3 left: Minas Tirith. A gleaming white stone city of seven ascending concentric circular terraces climbing a mountain spur with a white slender spire on top, a great white ship-like prow of rock thrusts out from the center. Sunrise, green plains beyond.
Row 3 right: Bucklebury. A small wooden river ferry floating on an idyllic broad green river by a landing stage, hobbit holes cut into rolling grassy hills with round doors beyond the river. A brilliant blue sky with cumulus clouds, warm riverside afternoon.
```

### Landscape plate 3

[tuckborough.webp](../public/guide/places/tuckborough.webp) · [minas-morgul.webp](../public/guide/places/minas-morgul.webp) · [beorns-hall.webp](../public/guide/places/beorns-hall.webp) · [shelobs-lair.webp](../public/guide/places/shelobs-lair.webp) · [henneth-annun.webp](../public/guide/places/henneth-annun.webp) · [rhosgobel.webp](../public/guide/places/rhosgobel.webp)

```text
Row 1 left: Tuckborough in the green Shire. Dozens of round windows with warm light shining in them and a big round red door built into a huge green hill, curved cobbled path, tall hedges, orchard, evening sky with pink and purple clouds.
Row 1 right: Minas Morgul. A ghostly pale white fortress with crenellated walls and a high moonlit round tower reaching up out of a dark mountain valley. Cold luminous mint green windows glowing like mist, a narrow arched bridge in the foreground.
Row 2 left: Beorn’s Hall. A handsome steep roofed timber longhouse with carved wooden pillars behind a VERY tall thorn hedge. Golden sun, fields of bright purple flowers, large wicker beehives dot the long grass. Large oak trees.
Row 2 right: Shelob’s Lair. Blue-purple shadows in a jagged dark tunnel, glimmers of light caught on a huge tangle of many giant silver spider webs strung from wall to wall. A tiny exit glowing white in the distance. No spider.
Row 3 left: Henneth Annûn. A viewpoint from inside a hidden cave behind a sparkling orange waterfall. Warm golden sunlight breaking through the shining curtain of water from a vivid red-orange sunset across a deep green river valley.
Row 3 right: Rhosgobel. Merry wizard’s rustic crooked cottage with dark brown wooden beams and a mossy green thatched roof with tiny birdhouses on the eaves and glowing windows, emerging from lush brambles on the edge of a birch forest. Tiny bright red robin, warm lighting.
```

### Landscape plate 4

[lake-town.webp](../public/guide/places/lake-town.webp) · [celebdil.webp](../public/guide/places/celebdil.webp) · [eastemnet.webp](../public/guide/places/eastemnet.webp) · [house-by-the-withywindle.webp](../public/guide/places/house-by-the-withywindle.webp) · [mount-doom.webp](../public/guide/places/mount-doom.webp) · [region-the-shire.webp](../public/guide/places/region-the-shire.webp)

```text
Row 1 left: Lake-town. Clustered steep gabled wooden houses, a bell tower and a market square entirely constructed on tall timber piles surrounded by a blue lake, long wooden causeway and small moored sailboats, distant snowy mountain reflected in calm water.
Row 1 right: Celebdil. An aerial view of a lonely rough stone stair and a few broken stones of a collapsed watchtower on the very top of an extremely high white peak above the clouds. Beyond, endless snowy mountains glow in the pink sunrise.
Row 2 left: Eastemnet, the sunlit grassy rolling plains of Rohan, dotted with wildflowers, a herd of riderless bay horses galloping freely from left to right across the long grass, hills and white mountain crest in the distance, vast blue sky.
Row 2 right: House by the Withywindle. A warm, welcoming little stone cottage with a thatched roof, blue door, yellow glowing windows nestling on a grassy bank by a sparkling woodland stream. Willow trees, wild white water lilies and early evening purple sky.
Row 3 left: Mount Doom in Mordor. Magnificent isolated volcanic mountain of black rock and glowing orange rivers of lava on its flanks, under a heavy black and orange ash cloud, as seen from a wide ashen plain.
Row 3 right: The Shire. Wide aerial panorama of emerald green hilly countryside, warm lambent afternoon sunlight and winding winding paths, little round doors in the hills, a wooden mill beside a tiny river with stone bridge, fields and forests in the distance.
```

## Map and symbols

The [relief image](../public/guide/map.webp) is a crop of the atlas’s own shaded terrain. It covers 370–3,170 km east and 1,210–3,160 km south of its northwestern origin. Terrain by [Pete Lewis](https://github.com/therealJiko) via [Arda](https://github.com/bburns/Arda), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), based on ME-DEM by monks and Redrobes. The atlas rescaled and shaded the terrain. The guide crops and compresses it, then draws the route and names separately.

The [mountain mark](../public/mountains.svg) is shared with the atlas. The interface uses the project’s Lucide symbols, Inter, Cinzel and EB Garamond. The one-file edition includes the icon and font licenses.
