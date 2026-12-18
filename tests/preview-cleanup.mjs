import assert from 'node:assert/strict';
import test from 'node:test';
import { removePreview } from '../scripts/remove-preview.mjs';

test('cleanup selects only the exact preview branch across all result pages', async () => {
  const deployment = (id, branch, environment = 'preview') => ({
    id, environment, deployment_trigger: { metadata: { branch } },
  });
  const pages = [
    [deployment('first', 'pr-8'), deployment('other', 'pr-80')],
    [deployment('live', 'pr-8', 'production'), deployment('latest', 'pr-8')],
  ];
  const removed = [];
  await removePreview('8', async (path, method) => {
    if (method === 'DELETE') {
      assert.equal(pages.length, 0);
      removed.push(path);
      return;
    }
    assert.equal(path, `?env=preview&page=${3 - pages.length}&per_page=25`);
    return { result: pages.shift(), result_info: { total_pages: 2, per_page: 2 } };
  });
  assert.deepEqual(removed, ['/first?force=true', '/latest?force=true']);
});

test('cleanup rejects invalid PR numbers before contacting Pages', async () => {
  for (const value of ['0', 'main', '', undefined, '8/9']) {
    await assert.rejects(removePreview(value, assert.fail), /Expected a PR number/);
  }
});
