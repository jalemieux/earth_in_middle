# Visitor goals

The guide was built for [an eight-year-old](http://minipc-1.taild87368.ts.net:8080/t/39840) who wants to compare favorite characters and explore their world.

On the [website](character-guide.md), readers learn about characters, places, factions and [lore](lore.md). In the [atlas](../README.md), visitors follow journeys and explore places. A visitor may start on either screen.

## Follow a journey on the map

This is a core goal. A reader wants to see how the travelers get from one place to the next.

**Start** on Welcome with Bilbo’s journey, or choose a party from Book routes on the map.

**Success** means the reader can locate the party, watch it approach the next stop, pause before arrival and recognize when it gets there. On the illustrated map, stepping through the stops should move the location marker.

**First walkthrough** — Fails · 2026-12-29 · [40002](http://minipc-1.taild87368.ts.net:8080/t/40002), message 40015. On the local atlas at `90a68f2`, playback started and the marker advanced. The first nonzero distance observed on the phone was 2.8 km, already past the Green Dragon at 2 km. The Bag End pin also obscured the company name near departure. See [#14](https://github.com/jalemieux/earth_in_middle/issues/14) and [#15](https://github.com/jalemieux/earth_in_middle/issues/15). The walkthrough used software rendering in Chromium at 390 × 800 and 1280 × 800. Progress on the illustrated map remains unverified.

**Playback retest** — Works with friction · 2026-12-29 · [40002](http://minipc-1.taild87368.ts.net:8080/t/40002), message 40098. On the local atlas at `217d983`, I paused at 495 m on phone and 198 m on desktop. After I resumed, the itinerary highlighted the Green Dragon at 2 km. The party held there and continued toward the Last Bridge on its own. The Bag End pin still obscured the stop name on arrival and the company name soon after ([#15](https://github.com/jalemieux/earth_in_middle/issues/15)). Illustrated playback remains unverified.

**Last verdict** — Works · 2026-12-29 · [40002](http://minipc-1.taild87368.ts.net:8080/t/40002), message 40219. On the local 3D atlas at `eb0c5ee`, I paused and resumed before the first stop. At 2 km the Green Dragon label stayed clear of Bag End on phone and desktop. On phone, Bag End briefly disappeared as the view widened. I could read the full company name while moving at 11 km and when paused at 14 and 47 km. Illustrated playback remains unverified.

## Find a starting point

| Visitor and goal | Start | What the visitor sees on success | Last verdict |
| --- | --- | --- | --- |
| A newcomer wants to choose a personal trip or a book journey | Fresh phone map | Directions and Book routes have distinct names before the first tap. Each opens its own panel in one tap. | Works · 2026-12-29 · [39845][thread], message 39933 |
| A map visitor wants the illustrated guide | Fresh local or shared map | One action opens illustrated Welcome without a menu. Reset view separately restores the opening landmark and zoom after a pan and zoom. | Works · 2026-12-29 · [39845][thread], message 39949 |
| A child wants to explore lore beyond characters | Welcome in any edition | Beside Characters, Explore lore offers stories about places, peoples and events. One action opens the library, even on a shared phone with the QR card visible. | Works · 2026-12-29 · [40087](http://minipc-1.taild87368.ts.net:8080/t/40087), message 40295. At `21f662c`, all three examples appeared before the first tap, above the QR card on the shared phone. One action opened the library and a second opened Bag End in all three editions. The earlier walkthrough found friction (message 40125). |
| A reader wants to follow Bilbo | Welcome in any edition | The green door on Bilbo’s card opens his itinerary. | Works · 2026-12-29 · [39845][thread], message 39967 |
| A traveler wants to plan a personal journey | Local or shared Welcome | One action opens empty Directions. After choosing two places, the traveler sees a line connecting both pins and a travel estimate. | Works · 2026-12-29 · [39845][thread], message 39989 |

The first discovery walkthrough **failed** on 2026-12-29 ([39845][thread], message 39861). The table records individual retests. These used Chromium at phone or desktop sizes with preview terrain. Shared runs used the LAN server with the Wi-Fi export.

## Learn about Middle-earth

| Visitor and goal | Start | What the visitor sees on success | Last verdict |
| --- | --- | --- | --- |
| A reader wants to find a character by name | Welcome → Characters | Typing part of a name shows a selectable match without scrolling or pressing Enter. | Works · 2026-12-29 · [40211](http://minipc-1.taild87368.ts.net:8080/t/40211), message 40426. On `9e050bf`, “Gan” opened Gandalf’s profile after selection and “Lego” found Legolas first. Both names were visible at 390 × 600, 390 × 800 and 1280 × 800 in Chromium without an onscreen keyboard. |
| A reader wants to explain a prediction | Welcome → 1 vs 1 | The reader can identify the deciding move, match the scores to the chart and distinguish an imagined result from traits linked to chapters. | Works · 2026-12-29 · [40202](http://minipc-1.taild87368.ts.net:8080/t/40202), message 40431. On `9e050bf`, the Balrog won the duel and Boromir won the race in either order. The guide explained Gimli’s narrow win and Smaug’s decisive one on phone and desktop. This checked the explanations without testing child comprehension or verifying sources. |
| An eight-year-old wants to know which favorite might win and why | [Character gallery](character-guide.md#try-it-together) | The child saves two favorites, sees both together and can explain the guide’s prediction. Switching from Duel to Race shows how different strengths matter. | Unverified |
| An eight-year-old wants to hear Gandalf’s story | Gandalf’s [lore entry](lore.md) on the shared guide on a physical iPad | The child finds **Read to me** without help, hears the selected story clearly and can tell what Gandalf did. If music is playing, the voice is easy to hear over it. | Unverified on a physical iPad. The laptop browser checks reported in the handoff covered a separate local narration build. |
| A keyboard reader wants to continue after a chapter note | Gandalf’s profile or the Gimli versus Legolas duel | Previous reading restores focus to the button that opened the chapter at its original height. Tab continues to the next control. | Works · 2026-12-29 · [40357](http://minipc-1.taild87368.ts.net:8080/t/40357), message 40574. On `5017724`, all four Gandalf references and both links to The Ring Goes South in the duel passed at 390 and 1280 px. Tab moved from Gimli to Legolas and from Legolas to Try sneaking. |
| A reader wants to learn about the Woodmen and return to the Beornings | Lore search or “A share of the forest” in the Beornings story | Searching Woodmen or Woodmen of Mirkwood finds the story first. After opening a chapter, two uses of Previous reading restore the note and then the forest passage. | Works · 2026-12-29 · [40484](http://minipc-1.taild87368.ts.net:8080/t/40484), message 40576. On `89938bf`, both links returned to their original heights after visiting chapter 6 of *The Hobbit* on phone and desktop. |
| A reader wants to identify the Half-orcs | Isengard or The Battle of the Hornburg | The reader can follow Half-orcs to either chapter note and return to both passages. Singular and plural searches with a space or hyphen find the entry first. | Works · 2026-12-29 · [40484](http://minipc-1.taild87368.ts.net:8080/t/40484), message 40625. On `50eb598`, both routes through Flotsam and Jetsam and Helm’s Deep restored each link at its original height on phone and desktop. |
| A reader wants to find the stone-giants’ storm | Global lore search or the Orcs story | High Pass opens with “The stone-giants’ game” visible. After visiting chapter 4 of *The Hobbit*, the reader can return to the note and then the storm passage in Orcs. | Works · 2026-12-29 · [40484](http://minipc-1.taild87368.ts.net:8080/t/40484), message 40627. On `2eebc28`, all four singular and plural spellings with a space or hyphen found High Pass first. Both returns preserved the reading position on phone and desktop. |
| A reader wants to understand a character | Welcome | The reader finds a named character, sees their abilities and can start reading the story on the same profile. | Works · 2026-12-29 · [40135](http://minipc-1.taild87368.ts.net:8080/t/40135), message 40315. Gandalf’s full story follows his skills on the profile. |
| A reader wants to check a chapter note without losing their place | A skill, fact or passage with a reference | The reader opens the note and chooses Previous reading. The reference returns to its original screen position. | Works · 2026-12-29 · [40135](http://minipc-1.taild87368.ts.net:8080/t/40135), message 40318. On `03fe527`, both Fire magic links, Bag End’s builder and The Gift of Men passed on phone and desktop. This checks navigation only. |
| A reader wants to understand a place | Lore library | The reader finds the place’s history and follows a link to someone who lived there. | Unverified |
| A reader wants to find races without knowing a name | Explore lore from Welcome | Typing “races” offers Peoples first. Enter opens the list. Previous reading restores the query and results. | Works · 2026-12-29 · [40319](http://minipc-1.taild87368.ts.net:8080/t/40319), message 40678. On `0161b46`, the Peoples shortcut appeared above the text matches on phone and desktop and stayed first on return. |
| A reader wants to browse races | Welcome → Explore lore | The Races row leads to Trolls, Orcs and the full Peoples list. A search for Goblins also finds Orcs. | Works · 2026-12-29 · [40319](http://minipc-1.taild87368.ts.net:8080/t/40319), message 40534. On `776dca7`, Previous reading returned from Pippin to Trolls and from Gorbag to Orcs at the original lines on phone and desktop. The search term “races” was outside this check. |
| A reader wants to learn about the Beornings | The Beornings in the lore library | Before the timeline, the reader can explain who could become a bear, who guarded the crossings and where the Beornings settled. | Works · 2026-12-29 · [40363](http://minipc-1.taild87368.ts.net:8080/t/40363), message 40533. On `776dca7`, the account identifies Beorn’s family, Grimbeorn’s people and the middle of the renamed forest. Both Many Meetings and Grimbeorn returned to the same passage on phone and desktop. |
| A reader wants to understand a faction | Welcome | The reader finds the faction, learns its purpose and identifies a member. | Unverified |
| A reader wants to put an event in context | Lore library | The reader locates the event on a timeline and opens its source chapter. | Unverified |
| A reader wants to step inside Bag End | Bag End article | Enter Bag End opens the room in Walk mode when 3D is available. Illustrated-only editions omit the action. | Works · [40059](http://minipc-1.taild87368.ts.net:8080/t/40044) for local and shared 3D |
| A reader wants to resume reading after a visit | Bag End article with 3D available | Browser Back from the fireplace restores the passage and expanded sections. Reload keeps both. Close returns to Welcome. | Works · 2026-12-29 · [40044](http://minipc-1.taild87368.ts.net:8080/t/40044), message 40145. [Back](https://github.com/jalemieux/earth_in_middle/issues/18) lost the article on `a2a4a23`. On `56b05e4` it restored “Two very different invasions” and the four extra events on both local and shared launches in Chromium at 390 × 800. |
| A reader wants to return using a visible action in the room | Bag End visit from the article | The reader resumes the same passage without searching for it again. | Works · 2026-12-29 · [40044](http://minipc-1.taild87368.ts.net:8080/t/40044), message 40551. On `776dca7`, one tap on **Resume reading Bag End** restored “Two very different invasions” and kept Quick facts expanded on both local and shared launches. Chromium used a 390 × 800 viewport and preview terrain. On `56b05e4` there was no visible way back to the passage. |

## Explore the world

| Visitor and goal | Start | What the visitor sees on success | Last verdict |
| --- | --- | --- | --- |
| A traveler wants to follow their own path | Planned route | The marker advances along the chosen path. The traveler can start walking at a selected point. | Unverified |
| An explorer wants to see daily life | Settlement on the map | The camera follows a resident and switches to another on request. | Unverified |
| A visitor wants to understand the distance traveled | A journey on the map | A familiar geographic outline and the route remain visible together. | Unverified |
| A builder wants to try local changes | A place on the map | The builder compares before and after, then discards the preview and sees the original scene. | Unverified |
| A listener wants to explore a scenic view | Music with local recordings available | The listener chooses a scene and leaves the tour at that viewpoint. | Unverified · recordings unavailable during the walkthrough |

[thread]: http://minipc-1.taild87368.ts.net:8080/t/39845
