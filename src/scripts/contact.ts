/** Writes an email from the form. Nothing is sent or stored by the site. */
const form = document.querySelector<HTMLFormElement>('[data-contact]');

if (form) {
  const status = form.querySelector<HTMLElement>('[data-status]')!;
  const required = [...form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[required]')];
  const { email = '', subject = '', opened = '', missing = '', copied = '', gap = '', gapIn = '' } = form.dataset;

  const validate = (field: HTMLInputElement | HTMLTextAreaElement): boolean => {
    const valid = field.value.trim() !== '';
    const error = document.getElementById(`${field.id}-error`)!;
    field.setAttribute('aria-invalid', String(!valid));
    error.textContent = valid ? '' : error.dataset.text!;
    return valid;
  };

  const compose = (): { subject: string; body: string } => {
    const data = new FormData(form);
    const text = (key: string): string => String(data.get(key) ?? '').trim();
    const signature = [text('name'), text('company'), text('role')].filter(Boolean).join('\n');
    return { subject: `${subject}: ${text('role')}`, body: `${text('message')}\n\n${signature}` };
  };

  const complete = (): boolean => {
    const failed = required.filter((field) => !validate(field));
    failed[0]?.focus();
    return failed.length === 0;
  };

  for (const field of required) {
    field.addEventListener('input', () => {
      if (field.getAttribute('aria-invalid') === 'true') validate(field);
    });
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!complete()) return;
    if (!email) {
      status.textContent = missing;
      return;
    }
    const mail = compose();
    location.href = `mailto:${email}?subject=${encodeURIComponent(mail.subject)}&body=${encodeURIComponent(mail.body)}`;
    status.textContent = `${opened} ${email}.`;
  });

  form.querySelector('[data-copy]')!.addEventListener('click', async () => {
    if (!complete()) return;
    const mail = compose();
    try {
      await navigator.clipboard.writeText(`${mail.subject}\n\n${mail.body}`);
      status.textContent = email ? `${copied}. ${email}` : `${copied}.`;
    } catch {
      // Clipboard blocked: leave the message selected so it can be copied by hand.
      form.querySelector<HTMLTextAreaElement>('#message')!.select();
    }
  });

  // "Tell us what's missing" arrives with the message started, and with the category if the client picked one.
  let category = '';
  let suggested = '';
  for (const line of document.querySelectorAll('[data-line]')) {
    line.addEventListener('click', () => (category = line.querySelector('.name')!.textContent!));
  }
  document.querySelector('[data-tell]')?.addEventListener('click', () => {
    const message = form.querySelector<HTMLTextAreaElement>('#message')!;
    // Never over something the client has written.
    if (message.value.trim() !== '' && message.value !== suggested) return;
    suggested = category ? gapIn.replace('{category}', category) : gap;
    message.value = suggested;
  });
}

export {};
