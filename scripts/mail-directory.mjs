import { reportName, surveyLabel } from '../game/src/survey-label.ts'
import { mkdirSync, writeFileSync } from 'node:fs'
import cards from '../world/holy-rosary-memorials.json' with { type: 'json' }

// Keep indices aligned with the game. Exclude photos, dates and obituary text.
const names = Object.fromEntries(Object.entries(cards).map(([key, entries]) => [
  key, entries.map(entry => reportName({ ...entry, ...surveyLabel(entry.text) }).replace(/\s+/g, ' ').trim())
]))
mkdirSync('world/generated', { recursive: true })
writeFileSync('world/generated/mail-directory.json', JSON.stringify(names))
