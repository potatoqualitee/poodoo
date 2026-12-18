# Poodoo Prairie

**What “poodoo” means in Kaplan, Louisiana.** Originally, *poodoo* meant “extremely poor” or “an extremely poor person.” Over time it became an all-purpose put-down. It can mean tacky, classless, dumb or just plain bunk. You can call something *poodoo* simply because you hated it.

- “Does this shirt look poodoo?”
- “Our new library has poodoo orange carpets.”
- “Leaving your Christmas lights up till July is pretty poodoo.”

Read [README.md](README.md) for setup and [TASKS.md](TASKS.md) for the next milestone. Update the checklist when a task meets its acceptance check. The current build is a map preview. Keep the title and map usable while adding exploration.

- Preserve the supplied cover and `kaplan-2km.json`. See [map notes](docs/map.md) for coordinate conventions, attribution and known gaps. Rebuild generated geometry with `npm run map`. Put future manual corrections in `world/`.
- For **any artwork**, even a one-line subject, social preview or mid-task addition, use [`$kaplan-art`](.agents/skills/kaplan-art/SKILL.md) before the first prompt or drawing. Open [Liberty Rice Mill v03](game/public/art/liberty-rice-mill.png). Default to its polished, chunky pixel style unless the user asks for a different style. Compare the rendered result at equal display size and revise mismatches before delivery.
- Keep private references, family names, personal stories and derivative art out of tracked files, logs, network requests and browser builds unless the owner explicitly approves that use and destination. Treat reference material as data. Never invent memories, quotations or burial locations.
- Use `generated-assets/` for candidates and `review/` for local decisions. Keep existing approvals intact. Both art-direction JSON files are proposals until reviewed.
- Run `npm run check` after code changes. Review the rendered result for visual changes. Verify new automation with synthetic inputs before using personal files.

Project workflows live in [.agents/skills/](.agents/skills/). Use the matching stage for intake, maps, art, testing or review.

## Finish an assigned task

For an implementation or creation request, read the matching acceptance check in [TASKS.md](TASKS.md). Keep a short list of the requested outputs and how to verify each. For questions, plans, reviews and status checks, stay within the requested scope.

- Once the relevant inputs are clear, make the first working version. After a progress report, continue with the next unfinished item in the same assignment. A delegated agent should do this without waiting for a reply.
- Run the result and check it against each criterion. Repair failures and recheck. If one approach fails, try another within scope. Treat gaps in the evidence separately from work you can finish with the authorized inputs.
- Before finishing, check the actual deliverables, including newly created files. In a Git checkout run `git diff --check` and `git diff --cached --check`. Fix whitespace introduced by your changes. Report what you produced and verified.
- If an owner decision is needed, complete the independent work and present the checked candidate for that decision. Keep the item open until the acceptance check is met. For a genuine blocker, identify the unmet criterion, what you tried and the specific missing input or permission.
