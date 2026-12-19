import assert from 'node:assert/strict'
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { linkSkills } from '../scripts/link-skills.mjs'

function skill(root, name) {
  mkdirSync(join(root, '.agents', 'skills', name), { recursive: true })
  writeFileSync(join(root, '.agents', 'skills', name, 'SKILL.md'), `---\nname: ${name}\n---\n`)
}

test('links each .agents skill into .claude/skills and keeps them in step', t => {
  const root = mkdtempSync(join(tmpdir(), 'link-skills-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  skill(root, 'alpha')
  skill(root, 'beta')
  mkdirSync(join(root, '.agents', 'skills', 'notes'))
  mkdirSync(join(root, '.claude', 'skills', 'own'), { recursive: true })
  skill(root, 'own')

  const first = linkSkills(root)
  assert.deepEqual(first.linked.sort(), ['alpha', 'beta'])
  assert.deepEqual(first.skipped, ['own'])
  assert.ok(lstatSync(join(root, '.claude', 'skills', 'alpha')).isSymbolicLink())
  assert.match(readFileSync(join(root, '.claude', 'skills', 'beta', 'SKILL.md'), 'utf8'), /name: beta/)
  assert.equal(lstatSync(join(root, '.claude', 'skills', 'notes'), { throwIfNoEntry: false }), undefined)

  const again = linkSkills(root)
  assert.deepEqual(again.linked, [])
  assert.deepEqual(again.kept.sort(), ['alpha', 'beta'])

  rmSync(join(root, '.agents', 'skills', 'beta'), { recursive: true })
  const pruned = linkSkills(root)
  assert.deepEqual(pruned.removed, ['beta'])
  assert.equal(lstatSync(join(root, '.claude', 'skills', 'beta'), { throwIfNoEntry: false }), undefined)
  assert.ok(lstatSync(join(root, '.agents', 'skills', 'alpha', 'SKILL.md')).isFile())
  assert.ok(lstatSync(join(root, '.claude', 'skills', 'own')).isDirectory())
})
