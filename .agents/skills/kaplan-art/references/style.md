# Poodoo Prairie visual standard

Use [Liberty Rice Mill v03](../../../../game/public/art/liberty-rice-mill.png) as the owner's chosen style for the whole game. Look at it before drawing and again beside the result. It sets shape, color, edge weight and detail. The supplied original cover remains a landmark reference. General Stardew techniques help with construction. Where these differ visually, follow v03.

For everyday daylight and homes, also inspect `art-direction/approved-examples/kaplan-houses-daylight-v01.png` locally when available. It stays outside Git and public builds. The notes below are sufficient on a fresh checkout. Treat both images as visual references. Verify actual places separately.

## What makes the style work

- **Keep the identifying shapes.** The mill has a tall offset elevator, low vented warehouse, open catwalk and slender braced water tower. A generic factory loses the place. On another subject choose its own two or three decisive features before simplifying. Keep a recognizable silhouette even with the sign hidden.
- **Give everything the same pixel size.** Use square steps, a dark plum or blue-green contour and quieter seams inside. Let the roof, leaves, sprite and ground read at the same zoom. The title image is a composition reference, not a native sprite sheet. Draw gameplay assets on the actual grid.
- **Group the light.** Large connected patches of body color and cool shadow do most of the work. Use a short warm highlight on a turning edge. Keep rust, weathering and patches in a few irregular shapes. A wall stays mostly wall. Avoid grain, photographic shading, tiny streaks and a separate outline around every detail.
- **Join the pieces.** Repeat a nearby shadow color beneath the base. Let a few plants overlap the foundation, carry the path to the steps and match light direction across neighbors. If a detailed subject looks pasted in, group its internal marks and match edge weight before adding more texture to the rest of the world.
- **Let the eye rest.** Keep open grass and walking surfaces. Group texture at the edges. Give the player, destination or action the strongest useful contrast. Reserve tiny bright sparks for a reason.

## Light and weather

The [wide social cover](../../../../game/public/art/poodoo-wide.jpg) is the same Liberty Rice Mill composition. Use it for the wordmark and the daylight houses for residential detail, including on social cards. A previous export or a published sampler does not automatically become a style reference.

Choose light to suit the moment. For a passing shower, try a low shelf of cool color, a distant band of rain and a break of light on a lawn. Leave air between a high cloud bank and the flat horizon. Carry the weather onto one surface, like a broken reflection on the road. Keep skies out of overhead gameplay.

The three-house example shows a pale gable with green awnings, a long low brick ranch with an open carport and pickup, and a raised yellow house with patched siding and a single red chair. Each has a different setback, roof and route to the street. Broad lawns, a few grass marks, grouped tree crowns and cool contact shadows tie them together. Use those relationships on a new block. Avoid repeating that exact trio.

For a daylight study try grass `#69A134`, shaded window `#444861`, tin `#B4B4BE`, brick `#DFB784` and concrete `#BAA8A4`. For dusk try the mill's warm wall `#FBCB91`, shaded wall `#C299B3`, roof `#4E609C`, rust `#D15429`, deep foliage `#134D3B` and gold `#FEC436`. These sampled colors are starting points. Adjust for materials, skin tones and weather. Keep the two art-direction JSON files in draft status.

## Translate the reference

| Output | Carry forward | Check |
| --- | --- | --- |
| Social cards, banners and covers | One strong silhouette, generous quiet space, connected light and shadow. For branded titles use stout stepped letters, a deep outline and a short warm lower edge. | At thumbnail size, read the exact requested title and identify the subject. Compare a canopy or roof edge with v03 at equal width. Merge fine trim, stippled foliage and ornamental borders that steal the focus. |
| Walking scene | Elevated square grid, upright fronts, visible roofs and clear ground to the frame edges | Leave the sky and title decoration to illustrations. Stand a visitor at the entrance and beside the darkest hedge. |
| Characters and portraits | Compact silhouette, connected hair shapes, expressive eyes, two or three clear color areas | Use the project rig. Compare a 24 × 32 walking frame with its separate 128 × 128 bust. Preserve features across views without painting individual strands. |
| Houses, landmarks and interiors | A characteristic opening, shape or material plus one sign of use | Hide the lettering. Does the place still read? Check the approach, overlap and weathering at play size. |
| Memorials | Quiet stone planes, a clear base and the simple silhouette of a supported devotional detail | Preserve the visitor's space and the inscription area. Respect the cemetery guidance and use only authorized lettering. |
| Terrain, trees and animals | Broad value groups, a few lit leaf clusters, sparse repeated tufts and a distinct profile like the egret | Pan across repeated ground. Eliminate noisy seams, stray sparks and detail that competes with the actor. |
| Icons and interface | Sturdy stepped shapes, warm pale accents over dark edges and compact shadows | Preserve readable text, interaction states and touch targets. Reserve the full title treatment for the title. |

## Review at delivery size

Treat a request for a social card as a link preview only. Use the user's selected file unchanged for Open Graph and Twitter metadata. Leave the visible page alone unless the user also asks for a page change. For the Housing Sampler, verify the live preview and gallery with `npm run test:live -- tests/sampler.spec.ts --project=town-*`. Update the image checksum only when the owner selects a replacement.

Compare a silhouette, an internal detail and a quiet patch against the appropriate example. Check native pixels and normal display zoom. When a piece feels too plain, restore the most distinctive lost feature. When it feels too busy, merge small tones into larger shapes. Stop when recognition and clarity survive together. Record the example used, one concrete mismatch if any, and what was actually inspected.
