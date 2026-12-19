// Both sites write immutable reports to the same inbox. KV list returns metadata
// alongside each key so delivered reports need no further reads.
export default {
  async scheduled(_event, { CORRECTIONS, MAIL, CORRECTION_RECIPIENT, directory = {} }) {
    if (!CORRECTION_RECIPIENT) throw new Error('Missing correction recipient')
    let cursor
    let failures = 0
    let lastCode = 'UNKNOWN'
    do {
      const page = await CORRECTIONS.list({ prefix: 'correction:', cursor })
      for (const { name, metadata } of page.keys) {
        if (metadata?.emailId) continue
        try {
          const value = await CORRECTIONS.get(name)
          if (value === null) continue
          const { stone, message, person } = JSON.parse(value)
          const names = directory[stone] ?? []
          const selected = names[person]
          const label = selected || names.filter(Boolean).join(' · ')
          const link = 'https://poodoo.town/#holy-rosary/' + stone + (selected ? '/' + person : '')
          const { messageId } = await MAIL.send({
            from: { email: 'corrections@notify.poodoo.town', name: 'Poodoo Prairie' },
            to: CORRECTION_RECIPIENT,
            subject: 'Holy Rosary correction · ' + (label || 'Stone ' + stone),
            text: correctionText(label, message, link),
            html: correctionHtml(label, message, link)
          })
          await CORRECTIONS.put(name, value, { metadata: { emailId: messageId } })
        } catch (error) {
          if (/^E_[A-Z_]+$/.test(error?.code)) lastCode = error.code
          // Leave the report pending for the next run. Keep visitor text out of logs.
          failures++
        }
      }
      cursor = page.list_complete ? undefined : page.cursor
    } while (cursor)
    if (failures) throw new Error(failures + ' correction notifications pending (' + lastCode + ')')
  }
}

// Angle brackets keep plain-text mail apps from cutting the link at its comma.
function correctionText(label, message, link) {
  return [
    'A visitor suggested a correction at Holy Rosary Cemetery.',
    '',
    label || 'Unnamed stone',
    '',
    message,
    '',
    'Open the grave: <' + link + '>'
  ].join('\n')
}

const escape = text => String(text).replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

// Tables and inline styles are what mail clients render reliably.
function correctionHtml(label, message, link) {
  const font = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"
  const body = escape(message).replace(/\r?\n/g, '<br>')
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><title>Holy Rosary correction</title></head>
<body style="margin:0;padding:0;background:#eef1f6;font-family:${font};color:#1c2333">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef1f6">
<tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 2px 12px rgba(20,30,60,.08)">
<tr><td style="background:#1b2140;padding:18px 28px;font-size:13px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:#ffd34d">Poodoo Prairie</td></tr>
<tr><td style="padding:28px 28px 8px">
<p style="margin:0 0 6px;font-size:14px;color:#6b7385">Correction suggested · Holy Rosary Cemetery</p>
<h1 style="margin:0;font-size:24px;line-height:1.3;font-weight:700;color:#1c2333">${escape(label || 'Unnamed stone')}</h1>
</td></tr>
<tr><td style="padding:20px 28px 4px">
<div style="background:#f6f7fb;border-left:4px solid #ffd34d;border-radius:8px;padding:16px 18px;font-size:16px;line-height:1.55;color:#1c2333">${body}</div>
</td></tr>
<tr><td style="padding:24px 28px 32px">
<a href="${escape(link)}" style="display:inline-block;background:#ffd34d;color:#1b2140;font-size:16px;font-weight:700;text-decoration:none;padding:13px 24px;border-radius:10px">Open the grave</a>
</td></tr>
</table>
<p style="margin:18px 0 0;font-size:12px;color:#8a91a3">Sent from the correction form on poodoo.town</p>
</td></tr></table>
</body></html>`
}
