# Visitor forms

After `npm ci`, trust the project and enable the Stop hook in each agent's `/hooks` menu if prompted. Claude Code and Codex run `npm run check:forms` in hook mode. A failure requests one correction. On a continued turn it reports the error without requesting another turn. The same check always fails `npm run check` on violations, including in CI.

The scanner covers HTML in `game/`, including untracked files. It skips build output, dependencies and generated public data. It checks editable inputs, selects, textareas and editable regions inside forms, including controls linked by form ID. Hidden fields and button-only forms are exempt. Common dynamic patterns such as JSX forms and `createElement('form')` are flagged for review. Extend the scanner and tests before using another rendering pattern. Static checks cannot prove runtime behavior or detect arbitrary scripted requests.

## Adding a form

Load the official script once on the page. Give each form its own widget and replace the example site key with the public key for that deployment.

```html
<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>
<form method="post" action="/api/contact">
  <label>Message <textarea name="message"></textarea></label>
  <div class="cf-turnstile" data-sitekey="YOUR_PUBLIC_SITE_KEY" data-action="contact"></div>
  <button type="submit">Send</button>
</form>
```

Use this exact route structure in `functions/api/contact.js`. Replace `contact` consistently with the action name. Use lowercase letters, digits, underscores or hyphens, starting with a letter, up to 32 characters.

```js
import { protectedPost } from '../../server/turnstile.mjs';
import submit from '../../server/contact.mjs';
export const onRequestPost = protectedPost('contact', submit);
```

Export a default `submit(form, context)` function from `server/contact.mjs` that validates fields and returns a Response. Keep all submission effects inside it. Set the server secret `TURNSTILE_SECRET` and the exact frontend hostname `TURNSTILE_HOSTNAME` per deployment. The wrapper checks [Cloudflare Siteverify](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/) before invoking the handler. Never bundle the secret.

## Cemetery corrections

Bind a private Cloudflare KV namespace as `CORRECTIONS` on Pages and the town Worker. Set `TURNSTILE_SITEKEY`, `TURNSTILE_SECRET` and the exact `TURNSTILE_HOSTNAME` on each host. Preserve the KV binding when deploying the Worker. Check both hosts with valid, missing and rejected tokens before enabling live collection.

The form loads verification on demand. Without configuration visitors can copy a report for manual sharing. Review keys beginning with `correction:` in KV. Each value holds a stone coordinate and the visitor's message. Remove reports after review.

## Correction email

The separate scheduled Worker in `wrangler.mail.jsonc` checks the shared inbox every five minutes. Set its `CORRECTION_RECIPIENT` secret to a verified destination. Deploy mail changes separately with `npx wrangler@4.176.0 deploy --config wrangler.mail.jsonc`. Site deployments leave it running.

Each report retains its original value. KV metadata holds the email ID accepted by Cloudflare. Reports without that ID are retried. If delivery succeeds but recording the ID fails, a duplicate may arrive with the same report ID.
