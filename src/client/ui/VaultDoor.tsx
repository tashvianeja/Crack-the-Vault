/**
 * The vault door. Two layers: the lit interior and the door itself, so the door
 * can swing open on a hinge with a CSS 3D transform on an HTML element (3D
 * transforms on SVG children are unreliable across browsers).
 * `dial` nudges the tick ring one notch per keypad press.
 */
import { useId } from 'react';

export type DoorState = 'idle' | 'denied' | 'open' | 'sealed';

const TICKS = Array.from({ length: 60 }, (_, i) => {
  const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
  const inner = i % 5 === 0 ? 55 : 60;
  return `M${(100 + inner * Math.cos(a)).toFixed(2)} ${(100 + inner * Math.sin(a)).toFixed(2)}L${(100 + 67 * Math.cos(a)).toFixed(2)} ${(100 + 67 * Math.sin(a)).toFixed(2)}`;
}).join('');

const BOLTS = Array.from({ length: 8 }, (_, i) => (i / 8) * 360 + 22.5);

export function VaultDoor({
  state = 'idle',
  dial = 0,
  size,
  ambient = false,
  className,
}: {
  state?: DoorState;
  dial?: number;
  /** Pixel size. Leave out to size the door from CSS. */
  size?: number;
  /** Slow idle rotation (title screen). Stopped by reduce motion. */
  ambient?: boolean;
  className?: string;
}) {
  const glowId = `vd-glow-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <div
      className={['vault-door', ambient ? 'is-ambient' : '', className].filter(Boolean).join(' ')}
      data-state={state}
      style={size ? { width: size, height: size } : undefined}
      aria-hidden="true"
    >
      <svg className="vd-interior" viewBox="0 0 200 200" focusable="false">
        <defs>
          <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" style={{ stopColor: 'var(--c-lime)', stopOpacity: 0.9 }} />
            <stop offset="55%" style={{ stopColor: 'var(--c-lime)', stopOpacity: 0.25 }} />
            <stop offset="100%" style={{ stopColor: 'var(--c-bg)', stopOpacity: 0 }} />
          </radialGradient>
        </defs>
        <circle cx="100" cy="100" r="96" className="vd-frame" />
        <circle cx="100" cy="100" r="80" className="vd-hole" />
        <circle cx="100" cy="100" r="78" fill={`url(#${glowId})`} className="vd-light" />
        {BOLTS.map((deg) => (
          <rect key={deg} x="97" y="6" width="6" height="9" className="vd-bolt" transform={`rotate(${deg} 100 100)`} />
        ))}
      </svg>
      <div className="vd-door">
        <svg viewBox="0 0 200 200" focusable="false">
          <circle cx="100" cy="100" r="80" className="vd-plate" />
          <circle cx="100" cy="100" r="74" className="vd-rim" />
          <g className="vd-dial" style={{ transform: `rotate(${dial * 6}deg)` }}>
            <g className="vd-dial-spin">
              <path d={TICKS} className="vd-ticks" />
              <polygon points="100,28 96,20 104,20" className="vd-index" />
            </g>
          </g>
          <g className="vd-handle">
            {[0, 120, 240].map((deg) => (
              <g key={deg} transform={`rotate(${deg} 100 100)`}>
                <rect x="97" y="56" width="6" height="34" className="vd-spoke" />
                <circle cx="100" cy="53" r="5.5" className="vd-knob" />
              </g>
            ))}
            <circle cx="100" cy="100" r="15" className="vd-hub" />
            <circle cx="100" cy="100" r="5" className="vd-led" />
          </g>
        </svg>
      </div>
    </div>
  );
}
