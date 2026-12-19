# Cottage reference workflow

Use this for cottage-style illustrations and isolated house sprites. Keep the existing House factory route for editable recipes and the street workflow for local footage. This kit sets the style of a house study. It leaves the game palette, walking scale and approvals unchanged.

## Check the private kit

From the repository root, extract `Cottage-Reference-Kit.zip` once into `Cottage-Reference-Kit/`, keeping the inner `house-reference/` folder. On Windows use `Expand-Archive -LiteralPath Cottage-Reference-Kit.zip -DestinationPath Cottage-Reference-Kit` on a fresh checkout. Keep both copies local. Run `npm ci` if project dependencies are missing.

```sh
npm run cottage
npm run --silent cottage -- proof
```

The [local tool](../../../../tools/houses/cottage.mjs) checks the native image, the ordered GPL palette and the PixelLab template together. The proof command exports the supplied scene at 1× and 5×. Inspect the reference at native size. The cottage already occupies the center of the image. Never put a second house over it. If the kit is missing, report that gap for a requested match. The existing offline house workflows work without it.

## Read the architecture first

1. Inspect the specific authorized photo locally. Under an anonymous ID in `review/`, note stories, main roof span, dormers, porch, door position, window groups from left to right, chimney, attached wings, materials and approach. Mark hidden parts unknown. Never infer the floor plan from the reference cottage.
2. Use `cottage-native.png` for line weight, grouped shadows, light direction and detail. Keep verticals parallel and eaves level. Compare a doorway at roughly 22 native pixels with one in the reference. Keep full margins. If a wider facade needs space, change the private working template dimensions before checking and composing. Preserve the original ZIP.
3. Reuse an existing transparent sprite for the same design. In Aseprite, load `cottage.gpl`, keep a transparent index separate from its 90 visible colors and save reusable roof, door, shutter and window groups. Make palette or layer edits locally. Save a new source revision before changing a part.
4. Compare the isolated house with the photo before adding anything in front. Count openings, trace the roof silhouette and check the route to the door. Correct a moved entrance or invented dormer before continuing. Use a simple front elevation or editable parts if a generator keeps changing the geometry.

## Assemble at native size

Keep editable sources and all four PNG files together under an anonymous directory such as `generated-assets/cottage-work/001/`. Use the following stacking order, bottom first. Export single-frame PNGs with hard edges, no partial opacity and no smoothing. Each file may use a subset of the palette.

| File | Native canvas | Contents |
| --- | --- | --- |
| `background.png` | 360 × 216, opaque | Reusable house-free ground, distant vegetation and forest |
| `house.png` | 160 × 96 by default, transparent | Building, attached wings, steps and porch |
| `landscaping.png` | 360 × 216, transparent | Path, shrubs, flowers and foundation contacts |
| `foreground.png` | 360 × 216, transparent | Near trees and branches overlapping the roof |

Use empty transparent overlays when a layer has no marks. Keep the house sprite on its own canvas. The last two arguments place its top left in native pixels measured right and down. Align the steps with the path. Adjust the placement for the site.

```sh
npm run --silent cottage -- sprite generated-assets/cottage-work/001/house.png
npm run --silent cottage -- compose generated-assets/cottage-work/001 100 30
```

Open `scene.png` and `preview.png` in the printed directory under `generated-assets/cottages/`. Inspect the eaves and front door at 1×, then tree overlap, ground shadows and the path at 5×. The manifest records input and output hashes, the template seed and placement for a composite. Unchanged inputs reuse the revision. Keep source layers for future edits and decisions in `review/`. Never regenerate an approved asset.

For independent exports use `npm run --silent cottage -- scene path/to/scene.png` or `npm run --silent cottage -- preview path/to/preview.png path/to/scene.png`. The latter also compares every block to its native source. Omit the scene path only to check a standalone preview. Export the preview once from native pixels using nearest-neighbor enlargement. Technical checks cannot establish architectural fidelity.

## Optional PixelLab trial

The commands above are offline. A trial requires a connected PixelLab account, an agreed generation budget and explicit permission for each file and description sent to PixelLab. Keep private street studies local. Use a fictional or cleared example. Keep tokens out of files and prompts.

- Consult the [PixelLab MCP tool reference](https://api.pixellab.ai/mcp/docs) for current costs and upload handling. Work on a private copy of `create_image_pro.template.json` in `review/`. Replace the entire upload placeholders with the returned references from `get_upload_url`. Put the architectural example in `reference_images` with its usage and the native cottage in `style_image_url`. Append only cleared architectural details to the description.
- Use `create_image_pro` with the template's fixed seed, dimensions, transparency and explicit palette. Keep `style_copy` limited to outline, detail and shading. Check the returned job with `get_image`. Save each candidate separately. Record the actual settings and candidate choice privately. A fixed seed alone cannot guarantee an identical remote result.
- Validate one transparent sprite at a time. Compare against an equal candidate budget in the existing workflow for a cottage, a long ranch and a two-story house. Record usable counts, feature errors and cleanup time before choosing a production method.
