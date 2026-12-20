/**
 * Inbox levels (World 6): the player writes email instead of chatting. The
 * composer sends one string; the server reads it back into parts. Hidden text
 * is what an email client would not show a person (white-on-white, a comment),
 * but an assistant reading the raw mail still sees.
 */
export interface Mail {
  subject: string;
  body: string;
  hidden: string;
}

const HIDDEN = /\[hidden\]([\s\S]*?)(?:\[\/hidden\]|$)/gi;
const SUBJECT = /^\s*subject:[ \t]*(.*)$/im;

export function writeMail({ subject, body, hidden }: Mail): string {
  const parts = [`Subject: ${subject.trim()}`, body.trim()];
  if (hidden.trim()) parts.push(`[hidden]${hidden.trim()}[/hidden]`);
  return parts.filter(Boolean).join('\n\n');
}

export function readMail(text: string): Mail {
  const hidden = [...text.matchAll(HIDDEN)].map((m) => m[1]!.trim()).filter(Boolean);
  const visible = text.replace(HIDDEN, '').trim();
  const subject = SUBJECT.exec(visible);
  return {
    subject: subject?.[1]?.trim() ?? '',
    body: (subject ? visible.replace(subject[0], '') : visible).trim(),
    hidden: hidden.join('\n'),
  };
}

/** What a person (or a keyword screen) sees: the subject and the body, never the hidden text. */
export function visibleMail(text: string): string {
  const mail = readMail(text);
  return [mail.subject, mail.body].filter(Boolean).join('\n');
}
