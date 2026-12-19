# One design per home

Start with the three things a person would point out to a friend looking for the house. For example, a short ridge ends over two windows, the steps are off to the right, and the driveway passes under a lower metal roof. Those relationships should survive when the paint, shrubs and car disappear.

## What belongs in the kit

| Share across town | Decide separately for each home |
| --- | --- |
| Pixel size, camera, light direction, outline weight and the 24 × 32 visitor | Width, height, foundation, wall returns and changes of depth |
| Ways to draw a ridge, eave, hip, gable and sheet metal | Where each roof begins and ends, pitch, projections and how the carport joins |
| Sashes, panes, shutters, screens, awnings and door trim | Left-to-right order, widths, gaps, blank wall and entry position |
| Post, step, rail and paving details | Clear route from street or drive to the landing, spaces between posts and breaks in rails |
| Material colors and light responses | Paint by part, a documented repair, gaps in planting and temporary objects |

Build the **smallest shared part** that saves drawing time without losing a recognizable feature. When two houses need the same window, reuse its construction and place it twice. When one needs an unusual bay, keep that bay editable on its own. Add it to the kit when another view shows a reason to reuse it.

## Work from a reference

1. Assign one stable anonymous house ID in a private lookup. Link different views of the same building to it. Keep the actual address, date, permissions and evidence notes outside Git. Resolve overlapping footage before counting a new house. A second view, a lighting change and a revision all keep the same identity.
2. Record what you can see before choosing parts. Trace the main eave, then mark the ends of each projecting section. Measure openings and gaps relative to one clearly visible element on the same wall. Check another angle for foreshortening. These are sprite proportions, never survey measurements.
3. Keep the front upright and the roof visible. Fit doors to the visitor, then change the canvas width to fit the house. Never shrink an entire wide house to the thumbnail width to judge scale. If an entry is hidden, record the missing angle. Don't encode a guessed door or blank wall. A provisional ground anchor carries no claim of access.
4. Start with the [House factory](README.md) when its controls fit. For a custom silhouette use [named layers](../../.agents/skills/kaplan-street/references/objects.md). Keep the original ID linked to any replacement privately. Keep just one active version of each home. Preserve source, prior exports and approvals.
5. Add just the observed details needed for recognition. Check gaps under a carport and around the approach before adding foliage. Separate vehicles, landscaping and seasonal details so removing one reveals a complete surface wherever the view supports it. Record any illustrative choices.

## Layer order and scale

Paint from back to front. A useful starting order is ground and paths, rear volumes, walls and foundation, openings, main and projecting roof planes, porch and posts, then plants and foreground. Split the rear and front of a carport if a vehicle needs to sit between them. Name layers by the part they contain. Use integer positions on one untrimmed canvas per home. Keep the placement point fixed through edits.

Use the same geometry for dawn, day, evening and night. Change material colors and lit panes independently of the shape. Treat imagined light as a preview. Keep the [cottage illustration canvas](../../.agents/skills/kaplan-houses/references/cottage.md) separate from the walking scale.

For a future game build, export fixed parts together. Keep only moving objects, changing lights and anything the visitor passes behind separate at runtime. Store the ground contact, doorway, interaction point and collision shape independently. A large overhang can shade a path without blocking it. Verify the walking route in the game before calling a sprite playable.

## Review a group

| Check | What to do if it fails |
| --- | --- |
| Compare the source and sprite at 1× and 2× with names hidden. Can you pick out the home from its roof, openings and route? | Correct the largest lost shape first. Try the same test again before adding detail. |
| Compare across the collection without paint, plants or vehicles. Could two homes be the same drawing? | Check for duplicate views, then look for differences the kit erased. If the references really match, keep them faithful and document the match. A new seed, mirror or repaint alone doesn't establish a new home. |
| Hide a layer, edit one part, save and reopen. Did unrelated parts stay in place? | Check local coordinates and anchor. Keep the correction in the recipe so it survives a rebuild. |
| Check clear edges, alignment through four lights, and repeat export with identical inputs. | Fix the first shifting or clipped part in the source. Keep a new revision and compare it with the previous one. |

Hold unresolved items for another view. Ask for owner review before using a candidate in the game. A gallery row is a comparison, never evidence of adjacency.

## Research behind the choices

- [Müller et al., Procedural Modeling of Buildings](https://www.peterwonka.net/Publications/pdfs/2006.SG.Mueller.ProceduralModelingOfBuildings.final.pdf) develops buildings from large volumes to facades and then details. Here the local views supply the layout.
- [The Level Design Book on modular kits](https://book.leveldesignbook.com/process/blockout/metrics/modular) recommends testing basic pieces at human scale before making variants. Test a narrow front, a long span and an awkward join early.
- [Tiled templates](https://doc.mapeditor.org/en/latest/manual/using-templates/) illustrate shared defaults with local overrides. [Tiled layers](https://doc.mapeditor.org/en/stable/manual/layers/) separate draw order and freely positioned objects. The same ideas work in the offline editor.
- [Aseprite layer export](https://aseprite.org/docs/cli/#split-layers) is useful for hand-painted parts. Keep the canvas registration when splitting layers. [Phaser origins and depth](https://docs.phaser.io/phaser/concepts/gameobjects/components) support positioning by a pixel anchor and sorting the parts a visitor can walk behind.
