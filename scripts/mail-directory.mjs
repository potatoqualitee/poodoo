import { ownName, recordedAs, reportName, surveyLabel } from '../game/src/survey-label.ts'
import { mkdirSync, writeFileSync } from 'node:fs'
import cards from '../world/holy-rosary-memorials.json' with { type: 'json' }
import ownNames from '../world/holy-rosary-own-names.json' with { type: 'json' }

// Keep indices aligned with the game. Exclude photos, dates and obituary text.
// A woman's own name keeps the survey's "Mrs." wording beside it.
const names = Object.fromEntries(Object.entries(cards).map(([key, entries]) => [
  key, entries.map(entry => {
    const shown = { ...entry, ...surveyLabel(entry.text), ...ownName(entry, ownNames) }
    return [reportName(shown), recordedAs(shown)].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim()
  })
]))
mkdirSync('world/generated', { recursive: true })
writeFileSync('world/generated/mail-directory.json', JSON.stringify(names))
