import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import test from 'node:test'

// Exercise the checked-in command from a subdirectory, as in a chat opened in game/.
function submit(command, event) {
  const result = spawnSync(command, {
    cwd: new URL('../game/', import.meta.url),
    shell: true,
    input: typeof event === 'string' ? event : JSON.stringify(event),
    encoding: 'utf8'
  })
  assert.equal(result.status, 0, result.stderr)
  assert.equal(result.stderr, '')
  return result.stdout.trim()
}

test('both project hooks bring the Kaplan reference into the first art request', () => {
  const configs = ['.codex/hooks.json', '.claude/settings.json'].map(path =>
    JSON.parse(readFileSync(new URL('../' + path, import.meta.url), 'utf8')).hooks)
  assert.deepEqual(configs[0].UserPromptSubmit, configs[1].UserPromptSubmit)
  const { command } = configs[0].UserPromptSubmit[0].hooks[0]
  const hook_event_name = 'UserPromptSubmit'
  const output = JSON.parse(submit(command, { hook_event_name, prompt: 'make artwork' }))
  const { hookEventName, additionalContext } = output.hookSpecificOutput
  assert.equal(hookEventName, hook_event_name)
  assert.ok(additionalContext.includes('.agents/skills/kaplan-art/SKILL.md'))
  assert.ok(additionalContext.includes('game/public/art/liberty-rice-mill.png'))

  for (const prompt of [
    'also include unique artwork for the socials',
    'Make me a Sonic',
    'draw an egret',
    'new OG image for the sampler',
    'redo that sprite, SYNTHETIC_PRIVATE_TEXT',
    'too many pixels!'
  ]) {
    assert.deepEqual(JSON.parse(submit(command, { hook_event_name, prompt })), output)
  }
  for (const [prompt, skill] of [['run npm test', 'kaplan-test'], ['fix the map renderer', 'kaplan-map']]) {
    const result = JSON.parse(submit(command, { hook_event_name, prompt }))
    const reminder = result.hookSpecificOutput.additionalContext
    assert.ok(reminder.includes('.agents/skills/' + skill + '/SKILL.md'))
    assert.ok(!reminder.includes('kaplan-art'))
  }
  for (const prompt of ['make a pull request', 'update the social links', null]) {
    assert.equal(submit(command, { hook_event_name, prompt }), '')
  }
  assert.equal(submit(command, { hook_event_name: 'Stop', prompt: 'draw it' }), '')
  assert.equal(submit(command, '{"prompt":"SYNTHETIC_PRIVATE_TEXT'), '')
})
