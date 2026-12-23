import type { SVGProps } from 'react';

/**
 * One consistent icon family for the admin nav — single-weight line icons,
 * geometric, no fill. Kept as inline SVGs (no icon package) to match the
 * project's existing "no extra dependency for a handful of shapes" pattern.
 */
type IconProps = SVGProps<SVGSVGElement>;

const base = {
  // Decorative: every consumer (sidebar-nav, admin-mobile-nav) already
  // labels the link with visible text, so an unlabeled graphic here just
  // adds a redundant utterance per nav item.
  'aria-hidden': true,
  viewBox: '0 0 20 20',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

export function IconDashboard(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="2.75" y="2.75" width="6" height="6" rx="0.5" />
      <rect x="11.25" y="2.75" width="6" height="6" rx="0.5" />
      <rect x="2.75" y="11.25" width="6" height="6" rx="0.5" />
      <rect x="11.25" y="11.25" width="6" height="6" rx="0.5" />
    </svg>
  );
}

export function IconReservas(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="2.75" y="3.5" width="14.5" height="13" rx="0.5" />
      <path d="M2.75 7.75h14.5" />
      <path d="M6.5 11.25l1.75 1.75L11.5 9.5" />
    </svg>
  );
}

export function IconCalendario(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="2.75" y="3.75" width="14.5" height="13.5" rx="0.5" />
      <path d="M2.75 7.75h14.5" />
      <path d="M6.25 2.25v3" />
      <path d="M13.75 2.25v3" />
    </svg>
  );
}

export function IconServicios(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M10 2.5c1.6 3 2.7 5.4 2.7 7.4a2.7 2.7 0 1 1-5.4 0C7.3 7.9 8.4 5.5 10 2.5Z" />
      <path d="M10 13.6v4" />
    </svg>
  );
}

export function IconProfesionales(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="10" cy="6.5" r="3" />
      <path d="M3.75 17c0-3.3 2.8-5.75 6.25-5.75S16.25 13.7 16.25 17" />
    </svg>
  );
}

export function IconHorarios(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="10" cy="10" r="7.25" />
      <path d="M10 5.75V10l3 2" />
    </svg>
  );
}

export function IconContenido(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M5.5 2.75h6.25L16 6.5v10.75a0.5.5 0 0 1-.5.5h-10a0.5.5 0 0 1-.5-.5V3.25a0.5.5 0 0 1 .5-.5Z" />
      <path d="M11.5 2.75V6.5H16" />
      <path d="M7 10.5h6" />
      <path d="M7 13.5h6" />
    </svg>
  );
}

/** Checklist — the pre-launch readiness review. */
export function IconPublicacion(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M2.75 5.25 4 6.5l2.25-2.25" />
      <path d="M2.75 10 4 11.25 6.25 9" />
      <path d="M2.75 14.75 4 16l2.25-2.25" />
      <path d="M9.25 5.25h8" />
      <path d="M9.25 10h8" />
      <path d="M9.25 14.75h8" />
    </svg>
  );
}

/** Account / credentials. */
export function IconCuenta(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="10" cy="6.75" r="3.25" />
      <path d="M3.75 17.25a6.25 6.25 0 0 1 12.5 0" />
    </svg>
  );
}

/** Una regla de horas con un lugar vacío en el medio. */
export function IconHuecos(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M2.75 5.5h4.5v6h-4.5zM12.75 5.5h4.5v6h-4.5z" />
      <path d="M2.75 14.5h14.5" />
      <path d="M10 7v3M8.5 8.5h3" />
    </svg>
  );
}
