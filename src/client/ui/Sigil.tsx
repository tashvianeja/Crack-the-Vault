/**
 * A guard is never a face: it is a glowing geometric sigil. It breathes slowly
 * when calm, flickers when suspicious and burns red when alarmed. The mood is
 * also given as text next to it, so colour and motion are never the only signal.
 */
import type { Mood, SigilColor, SigilShape } from '@/lib/shared/types';

function polygon(sides: number, radius: number, rotation = -90): string {
  return Array.from({ length: sides }, (_, i) => {
    const angle = ((rotation + (360 / sides) * i) * Math.PI) / 180;
    return `${(50 + radius * Math.cos(angle)).toFixed(2)},${(50 + radius * Math.sin(angle)).toFixed(2)}`;
  }).join(' ');
}

function ticks(count: number, inner: number, outer: number): string {
  return Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    return `M${(50 + inner * c).toFixed(2)} ${(50 + inner * s).toFixed(2)}L${(50 + outer * c).toFixed(2)} ${(50 + outer * s).toFixed(2)}`;
  }).join('');
}

function spiral(): string {
  const points: string[] = [];
  for (let i = 0; i <= 120; i += 1) {
    const t = (i / 120) * Math.PI * 6;
    const r = 4 + (t / (Math.PI * 6)) * 36;
    points.push(`${(50 + r * Math.cos(t)).toFixed(2)} ${(50 + r * Math.sin(t)).toFixed(2)}`);
  }
  return `M${points.join('L')}`;
}

function wave(phase: number, amplitude: number): string {
  const points: string[] = [];
  for (let x = 14; x <= 86; x += 2) {
    const y = 50 + amplitude * Math.sin(((x - 14) / 72) * Math.PI * 3 + phase) * Math.sin(((x - 14) / 72) * Math.PI);
    points.push(`${x} ${y.toFixed(2)}`);
  }
  return `M${points.join('L')}`;
}

const lattice = (() => {
  const dots: Array<[number, number]> = [];
  for (let x = 18; x <= 82; x += 16) for (let y = 18; y <= 82; y += 16) if ((x - 50) ** 2 + (y - 50) ** 2 <= 34 ** 2) dots.push([x, y]);
  return dots;
})();

const shapes: Record<SigilShape, React.ReactNode> = {
  rings: (
    <>
      <circle cx="50" cy="50" r="44" className="s-line" />
      <g className="s-spin">
        <circle cx="50" cy="50" r="32" className="s-line" strokeDasharray="5 7" />
      </g>
      <circle cx="50" cy="50" r="18" className="s-line" />
      <circle cx="50" cy="50" r="7" className="s-core" />
    </>
  ),
  hexagon: (
    <>
      <polygon points={polygon(6, 44)} className="s-line" />
      <g className="s-spin">
        <polygon points={polygon(6, 28, 0)} className="s-line" />
      </g>
      <polygon points={polygon(6, 10)} className="s-core" />
    </>
  ),
  triangle: (
    <>
      <polygon points={polygon(3, 44)} className="s-line" />
      <g className="s-spin s-slow">
        <polygon points={polygon(3, 24, 90)} className="s-line" />
      </g>
      <circle cx="50" cy="50" r="6" className="s-core" />
    </>
  ),
  wave: (
    <>
      <circle cx="50" cy="50" r="44" className="s-line" />
      <path d={wave(0, 16)} className="s-line s-wave" />
      <path d={wave(Math.PI, 9)} className="s-line s-faint s-wave s-wave-b" />
    </>
  ),
  core: (
    <>
      <circle cx="50" cy="50" r="44" className="s-line" strokeDasharray="2 5" />
      <g className="s-spin">
        <path d={ticks(12, 26, 36)} className="s-line" />
      </g>
      <circle cx="50" cy="50" r="15" className="s-core s-throb" />
    </>
  ),
  diamond: (
    <>
      <polygon points={polygon(4, 44)} className="s-line" />
      <g className="s-spin s-slow">
        <polygon points={polygon(4, 26, 0)} className="s-line" />
      </g>
      <polygon points={polygon(4, 9)} className="s-core" />
    </>
  ),
  lattice: (
    <>
      <circle cx="50" cy="50" r="44" className="s-line" />
      <g className="s-scan">
        {lattice.map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={x === 50 && y === 50 ? 5 : 2.6} className="s-core" />
        ))}
      </g>
    </>
  ),
  spiral: (
    <>
      <circle cx="50" cy="50" r="44" className="s-line" />
      <g className="s-spin s-slow">
        <path d={spiral()} className="s-line" />
      </g>
      <circle cx="50" cy="50" r="4" className="s-core" />
    </>
  ),
  orbit: (
    <>
      <g className="s-spin">
        <ellipse cx="50" cy="50" rx="44" ry="17" className="s-line" transform="rotate(30 50 50)" />
        <circle cx="88.1" cy="72" r="3.5" className="s-core" />
      </g>
      <g className="s-spin s-rev">
        <ellipse cx="50" cy="50" rx="44" ry="17" className="s-line" transform="rotate(-30 50 50)" />
        <circle cx="11.9" cy="72" r="3.5" className="s-core" />
      </g>
      <circle cx="50" cy="50" r="9" className="s-core s-throb" />
    </>
  ),
  shard: (
    <>
      <polygon points="50,5 73,30 65,90 35,95 25,38" className="s-line" />
      <path d="M50 5L48 52L65 90M48 52L25 38M48 52L35 95" className="s-line s-faint" />
      <circle cx="48" cy="52" r="4.5" className="s-core s-throb" />
    </>
  ),
};

export function Sigil({
  shape,
  color,
  mood = 'calm',
  size = 96,
  className,
}: {
  shape: SigilShape;
  color: SigilColor;
  mood?: Mood;
  size?: number;
  className?: string;
}) {
  return (
    <span
      className={className ? `sigil ${className}` : 'sigil'}
      data-sigil-color={mood === 'alarmed' ? 'red' : color}
      data-mood={mood}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 100 100" width={size} height={size} focusable="false">
        {shapes[shape]}
      </svg>
    </span>
  );
}
