# Editable street objects

Put `objects.json` in the study directory. It can stand alone or sit beside `houses.json`. Use the house editor for ordinary v1 fronts. When the recipe loses a projecting hip, unusual timber posts, an offset doorway or a separate carport, draw the specific structure here as a custom object. Keep each architectural part in a named layer. Preserve the earlier recipe and record its relationship to the refinement in the private notes. A refined PNG alone is insufficient.

The [fictional corner example](../scripts/example.mjs) builds a storefront, tree, pickup and sign from integer runs. Run `node .agents/skills/kaplan-street/scripts/example.mjs` to see the four lights and optional sign in `review/street-sign-study/index.html`. This is a technique example. Draw each real subject from its own references.

## Small example

This example uses an unreadable green blade. Use your own registered view IDs and measurements.

```json
{
  "version": 1,
  "objects": [
    {
      "id": "o101", "kind": "street-sign", "refs": ["p301"],
      "size": [26, 48], "anchor": [13, 47],
      "palette": {"ink": "#22283f", "metal": "#939399", "green": "#19634d", "edge": "#fff0d3"},
      "layers": [
        {"name": "post", "rects": [[11,1,4,46,"ink"], [12,2,2,44,"metal"]]},
        {"name": "blade", "rects": [[1,4,24,9,"ink"], [2,5,22,6,"green"], [3,5,20,1,"edge"]]}
      ]
    },
    {
      "id": "o102", "kind": "scene", "refs": ["p301"],
      "size": [96, 80], "anchor": [0, 0],
      "palette": {"verge": "#69a134", "asphalt": "#4f536b"},
      "layers": [{"name": "ground", "rects": [[0,0,96,60,"verge"], [0,60,96,20,"asphalt"]]}],
      "place": [["o101", 64, 57]]
    }
  ]
}
```

## Drawing conventions

- Each ID is `o` plus 3–8 digits. Use a short lowercase category such as `storefront`, `house`, `tree`, `sedan`, `hydrant` or `utility-pole`. Use `street-sign` for switchable signs and `scene` for a composition. Choose a stable ID outside existing candidate, example and approved ranges.
- `size` is native width and height in pixels. `anchor` is the point from the upper left used to position a sprite, such as a trunk base, axle midpoint at ground level or entry threshold. Leave a transparent border around standalone sprites. Use a 24 × 32 visitor and a nearby door for scale.
- Paint back to front. Each named layer has runs of `[x, y, width, height, paintKey]`. Use positive integer dimensions and coordinates within the canvas. Build complex curves with stepped runs. For repeated windows or leaf clusters, a small local script in the private study directory can generate the JSON. Keep the final JSON and any private generator together.
- A six-digit hex color uses the factory's ambient light. For illuminated panes and reflections use a four-color array ordered dawn, day, evening, night, such as `["#85869a","#587780","#ffc259","#ed9347"]`. Keep the same silhouette and anchor at all times.
- For a scene, draw the ground first. In `place`, list earlier object IDs or house IDs with their anchor positions, back to front. A factory house uses its threshold center. Include one entry per placement. The same object can occur multiple times. Scenes cannot contain scenes. Position sign hardware and its local shadow in the sign sprite so removing it leaves a clean street. Verify alignment with and without signs. Never turn a comparison layout into a claim of real adjacency.
- The renderer saves grouped SVG, transparent PNG and a manifest under `generated-assets/street-objects-v01/<id>/<revision>/`. A changed part also revises its scene. Existing approvals under `approved-assets/objects/<id>` or `approved-assets/houses/<id>` exclude that item and any dependent composition. Lighting, object IDs and source view IDs stay separate.
