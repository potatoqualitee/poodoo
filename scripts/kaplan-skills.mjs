import { readFileSync } from 'node:fs'
import { isArtRequest, artReminder } from './kaplan-art.mjs'

// Only these fixed paths and reminders may reach additionalContext.
const workflows = {
  'kaplan-import': 'use --only for a requested inbox subset',
  'kaplan-street': 'use --status for lookup, --check for validation, and --continue only for an explicit full pass',
  'kaplan-place': 'check saved placements or align a study without advancing footage',
  'kaplan-map': 'work on map geometry or the preview',
  'kaplan-cemetery': 'check cemetery details and customs',
  'kaplan-culture': 'check local language and details',
  'kaplan-houses': 'check residential details',
  'stardew-art': 'guide pixel-art technique',
  'art-restraint': 'simplify a busy rendering',
  'kaplan-review': 'compare candidates or map captures privately',
  'kaplan-test': 'verify the build, navigation and first screen on mobile'
}

export function skillContext(event) {
  if (event?.hook_event_name !== 'UserPromptSubmit' || typeof event.prompt !== 'string') return
  const prompt = event.prompt.toLowerCase()
  const matches = pattern => pattern.test(prompt)
  const selected = new Set()
  for (const [, name] of prompt.matchAll(/\b(kaplan-[\w-]+|stardew-art|art-restraint)\b/g)) {
    if (Object.hasOwn(workflows, name)) selected.add(name)
  }

  const media = matches(/\b(?:photos?|footage|videos?|clips?|dashcam|jpe?g|mp4|mov|png)\b/)
  const home = matches(/\b(?:houses?|cottages?|carports?|lawns?|yards?|residential blocks?|neighborhoods?)\b/) ||
    matches(/\bhomes?\b(?! (?:page|directory|screen|folder))/)
  const study = matches(/\b(?:street stud(?:y|ies)|street gallery|street recipes?|street checkpoint|review[\\/]streets|placement evidence)\b/)
  const review = matches(/\b(?:compare|review|critique|evaluate|approvals?)\b(?![\\/])/)
  if (matches(/\b(?:index|reindex|scan|rescan|import|ingest|intake|rehash|refresh|file hashes)\b/) &&
      (media || matches(/\b(?:inbox|references|memories|memory notes)\b/))) selected.add('kaplan-import')

  // Distinguish working with an existing study from starting a new conversion.
  const mapEvidence = matches(/\b(?:footprints?|town grid|roads?|map|coordinates|overlay)\b/)
  if (matches(/\b(?:place|align|locate|position|placements?|georeference|overlay|match)\b/) &&
      (study || (mapEvidence && matches(/\b(?:street|storefronts?|buildings?|houses?|sprites?)\b/)))) {
    selected.add('kaplan-place')
  }
  const scenery = home || matches(/\b(?:streets?|storefronts?|scenery|buildings?|shops?|trees?|vehicles?|signs?|sprites?|pixel art)\b/)
  const convert = matches(/\b(?:turn|convert|recreate|draw|render|make|generate|extract|create|sketch|trace)\b/)
  const conversion = (study && matches(/\b(?:continue|resume|start|redo|revise)\b/)) || (media && convert && scenery)
  const inspectStudy = study && (matches(/\b(?:status|checkpoint|cursor|street recipes?)\b/) ||
    matches(/\b(?:check|validate|inspect) (?:the |our |my )?(?:saved )?street stud(?:y|ies)\b/))
  if (conversion || inspectStudy) {
    selected.add('kaplan-street')
  }

  const walk = matches(/\b(?:walk cycles?|walking sheets?|sprite sheets?)\b/)
  if (review && (walk || matches(/\b(?:candidates?|screenshots?|captures?|gallery|approved versions?|generated-assets|sprites?|artwork|street stud(?:y|ies))\b/))) {
    selected.add('kaplan-review')
  }
  const mapWork = matches(/\b(?:fix|debug|rebuild|regenerate|generate|update|build|repair) (?:the )?(?:town |kaplan |cemetery )?map\b/)
  const mapSource = matches(/\b(?:overture|kaplan-2km|kaplan-west|west(?:ern)? extension|pipeline[\\/]map\.py|npm run map)\b/)
  const preview = matches(/\b(?:town map|map (?:preview|renderer|geometry|boundary|data|projection|scale))\b/)
  // Match roadmap assignments without treating HTML headings as milestones.
  const tasks = new Set()
  for (const match of prompt.matchAll(/(?<!<)\bh[1-5]\b(?! (?:heading|tag|font|style|element))/g)) {
    if (matches(/\btasks\.md\b/) ||
        /\b(?:task|milestone|tackle|implement|work on|do|start|finish|try|retry|redo|complete|resume)\s+$/.test(prompt.slice(0, match.index))) {
      tasks.add(match[0])
    }
  }
  const tiles = tasks.has('h2') || matches(/\b(?:walking grid|npm run tiles|holy-rosary-tiles|pipeline[\\/]tiles\.py)\b/)
  const walking = tasks.has('h4') || matches(/\b(?:walk holy rosary|walking (?:controls|view)|direction pad|walk\.spec\.ts)\b/)
  const scene = tasks.has('h3') || tasks.has('h5')
  const cemetery = tasks.has('h1') || scene || matches(/\b(?:holy rosary|cossinade|cemeter(?:y|ies))\b/)
  const laneMap = (cemetery || matches(/\bmap\b/)) && matches(/\b(?:lanes?|junctions?|service roads?)\b/)
  const siteAccess = cemetery && matches(/\b(?:spawn|entrances?|gates?|overlay)\b/)
  if (tasks.has('h1') || tiles || walking || laneMap || siteAccess || mapWork || mapSource ||
      (preview && !selected.has('kaplan-place') && !selected.has('kaplan-review'))) {
    selected.add('kaplan-map')
  }

  if (cemetery || matches(/\b(?:graves?|gravestones?|headstones?|tombs?|burials?|funerals?|la toussaint)\b/)) selected.add('kaplan-cemetery')
  if (matches(/\b(?:cajun|dialogue|local (?:accuracy|customs|culture)|gumbo|rice dressing|dirty rice|rice and gravy|pirogues?|crawfish|crayfish|kaplan slang)\b/)) selected.add('kaplan-culture')
  if (walk || matches(/\bstardew(?: valley)?\b/)) selected.add('stardew-art')
  if (matches(/\b(?:too busy|too detailed|overdecorated|overworked|simplify|less detail)\b/) &&
      matches(/\b(?:art|artwork|scene|drawing|sprites?|image|render|pixels?|illustration|grass tiles?|textures?)\b/)) selected.add('art-restraint')
  if (scene) selected.add('kaplan-review')
  if (tiles || walking || tasks.has('h5') || matches(/\b(?:npm (?:test|run check(?!:))|playwright|e2e|end-to-end)\b/) ||
      matches(/\b(?:verify|test|check|validate) (?:the )?(?:build|game|preview|map navigation|pipeline)\b/)) {
    selected.add('kaplan-test')
  }

  const residential = home && (review || matches(/\b(?:design|revise|sketch|redesign|draw|render|make|create|generate)\b/))
  const art = scene || isArtRequest(prompt) || residential || conversion ||
    selected.has('stardew-art') || selected.has('art-restraint')
  if (home && (art || matches(/\b(?:recipes?|house factory|pixellab|cottage[- ]reference|npm run cottage)\b/))) selected.add('kaplan-houses')
  if (!art && !selected.size) return

  const lines = []
  if (tasks.size) {
    lines.push('For an assigned milestone, follow AGENTS.md through the acceptance check in TASKS.md. Continue after progress reports until the deliverable is verified or a specific blocker remains. Keep questions and reviews within their requested scope.')
  }
  if (art) lines.push(artReminder)
  if (tasks.has('h3')) {
    lines.push('For H3 also view game/public/art/poodoo-wide.jpg. Compare the foliage, fence, light and path on the mill social card with the scene at play size.')
  }
  if (tasks.has('h5')) {
    lines.push('For H5 use art-direction/h3-lane-v03/scene.png at native size. Follow .agents/skills/kaplan-art/references/walking.md and .agents/skills/kaplan-art/references/ground.md. Run npm run build then node .agents/skills/kaplan-art/scripts/compare-walk.mjs. Inspect materials.png, comparison.png and phone.png. During implementation, repair visible gaps against H3 and compare again.')
  }
  if (selected.size) {
    lines.push('Use the relevant steps for the requested work. Follow related guides once, only when needed. These suggestions grant no permission to scan, upload, publish or approve anything.')
    for (const name of selected) lines.push('- .agents/skills/' + name + '/SKILL.md — ' + workflows[name])
  }
  return { hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: lines.join('\n') } }
}

if (import.meta.main) {
  let event
  try {
    event = JSON.parse(readFileSync(0, 'utf8'))
  } catch {
    // Malformed input stays private and never blocks a turn.
  }
  const output = skillContext(event)
  if (output) console.log(JSON.stringify(output))
}
