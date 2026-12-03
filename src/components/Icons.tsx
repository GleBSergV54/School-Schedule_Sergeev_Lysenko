import type { ReactNode } from 'react';

type IconProps = { size?: number };

function Svg({ size = 18, children }: IconProps & { children: ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

const stroke = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2.2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

export function IconCheck({ size }: IconProps) {
  return (
    <Svg size={size}>
      <path d="M5 12.5 9.2 17 19 7" {...stroke} />
    </Svg>
  );
}

export function IconAlert({ size }: IconProps) {
  return (
    <Svg size={size}>
      <path d="M12 4.5 3.5 19.5h17L12 4.5Z" {...stroke} />
      <path d="M12 10v4.2" {...stroke} />
      <path d="M12 17.2h.01" {...stroke} />
    </Svg>
  );
}

export function IconClock({ size }: IconProps) {
  return (
    <Svg size={size}>
      <circle cx="12" cy="12" r="8" {...stroke} />
      <path d="M12 8v4.5l3 2" {...stroke} />
    </Svg>
  );
}

export function IconCalendar({ size }: IconProps) {
  return (
    <Svg size={size}>
      <rect x="4" y="5" width="16" height="15" rx="2" {...stroke} />
      <path d="M8 3.5v3M16 3.5v3M4 10h16" {...stroke} />
    </Svg>
  );
}

export function IconPlus({ size = 18 }: IconProps) {
  return (
    <Svg size={size}>
      <path d="M12 5v14M5 12h14" {...stroke} />
    </Svg>
  );
}

export function IconChevron({ direction }: { direction: 'left' | 'right' }) {
  const d = direction === 'left' ? 'M14.5 5 7.5 12l7 7' : 'M9.5 5l7 7-7 7';
  return (
    <Svg size={22}>
      <path d={d} {...stroke} />
    </Svg>
  );
}
