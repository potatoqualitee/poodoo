import { env } from 'node:process';

export async function removePreview(pr, request) {
  if (!/^[1-9]\d*$/.test(pr)) throw new Error('Expected a PR number');
  const ids = new Set();
  // Finish paging before deleting. Otherwise later records shift between pages.
  for (let page = 1; ; page++) {
    const { result, result_info } = await request(`?env=preview&page=${page}&per_page=25`);
    for (const deployment of result) {
      if (deployment.environment === 'preview' &&
          deployment.deployment_trigger?.metadata?.branch === `pr-${pr}`) {
        ids.add(deployment.id);
      }
    }
    if (!result.length || page >= result_info.total_pages ||
        result.length < result_info.per_page) break;
  }
  for (const id of ids) {
    await request(`/${encodeURIComponent(id)}?force=true`, 'DELETE');
  }
  console.log(`Removed ${ids.size} preview deployments for PR #${pr}.`);
}

if (import.meta.main) {
  const { PR, CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: token } = env;
  if (!account || !token) throw new Error('Missing Cloudflare Pages credentials');
  const url = `https://api.cloudflare.com/client/v4/accounts/${account}/pages/projects/poodoo/deployments`;
  await removePreview(PR, async (path, method = 'GET') => {
    const response = await fetch(url + path, {
      method,
      redirect: 'error',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error(`Pages ${method} failed (${response.status})`);
    return data;
  });
}
