import { readFileSync } from 'node:fs'

// These are reminders. AGENTS.md covers implicit requests and mid-turn changes too.
const artwork = /\b(?:art(?:work)?|draw|redraw|paint|illustrate|illustrations?|sprites?|portraits?|pixels?|pixelated|logos?|banners?|thumbnails?|posters?|icons?|imagegen|kaplan-street)\b/i
const preview = /\b(?:og|open graph|social|share|sharing|preview|cover|title)[ -](?:images?|cards?|graphics?|screens?)\b/i
const create = /\b(?:make|create|generate|design|render|sketch|redo)\b[^.!?\n]{0,80}\b(?:images?|graphics?|scenes?|characters?|houses?|storefronts?|mascots?|chunkier)\b/i
// A short request may give only the subject, without saying "art".
const subject = /\bmake (?:me )?an? ([\p{L}\d-]+)[.!?]*$/iu
const nonVisual = new Set([
  'plan', 'pr', 'commit', 'branch', 'build', 'change', 'test', 'fix', 'list', 'summary', 'hook',
  'skill', 'script', 'backup', 'release', 'map', 'report', 'table', 'checklist', 'draft', 'copy',
  'patch', 'note', 'decision', 'proposal', 'request', 'folder', 'directory', 'function', 'file'
])

export function isArtRequest(prompt) {
  const name = subject.exec(prompt.trim())?.[1]
  return artwork.test(prompt) || preview.test(prompt) || create.test(prompt) ||
    (name !== undefined && !nonVisual.has(name.toLowerCase()))
}

export const artReminder = [
  'For any artwork in this task, follow .agents/skills/kaplan-art/SKILL.md before the first render.',
  'Visually inspect game/public/art/liberty-rice-mill.png and use it as the style reference.',
  'Default to polished, chunky Kaplan pixel art even for a named subject. Choose weather for the scene, without assuming sunset.',
  'Social cards must match in-game surface detail. For homes also inspect art-direction/approved-examples/kaplan-houses-daylight-v01.png locally when available.',
  'Keep recognizable silhouettes, big square steps, dark contours, grouped shadows and quiet space.',
  'Compare the actual export with the reference at equal display size. Revise fine, busy or generic results before delivery.',
  'Respect explicit style changes. This reminder does not request new art or authorize uploads.'
].join(' ')

export function artContext(event) {
  if (event?.hook_event_name !== 'UserPromptSubmit' || typeof event.prompt !== 'string') return
  if (isArtRequest(event.prompt)) {
    return { hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: artReminder } }
  }
}

if (import.meta.main) {
  let event
  try {
    event = JSON.parse(readFileSync(0, 'utf8'))
  } catch {
    // Never echo a malformed prompt in an error or interrupt the chat.
  }
  const output = artContext(event)
  if (output) console.log(JSON.stringify(output))
}
