'use client';

import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { S, t } from '@/content/strings';
import { Icon, type IconName } from './Icon';

/**
 * Accessible name for a cryptic control. It keeps the visible words (so speech
 * input users can say what they see, WCAG 2.5.3) and adds the plain meaning.
 */
export function crypticName(text: string, label: string): string {
  const visible = text.replace(/^[\s>/<[\]]+|[\s[\]]+$/g, '').trim();
  return visible.toLowerCase() === label.toLowerCase() ? label : `${visible} (${label})`;
}

type CrypticProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  copy: { text: string; label: string };
  vars?: Record<string, string | number>;
  icon?: IconName;
  variant?: 'primary' | 'ghost' | 'quiet' | 'danger';
  size?: 'md' | 'lg';
};

export function CrypticButton({ copy, vars, icon, variant = 'ghost', size = 'md', className, ...rest }: CrypticProps) {
  const text = t(copy.text, vars);
  const label = t(copy.label, vars);
  const prompt = text.startsWith('> ');
  return (
    <button
      type="button"
      {...rest}
      className={['btn', `btn-${variant}`, size === 'lg' ? 'btn-lg' : '', className].filter(Boolean).join(' ')}
      aria-label={crypticName(text, label)}
    >
      {icon ? <Icon name={icon} size={18} /> : null}
      {prompt ? <span className="btn-prompt" aria-hidden="true">&gt;</span> : null}
      <span>{prompt ? text.slice(2) : text}</span>
    </button>
  );
}

export function Stars({ count, size = 16, className }: { count: number; size?: number; className?: string }) {
  return (
    <span className={className ? `stars ${className}` : 'stars'} role="img" aria-label={t(S.common.stars, { n: count })}>
      {[1, 2, 3].map((i) => (
        <Icon key={i} name={i <= count ? 'starFilled' : 'star'} size={size} className={i <= count ? 'is-on' : 'is-off'} />
      ))}
    </span>
  );
}

export function VisuallyHidden({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <span className="sr-only" id={id}>
      {children}
    </span>
  );
}

/** Native modal dialog: real focus trap, Esc to close, focus returns to the opener. */
export function Dialog({
  open,
  onClose,
  labelledBy,
  describedBy,
  className,
  dismissible = true,
  children,
}: {
  open: boolean;
  onClose: () => void;
  labelledBy: string;
  describedBy?: string;
  className?: string;
  dismissible?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialog.showModal();
      const target =
        dialog.querySelector<HTMLElement>('[data-autofocus]') ??
        dialog.querySelector<HTMLElement>('button, [href], input, textarea, select, [tabindex]:not([tabindex="-1"])');
      target?.focus({ preventScroll: true });
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    // Focus goes back to whatever opened the dialog. If that is gone (or was the page
    // itself), it goes to the screen's main control: leaving it on <body> strands
    // keyboard users in Safari, where Tab from a closed dialog goes nowhere.
    const restore = () => {
      const back = opener.current;
      if (back && back.isConnected && back !== document.body) {
        back.focus({ preventScroll: true });
        return;
      }
      const main = document.getElementById('main');
      const fallback = main?.querySelector<HTMLElement>('[data-autofocus]:not([disabled])') ?? main?.querySelector<HTMLElement>('h1');
      fallback?.focus({ preventScroll: true });
    };
    dialog.addEventListener('close', restore);
    return () => dialog.removeEventListener('close', restore);
  }, []);

  return (
    <dialog
      ref={ref}
      className={className ? `dialog ${className}` : 'dialog'}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      onCancel={(event) => {
        event.preventDefault();
        if (dismissible) onClose();
      }}
      onClick={(event) => {
        if (dismissible && event.target === event.currentTarget) onClose();
      }}
    >
      {open ? children : null}
    </dialog>
  );
}

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+=/<>';

/** Text that decodes itself into place. Screen readers get the plain text at once. */
export function Scramble({ text, play, reduced, as: Tag = 'span', className }: { text: string; play: boolean; reduced: boolean; as?: 'span' | 'p'; className?: string }) {
  const [shown, setShown] = useState(play && !reduced ? '' : text);
  useEffect(() => {
    if (!play || reduced) {
      setShown(text);
      return;
    }
    let frame = 0;
    const total = Math.min(36, 10 + Math.ceil(text.length / 6));
    const id = window.setInterval(() => {
      frame += 1;
      const settled = Math.floor((frame / total) * text.length);
      setShown(
        text
          .split('')
          .map((ch, i) => (i < settled || ch === ' ' ? ch : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]))
          .join(''),
      );
      if (frame >= total) {
        window.clearInterval(id);
        setShown(text);
      }
    }, 28);
    return () => window.clearInterval(id);
  }, [text, play, reduced]);

  return (
    <Tag className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{shown}</span>
    </Tag>
  );
}

export function formatTime(iso: string | undefined | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
