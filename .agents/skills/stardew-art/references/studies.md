# Field studies and source notes

Use the linked images for observation. The examples, swatches, coordinates and animation suggestions in this skill are original working proposals. The following notes separate file conventions from visual interpretation and historical development.

## Documented dimensions and behavior

| Source | Evidence | Application |
| --- | --- | --- |
| [Stardew Valley Wiki · NPC data, overworld sprites and portraits](https://stardewvalleywiki.com/Modding:NPC_data#Overworld_sprites) | Standard character movement uses 16 × 32 source frames and four frames per direction in the opening sixteen slots. Portrait cells are 64 × 64 with six initial expression roles. | The face can do different work at each size. A larger host frame is a chance to change the padding or pose. Check the host's directions and emotions separately. |
| [Wiki · Maps, basic concepts](https://stardewvalleywiki.com/Modding:Maps#Basic_concepts) | Source tiles are 16 × 16. The map separates terrain, obstacles and foreground drawing. | A standard standing cell is two tile heights. Use that comparison at source scale. Display zoom and metres per tile are separate decisions. |
| [Wiki · Buildings](https://stardewvalleywiki.com/Modding:Buildings) | Texture region, occupied size, collision map, human door and extra drawing layers are different fields. | Mark a threshold and solid ground separately from the visible roof. |
| [ConcernedApe · 1.6 changelog](https://www.stardewvalley.net/stardew-valley-1-6-update-full-changelog/) | Winter clothing was added for NPCs. | Include the wardrobe in a seasonal pass and preserve identity across changes. |

The wiki is community technical documentation. These conventions explain the reference game's constraints. An original game's engine and approved art spec govern its files.

## Close readings of the [official press gallery](https://www.stardewvalley.net/press/#press_images)

These are observations from individual frames. They suggest techniques, not universal angles, counts or fixed color formulas. Compare the scenes as different compositions, never as identical before/after exposures.

| Look here | What stands out | Try on an original study |
| --- | --- | --- |
| [Day farm](https://www.stardewvalley.net/presskit/Stardew%20Valley/images/farm_day_1920x1080.png) | A golden clearing connects several activities. Dense verge marks stop short of the people. The porch step lines up with a tall, plainly shaped door. The circular top of the well shows how much ground plane is visible. | Sketch only the negative space around two figures, then fit a bench and water barrel to the same view. |
| [Phone farm](https://www.stardewvalley.net/presskit/Stardew%20Valley/images/SDV_iPhone_08.png) | A high roof and paired windows give a broad facade rhythm. A single taller opening meets the steps. A pale envelope stands out even among brightly lit paving, foliage and crops. | Test which three marks remain when a phone view is reduced. Remove equally bright neighbors from the interaction cue. |
| [Autumn tablet farm](https://www.stardewvalley.net/presskit/Stardew%20Valley/images/SDV_iPad_01.png) | Wood, grass and walls occupy neighboring warm hues. Plum crowns, fence darks and pale window accents keep the planes apart. | Make two warm adjacent materials distinct by changing their edge direction and shadow depth. |
| [Fishing and ponds](https://www.stardewvalley.net/presskit/Stardew%20Valley/images/Mutiplayer_Screenshot1.png) | The bank turns in irregular shelves. Mostly horizontal water marks, round lily pads and long upright tree forms each have a different rhythm. | Test the water without blue. Keep it identifiable by mark direction and shore overlap. |
| [Autumn courtyard](https://www.stardewvalley.net/presskit/Stardew%20Valley/images/Multiplayer_Screenshot2.png) | A green roof punctuates orange earth. Trees and roof silhouettes overlap the paving grid. Held goods project above heads and remain distinct from the crops below. | Leave visual room over characters where pickup animations occur. |
| [Evening farm](https://www.stardewvalley.net/presskit/Stardew%20Valley/images/farm_evening_1920x1080.png) | Orange light gives way to violet shade across the plot. A fire and a pair of torches create separate pools. The dark edge of the crop bed survives the change. | Redraw a path at dusk and make its boundary survive both warm and cool patches. |
| [Night market](https://www.stardewvalley.net/presskit/Stardew%20Valley/images/NightMarket.png) | The lit doorway and strings of lamps compete successfully with saturated purple boats because the water and decks hold large dark shapes. Reflections follow each source. | Give a night scene one large warm destination and a few much smaller points to lead toward it. |
| [Riders in winter](https://www.stardewvalley.net/presskit/Stardew%20Valley/images/Multiplayer_Horses.png) | Large almost empty light surfaces surround dark travelers. Cool caps pick out the top of a rail and tree branches. Ground shadows locate the trunks. | Test the same fence segment on grass and snow. Redraw the cap and contact. |

## Development evidence

- In [Mini Dev Update 3](https://www.stardewvalley.net/mini-dev-update-3/) the creator discusses a farmhouse revision and the tradeoff between portrait crop, visible clothing and production time. In the [early portrait panel](https://www.stardewvalley.net/wp-content/uploads/2013/04/new_portraits6.png), head shapes fill much of each square. Eyelids are darker than most nose and mouth marks. Hair masses, jaw shapes and the small visible collar areas differentiate the four designs. Use this as a historical study, not a final model sheet.
- [Mini Dev Update 4](https://www.stardewvalley.net/mini-dev-update-4/) connects taller figures with changes to mine walls and landscape art. Changing the character ruler can invalidate the room. Check the surroundings before commissioning a cast.
- Compare the [path exchange](https://www.stardewvalley.net/wp-content/uploads/2015/06/summer3_smal.png) with the [animal enclosure](https://www.stardewvalley.net/wp-content/uploads/2015/06/summer1_small.png) in [Dev Update 28](https://www.stardewvalley.net/dev-update-28/). A held object interrupts the head silhouette against quiet dirt. In the enclosure, tiny faces and feet sit in open space bordered by high-frequency greenery, stacked logs and rails. Both use a reduction in ground detail to stage action.
- In a [2023 pixel art interview](https://mentalnerd.com/blog/getting-started-pixel-art-interview/) Eric Barone discusses simplified expression within the grid, repeated revisions and the washed-out color of early work. Compare the early house with the later press images before choosing a palette.

## Craft references

[Pedro Medeiros on cluster sketching](https://saint11.art/pixel_art_articles/article2/) explains how to work from connected shapes and when single pixels earn their place. [Cure's Pixel Joint tutorial](https://pixeljoint.com/forum/forum_posts.asp?TID=11299) illustrates banding, contour problems, shading and dithering. [Medeiros on scaling](https://saint11.art/blog/scaling/) gives display guidance. These are general pixel techniques. Apply them selectively to solve visible problems.
