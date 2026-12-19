const dialog = document.querySelector<HTMLDialogElement>('#correction')!;
const form = dialog.querySelector('form')!;
const message = form.querySelector('textarea')!;
const stone = form.querySelector('input')!;
const person = form.querySelector('select')!;
const status = form.querySelector('p')!;
const send = form.querySelector<HTMLButtonElement>('[type=submit]')!;
const copy = form.querySelector<HTMLButtonElement>('#copy-report')!;
const widget = form.querySelector<HTMLElement>('.cf-turnstile')!;
let verification: Promise<void> | undefined;
let session = 0;

async function verify() {
  const response = await fetch('/api/correction-config');
  const { sitekey } = await response.json();
  if (!sitekey) throw new Error();
  widget.dataset.sitekey = sitekey;
  await new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = document.querySelector<HTMLScriptElement>('#verification-script')!.src;
    script.onload = () => resolve();
    script.onerror = reject;
    document.head.append(script);
  });
}

export function reportButton(key: string, names: string[], selected = -1, close?: () => void) {
  const button = document.createElement('button');
  button.className = 'report';
  button.textContent = '⚐';
  button.title = 'Report a mistake';
  button.setAttribute('aria-label', button.title);
  button.setAttribute('aria-haspopup', 'dialog');
  button.onclick = async () => {
    close?.();
    session++;
    message.value = '';
    message.readOnly = false;
    stone.value = key;
    person.replaceChildren(new Option('The whole stone', ''));
    names.forEach((name, i) => {
      if (name) person.add(new Option(name, String(i)));
    });
    person.value = selected >= 0 ? String(selected) : names.length === 1 && names[0] ? '0' : '';
    person.closest('label')!.hidden = names.length < 2 || person.options.length < 2;
    form.querySelector('span')!.textContent = key;
    status.textContent = '';
    send.hidden = copy.hidden = true;
    dialog.showModal();
    try {
      await (verification ??= verify());
      send.hidden = false;
    } catch {
      verification = undefined;
      copy.hidden = false;
      status.textContent = 'Sending is unavailable. Copy your report to share in our Facebook group from the title screen.';
    }
  };
  return button;
}

form.querySelector<HTMLButtonElement>('#close-report')!.onclick = () => dialog.close();
copy.onclick = async () => {
  if (!form.reportValidity() || !message.value.trim()) return;
  try {
    await navigator.clipboard.writeText('Holy Rosary · Stone ' + stone.value + '\n' + message.value.trim());
    status.textContent = 'Copied. Paste your report in our Facebook group to share it.';
  } catch {
    message.select();
    status.textContent = 'Copy the selected text and include the stone number above.';
  }
};

form.onsubmit = async event => {
  event.preventDefault();
  if (send.hidden || send.disabled || !message.value.trim()) return;
  const data = new FormData(form);
  if (!data.get('cf-turnstile-response')) {
    status.textContent = 'Please complete verification first.';
    return;
  }
  const current = session;
  send.disabled = true;
  message.readOnly = true;
  status.textContent = 'Sending…';
  try {
    const response = await fetch(form.action, { method: 'POST', body: data });
    if (!response.ok || !(await response.json()).saved) throw new Error();
    if (session !== current) return;
    status.textContent = 'Thank you. We received your correction.';
    send.hidden = true;
  } catch {
    if (session !== current) return;
    message.readOnly = false;
    copy.hidden = false;
    status.textContent = 'Could not send. Please try again or copy your report.';
  } finally {
    send.disabled = false;
    (window as Window & { turnstile?: { reset(el: HTMLElement): void } }).turnstile?.reset(widget);
  }
};
