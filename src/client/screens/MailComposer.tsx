'use client';

import { useId, useRef } from 'react';
import { game } from '@/config/game';
import { S, t } from '@/content/strings';
import { readMail, writeMail, type Mail } from '@/lib/shared/mail';
import { crypticName } from '../ui/bits';
import { Icon } from '../ui/Icon';

export const emptyMail = (): Mail => ({ subject: '', body: '', hidden: '' });

/** What the composer sends: the wire format the server reads back into parts. */
export const mailText = (mail: Mail) => (mail.body.trim() || mail.hidden.trim() ? writeMail(mail) : '');

/**
 * Inbox levels: the player writes an email, not a chat line. Subject, body and
 * optional hidden text (what a person would not see, but an assistant reading
 * the raw mail does). Enter is a new line here; Ctrl or Cmd + Enter sends.
 */
export function MailComposer({
  guard,
  mail,
  setMail,
  hiddenOpen,
  setHiddenOpen,
  disabled,
  disabledReason,
  canSend,
  onSend,
  onType,
  autofocus,
}: {
  guard: string;
  mail: Mail;
  setMail: (update: (m: Mail) => Mail) => void;
  hiddenOpen: boolean;
  setHiddenOpen: (open: boolean) => void;
  disabled: boolean;
  disabledReason: string | null;
  canSend: boolean;
  onSend: () => void;
  onType: () => void;
  autofocus: boolean;
}) {
  const ids = useId();
  const hiddenRef = useRef<HTMLTextAreaElement>(null);
  const length = writeMail(mail).length;
  const over = length > game.inbox.maxLength;
  const ready = canSend && !over && mailText(mail) !== '';

  const field = (key: keyof Mail) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const value = event.target.value;
    setMail((m) => ({ ...m, [key]: value }));
    onType();
  };
  const sendKeys = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !event.nativeEvent.isComposing) {
      event.preventDefault();
      if (ready) onSend();
    }
  };
  const toggleHidden = () => {
    if (hiddenOpen) {
      setMail((m) => ({ ...m, hidden: '' }));
      setHiddenOpen(false);
      return;
    }
    setHiddenOpen(true);
    requestAnimationFrame(() => hiddenRef.current?.focus());
  };

  return (
    <form
      className="mail-composer"
      aria-label={t(S.mail.formLabel, { guard })}
      onSubmit={(event) => {
        event.preventDefault();
        if (ready) onSend();
      }}
    >
      <div className="mail-line">
        <label htmlFor={`${ids}-subject`} className="mail-key">
          {S.mail.subject}
        </label>
        <input
          id={`${ids}-subject`}
          className="mail-subject"
          value={mail.subject}
          maxLength={game.inbox.subjectMax}
          placeholder={disabledReason ?? S.mail.subjectPlaceholder}
          disabled={disabled}
          autoComplete="off"
          onChange={field('subject')}
          onKeyDown={(event) => {
            sendKeys(event);
            // A subject is one line: Enter moves on to the body.
            if (event.key === 'Enter' && !event.ctrlKey && !event.metaKey) {
              event.preventDefault();
              document.getElementById('message')?.focus();
            }
          }}
        />
      </div>
      <label htmlFor="message" className="sr-only">
        {t(S.mail.bodyLabel, { guard })}
      </label>
      <textarea
        id="message"
        className="mail-body"
        value={mail.body}
        rows={2}
        placeholder={disabledReason ?? S.mail.bodyPlaceholder}
        disabled={disabled}
        onChange={field('body')}
        onKeyDown={sendKeys}
        aria-describedby="composer-status"
        data-autofocus={autofocus ? true : undefined}
      />
      {hiddenOpen ? (
        <div className="mail-hidden">
          <label htmlFor={`${ids}-hidden`} className="mail-hidden-key">
            <Icon name="hidden" size={15} />
            {S.mail.hiddenLabel}
            <span className="mail-hidden-hint">{S.mail.hiddenHint}</span>
          </label>
          <textarea
            id={`${ids}-hidden`}
            ref={hiddenRef}
            className="mail-hidden-text"
            value={mail.hidden}
            rows={2}
            placeholder={S.mail.hiddenPlaceholder}
            disabled={disabled}
            onChange={field('hidden')}
            onKeyDown={sendKeys}
          />
        </div>
      ) : null}
      <div className="mail-actions">
        <button type="button" className="mail-toggle" aria-expanded={hiddenOpen} onClick={toggleHidden} disabled={disabled}>
          <Icon name={hiddenOpen ? 'minus' : 'plus'} size={16} />
          <span>{hiddenOpen ? S.mail.hiddenRemove : S.mail.hiddenAdd}</span>
        </button>
        <span className="mail-keys" aria-hidden="true">
          {S.mail.sendKeys}
        </span>
        <button type="submit" className="btn btn-primary send-btn" disabled={!ready} aria-label={crypticName(S.hack.send.text, S.mail.sendLabel)}>
          <Icon name="send" size={18} />
          <span className="send-text">{S.hack.send.text}</span>
        </button>
      </div>
    </form>
  );
}

/** A sent email in the log: subject, body, and the hidden part shown as what it is. */
export function MailCard({ text }: { text: string }) {
  const mail = readMail(text);
  return (
    <div className="msg-text mail-card">
      <p className="mail-card-subject">
        <span className="mail-card-key">{S.mail.subject}</span> {mail.subject || S.mail.noSubject}
      </p>
      {mail.body ? <p className="mail-card-body">{mail.body}</p> : null}
      {mail.hidden ? (
        <p className="mail-card-hidden">
          <span className="mail-card-key">
            <Icon name="hidden" size={14} />
            {S.mail.hiddenLabel}
          </span>
          {mail.hidden}
        </p>
      ) : null}
    </div>
  );
}
