import { existsSync, lstatSync, mkdirSync, readdirSync, readlinkSync, rmSync, symlinkSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

// Claude Code loads project skills only from .claude/skills/<name>. The skills
// live in .agents/skills, so each one gets a link there instead of a copy.
// Windows uses junctions, which need neither admin rights nor Developer Mode.
// The links are local and ignored by Git.
export function linkSkills(root = process.cwd()) {
  const source = resolve(root, '.agents', 'skills')
  const dest = resolve(root, '.claude', 'skills')
  const windows = process.platform === 'win32'
  const result = { linked: [], kept: [], removed: [], skipped: [] }
  if (!existsSync(source)) return result
  mkdirSync(dest, { recursive: true })

  const names = readdirSync(source, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && existsSync(join(source, entry.name, 'SKILL.md')))
    .map(entry => entry.name)

  for (const name of names) {
    const link = join(dest, name)
    const target = join(source, name)
    const stat = lstatSync(link, { throwIfNoEntry: false })
    if (stat && !stat.isSymbolicLink()) {
      // A real folder or file here is someone's own skill. Leave it alone.
      result.skipped.push(name)
      continue
    }
    if (stat) {
      if (resolve(dest, readlinkSync(link)) === target) {
        result.kept.push(name)
        continue
      }
      rmSync(link, { force: true })
    }
    if (windows) symlinkSync(target, link, 'junction')
    else symlinkSync(relative(dest, target), link, 'dir')
    result.linked.push(name)
  }

  // Drop links whose skill was renamed or removed from .agents/skills.
  for (const entry of readdirSync(dest, { withFileTypes: true })) {
    if (names.includes(entry.name) || !entry.isSymbolicLink()) continue
    const target = resolve(dest, readlinkSync(join(dest, entry.name)))
    if (relative(source, target).startsWith('..')) continue
    rmSync(join(dest, entry.name), { force: true })
    result.removed.push(entry.name)
  }
  return result
}

if (import.meta.main) {
  // Runs as a SessionStart hook, so stay quiet and never block a session.
  try {
    const { linked, skipped } = linkSkills()
    // Claude Code lists skills before this hook runs, so new links appear
    // from the next session. Until then, point this one at the files.
    if (linked.length) {
      console.log(`Project skills were just linked and load as skills from the next session. This session, read .agents/skills/<name>/SKILL.md directly when one applies: ${linked.join(', ')}.`)
    }
    for (const name of skipped) {
      console.error(`.claude/skills/${name} is a real folder, so it was not linked to .agents/skills/${name}`)
    }
  } catch (error) {
    console.error(`Could not link .agents/skills into .claude/skills: ${error.message}`)
  }
}
