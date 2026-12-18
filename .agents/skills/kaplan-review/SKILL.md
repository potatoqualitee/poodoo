---
name: kaplan-review
description: Compare requested Poodoo Prairie candidates, street galleries or map captures against an appropriate baseline. Record private findings, specific repairs and unresolved decisions.
---

# Compare the actual result

Start with the exact IDs, versions, screenshots or brief in the request. Limit file access to those inputs and their relevant baselines. If the user asks for an opinion or a read-only check, answer directly. For a requested review record or batch handoff, write a new comparison under `review/` or update the matching private study notes without erasing prior decisions.

## Select the comparison

| Input | Baseline and evidence | Common mistake |
| --- | --- | --- |
| Candidate in `generated-assets/` | Same anonymous ID, variant and light in `approved-assets/` read-only. Check the revision's manifest and source links. Label a new candidate if there is no approved counterpart. | Calling another pending version approved or treating a missing file as a rejection. |
| House or street gallery | Compare the corresponding reference, recipe and actual render at native size. Use [recognition checks](../kaplan-street/references/recognition.md#final-visual-test) for street work. | Calling a gallery row a real neighbor or interpreting an illustrative light as source evidence. |
| Map change | Use the [latest successful atlas captures](../kaplan-test/SKILL.md#inspect-visual-changes) for both viewports. Compare the same zoom and viewport with an earlier capture when available. | A stale capture or mismatched viewport cannot demonstrate a regression. |
| Prompt, notes or recipe alone | Evaluate only the supplied evidence. Identify the specific missing output needed for a visual judgment. | Claiming a rendered inspection or changing the recipe during critique. |

## Inspect and decide

1. For artwork follow [$kaplan-art](../kaplan-art/SKILL.md#before-delivery). View [Liberty Rice Mill v03](../../../game/public/art/liberty-rice-mill.png) beside the candidate at equal width, then inspect the candidate at delivery size. Name the key shape that survives, the largest mismatch and its location. For PNGs check bounds and alpha with the [local checker](../kaplan-art/scripts/check-png.mjs). If it passes, still inspect the visible result.
2. Check local scenes, landmarks and wording with [$kaplan-culture](../kaplan-culture/SKILL.md). For residential work apply [$kaplan-houses](../kaplan-houses/SKILL.md) to each facade and the block. Hide lettering to test recognition. Toggle signs where present. Across lighting variants, compare silhouette and anchor, then look for blocked entries or missing overlaps.
3. Distinguish **revise** for a visible problem, **needs evidence** for an unresolved claim and **ready for owner review** for a checked candidate with no outstanding issue. If a batch is partly checked, give counts and identify the remaining IDs. Preserve pending items, prior approvals and originals. Never approve likenesses, text, memories or publication for the owner.
4. For requested fixes, revise the source recipe or artwork in a separate version, regenerate only the affected outputs and repeat the same comparison. For review alone, leave candidates untouched.

## Judge a walking scene

For a playable build, use the [native comparison and size guide](../kaplan-art/references/walking.md) alongside the [phone viewport on entry](../kaplan-test/SKILL.md#check-the-walking-view). Judge the ground, oak, fence, light and route against [approved H3](../../../art-direction/h3-lane-v03/scene.png). Inspect the approach, overlap and exit. Compare a second stretch with the first for repeated silhouettes or a sudden loss of detail.

Give separate judgments for **mechanics** and **visual finish**. A clear path and correct depth order can coexist with unfinished scenery. For implementation work, use a visible mismatch to choose the next repair and render again. Apply the single revision advice below only to a standalone study.

For H5 use [the H3 material details](../kaplan-art/references/ground.md). Point to a bent grass clump that reads on the phone, a planted post with both rails, and a continuous pool of shade changing color at a path edge. Inspect the live entrance and junction. A collection of isolated assets cannot show how they meet. Preserve the selected yard oaks and evaluate the requested surroundings independently.

View the [mill social card](../../../game/public/art/poodoo-wide.jpg) beside the exported scene at equal display width, then inspect the candidate at 1×. Compare the [matching materials](../kaplan-art/references/style.md#bring-the-mill-into-a-walking-scene) at a useful size. A passing PNG check establishes dimensions and transparency only.

- **Playability.** Can you find the visitor, planted feet and route immediately in sun and shade?
- **Place.** Without a caption, what makes this a particular place? Look for a distinctive silhouette and a convincing overlap where objects meet the ground.
- **Light.** Do the lit planes of the tree, fence and visitor agree? Trace a shadow from its source across the receiving surface. Compare the warmest accent and deepest cool shade against the card.

For a study, revise only for a visible weakness you can name at 1×. Make one focused revision, compare it with the original and keep the stronger version. If the difference needs a zoom or explanation, stop. Report any remaining gap candidly and leave the style decision with the owner. For a review-only request, recommend the edit without changing the art.

## Example private note

| Candidate and baseline | Observed | Action | Decision |
| --- | --- | --- | --- |
| h104 v2, day against v1 | New hedge closes the gap between drive and step at 1×. Door position matches. | Shorten the hedge at the step and recheck all four lights. | Revise |
| o301, new candidate | The sign is unreadable in the source. The canopy still identifies the shop with signs off. | Keep the blade unlettered pending a clearer view. | Needs evidence |

Use relative local links to the candidate, source ID and baseline in the actual note. Keep identifying material out of reports, Git, network requests and browser builds. Link the private comparison, summarize what was inspected and call out any owner decision.
