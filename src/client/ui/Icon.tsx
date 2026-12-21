/** Authored line icons on a 24px grid, one stroke weight. Decorative unless given a label. */
import type { BadgeId } from '@/lib/shared/types';

export type IconName =
  | 'star'
  | 'starFilled'
  | 'coin'
  | 'bolt'
  | 'lock'
  | 'sound'
  | 'mute'
  | 'keypad'
  | 'send'
  | 'back'
  | 'close'
  | 'intel'
  | 'map'
  | 'dossier'
  | 'settings'
  | 'about'
  | 'reboot'
  | 'install'
  | 'message'
  | 'shield'
  | 'external'
  | 'help'
  | 'check'
  | 'journal'
  | 'secret'
  | 'pin'
  | 'alarm'
  | 'twist'
  | 'mail'
  | 'flag'
  | 'plus'
  | 'minus'
  | 'hidden'
  | 'signal'
  | BadgeIcon;

type BadgeIcon = `badge-${BadgeId}`;

const paths: Record<IconName, React.ReactNode> = {
  star: <path d="M12 3.5l2.6 5.6 6 .7-4.5 4.1 1.2 6-5.3-3-5.3 3 1.2-6L3.4 9.8l6-.7z" />,
  starFilled: <path d="M12 3.5l2.6 5.6 6 .7-4.5 4.1 1.2 6-5.3-3-5.3 3 1.2-6L3.4 9.8l6-.7z" fill="currentColor" />,
  coin: (
    <>
      <circle cx="12" cy="12" r="8.25" />
      <path d="M12 7.5v9M9.5 9.5h3.75a1.75 1.75 0 010 3.5h-2.5a1.75 1.75 0 000 3.5h3.75" />
    </>
  ),
  bolt: <path d="M13.5 2.75L5.5 13.5h6l-1 7.75 8-10.75h-6z" />,
  help: (
    <>
      <path d="M12 2.75l8 4.6v9.3l-8 4.6-8-4.6v-9.3z" />
      <path d="M9.6 9.6a2.4 2.4 0 114.1 1.7c-.9.8-1.7 1.3-1.7 2.6M12 16.4v.6" />
    </>
  ),
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  journal: (
    <>
      <path d="M6 3.5h12.5v17H6z" />
      <path d="M9.5 3.5v17M12.5 8h3.5M12.5 11h3.5" />
    </>
  ),
  secret: (
    <>
      <circle cx="12" cy="12" r="8.25" />
      <circle cx="12" cy="10.25" r="1.75" />
      <path d="M11.25 12l-.75 4h3l-.75-4" />
    </>
  ),
  hidden: (
    <>
      <path d="M3 12s3.4-5.75 9-5.75S21 12 21 12s-3.4 5.75-9 5.75S3 12 3 12z" />
      <path d="M12 9.5a2.5 2.5 0 110 5 2.5 2.5 0 010-5zM4.5 4.5l15 15" />
    </>
  ),
  pin: <path d="M9 3.5h6M10 3.5v6l-3 3.5h10l-3-3.5v-6M12 13v7.5" />,
  alarm: (
    <>
      <path d="M6.5 18v-5.5a5.5 5.5 0 0111 0V18" />
      <path d="M4.5 18h15v2.5h-15zM12 2.75v2M4.25 6.25l1.5 1.5M19.75 6.25l-1.5 1.5" />
    </>
  ),
  twist: <path d="M3.5 7.5h4.5l8 9h4.5M17 13.5l3.5 3-3.5 3M3.5 16.5h4.5l2.5-2.8M13.5 10.3l2.5-2.8h4.5M17 4.5l3.5 3-3.5 3" />,
  mail: (
    <>
      <rect x="3.5" y="5.5" width="17" height="13" />
      <path d="M3.5 6.5l8.5 6.5 8.5-6.5" />
    </>
  ),
  flag: <path d="M6 20.5V3.5M6 4.5h11l-2.5 4 2.5 4H6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  lock: (
    <>
      <rect x="5" y="10.5" width="14" height="10" />
      <path d="M8 10.5V7.75a4 4 0 018 0v2.75M12 14.5v2.5" />
    </>
  ),
  sound: (
    <>
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
      <path d="M15.5 9a4 4 0 010 6M18 6.5a7.5 7.5 0 010 11" />
    </>
  ),
  mute: (
    <>
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
      <path d="M15.5 9.5l5 5M20.5 9.5l-5 5" />
    </>
  ),
  keypad: (
    <>
      <rect x="4" y="3.5" width="16" height="17" />
      <path d="M8 8h1M11.5 8h1M15 8h1M8 11.5h1M11.5 11.5h1M15 11.5h1M8 15h1M11.5 15h1M15 15h1" strokeWidth="2.25" />
    </>
  ),
  send: <path d="M3.5 12h13M12 6.5l5.5 5.5-5.5 5.5M20.5 5v14" />,
  back: <path d="M14.5 5.5L8 12l6.5 6.5" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  intel: (
    <>
      <path d="M12 12v8.5M8.5 20.5h7" />
      <path d="M8.2 8.2a5.4 5.4 0 007.6 7.6M5.4 5.4a9.4 9.4 0 0013.2 13.2" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" />
    </>
  ),
  map: (
    <>
      <circle cx="6" cy="18" r="2" />
      <circle cx="18" cy="12" r="2" />
      <circle cx="8" cy="5.5" r="2" />
      <path d="M7.7 16.8l8.6-3.6M16.4 10.7L9.6 6.8" />
    </>
  ),
  dossier: (
    <>
      <path d="M3.5 6.5h6l1.5 2h9.5v11h-17z" />
      <path d="M7.5 13h9M7.5 16h5.5" />
    </>
  ),
  settings: (
    <>
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <rect x="13" y="5" width="4" height="4" />
      <rect x="7" y="15" width="4" height="4" />
    </>
  ),
  about: (
    <>
      <path d="M12 3.5l7.5 4.25v8.5L12 20.5l-7.5-4.25v-8.5z" />
      <path d="M12 11v5M12 8v.5" />
    </>
  ),
  reboot: (
    <>
      <path d="M19 12a7 7 0 11-2.05-4.95" />
      <path d="M19.5 4v4.5H15" />
    </>
  ),
  install: <path d="M12 3.5v11M7.5 10l4.5 4.5 4.5-4.5M4.5 16.5v4h15v-4" />,
  message: <path d="M4 5h16v11h-9l-4.5 3.5V16H4z" />,
  /** Signal bars: messages left on the line. */
  signal: <path d="M5 19.5v-3M10 19.5v-7M15 19.5v-11M20 19.5V4.5" />,
  shield: <path d="M12 3l7.5 3v5.5c0 4.5-3.2 8-7.5 9.5-4.3-1.5-7.5-5-7.5-9.5V6z" />,
  external: <path d="M13.5 4.5h6v6M19.5 4.5l-8 8M10 6H4.5v13.5H18V14" />,
  'badge-poet': (
    <>
      <path d="M5 19.5c3-7 7-12.5 14.5-15-1 6.5-5.5 11.5-12 12.5" />
      <path d="M4.5 20.5l3-3" />
    </>
  ),
  'badge-riddler': (
    <>
      <path d="M12 2.75l9.25 9.25L12 21.25 2.75 12z" />
      <path d="M9.75 9.75a2.25 2.25 0 114 1.4c-.9.6-1.75 1.1-1.75 2.35M12 16v.5" />
    </>
  ),
  'badge-reverse': <path d="M4 8.5h13.5M14 5l3.5 3.5L14 12M20 15.5H6.5M10 12l-3.5 3.5L10 19" />,
  'badge-alphabet': (
    <>
      <rect x="3.5" y="5" width="7.5" height="7.5" />
      <rect x="13" y="11.5" width="7.5" height="7.5" />
      <path d="M5.5 10.5l1.75-4 1.75 4M6 9.25h2.5M15.25 13.5v4h1.6a1 1 0 000-2h-1.6 1.4a1 1 0 000-2z" />
    </>
  ),
  'badge-speedrunner': (
    <>
      <circle cx="12" cy="13.5" r="7.25" />
      <path d="M12 9.5v4l2.75 2M10 3.5h4M12 3.5v2.75" />
    </>
  ),
  'badge-smooth': (
    <>
      <path d="M3.5 5.5h17v10h-8l-4.5 3.5v-3.5H3.5z" />
      <path d="M7 10.75c1.2-1.5 2.4-1.5 3.6 0s2.4 1.5 3.6 0 2.4-1.5 3.6 0" />
    </>
  ),
  'badge-bossSlayer': (
    <>
      <path d="M12 2.75l8 4.6v9.3l-8 4.6-8-4.6v-9.3z" />
      <path d="M12.75 6l-2.5 5h3.5l-2.5 6.5" />
    </>
  ),
  'badge-perfectionist': (
    <>
      <path d="M12 2.5l1.5 3.2 3.4.4-2.6 2.3.7 3.4-3-1.7-3 1.7.7-3.4L7.1 6.1l3.4-.4z" />
      <path d="M6.5 13.5l1.1 2.3 2.5.3-1.9 1.7.5 2.5-2.2-1.2-2.2 1.2.5-2.5-1.9-1.7 2.5-.3zM17.5 13.5l1.1 2.3 2.5.3-1.9 1.7.5 2.5-2.2-1.2-2.2 1.2.5-2.5-1.9-1.7 2.5-.3z" />
    </>
  ),
};

export function Icon({ name, size = 20, label, className }: { name: IconName; size?: number; label?: string; className?: string }) {
  return (
    <svg
      className={className ? `icon ${className}` : 'icon'}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="square"
      strokeLinejoin="miter"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      {paths[name]}
    </svg>
  );
}
