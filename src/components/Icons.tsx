import React from "react";

interface IconProps {
  className?: string;
  style?: React.CSSProperties;
}

const baseProps = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function IconBookOpen({ className = "h-4 w-4", style }: IconProps) {
  return (
    <svg {...baseProps} className={className} style={style}>
      <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
      <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
    </svg>
  );
}

export function IconGitMerge({ className = "h-4 w-4", style }: IconProps) {
  return (
    <svg {...baseProps} className={className} style={style}>
      <circle cx="18" cy="18" r="3" />
      <circle cx="6" cy="6" r="3" />
      <path d="M6 21V9a9 9 0 0 0 9 9" />
    </svg>
  );
}

export function IconInbox({ className = "h-4 w-4", style }: IconProps) {
  return (
    <svg {...baseProps} className={className} style={style}>
      <polyline points="22 12 16 12 14 15 10 15 8 12 2 12" />
      <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
    </svg>
  );
}

export function IconSparkles({ className = "h-4 w-4", style }: IconProps) {
  return (
    <svg {...baseProps} className={className} style={style}>
      <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
    </svg>
  );
}

export function IconSearch({ className = "h-4 w-4", style }: IconProps) {
  return (
    <svg {...baseProps} className={className} style={style}>
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  );
}

export function IconPlus({ className = "h-4 w-4", style }: IconProps) {
  return (
    <svg {...baseProps} className={className} style={style}>
      <path d="M5 12h14" />
      <path d="M12 5v14" />
    </svg>
  );
}

export function IconCheck({ className = "h-4 w-4", style }: IconProps) {
  return (
    <svg {...baseProps} className={className} style={style}>
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

export function IconX({ className = "h-4 w-4", style }: IconProps) {
  return (
    <svg {...baseProps} className={className} style={style}>
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}

export function IconPlay({ className = "h-4 w-4", style }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} style={style}>
      <polygon points="6 3 20 12 6 21 6 3" />
    </svg>
  );
}

export function IconLightbulb({ className = "h-4 w-4", style }: IconProps) {
  return (
    <svg {...baseProps} className={className} style={style}>
      <path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" />
      <path d="M9 18h6" />
      <path d="M10 22h4" />
    </svg>
  );
}

export function IconCopy({ className = "h-4 w-4", style }: IconProps) {
  return (
    <svg {...baseProps} className={className} style={style}>
      <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </svg>
  );
}

export function IconArrowUpRight({ className = "h-4 w-4", style }: IconProps) {
  return (
    <svg {...baseProps} className={className} style={style}>
      <path d="M7 7h10v10" />
      <path d="M7 17 17 7" />
    </svg>
  );
}

export function IconLayoutGrid({ className = "h-4 w-4", style }: IconProps) {
  return (
    <svg {...baseProps} className={className} style={style}>
      <rect width="7" height="7" x="3" y="3" rx="1" />
      <rect width="7" height="7" x="14" y="3" rx="1" />
      <rect width="7" height="7" x="14" y="14" rx="1" />
      <rect width="7" height="7" x="3" y="14" rx="1" />
    </svg>
  );
}

export function IconList({ className = "h-4 w-4", style }: IconProps) {
  return (
    <svg {...baseProps} className={className} style={style}>
      <line x1="8" x2="21" y1="6" y2="6" />
      <line x1="8" x2="21" y1="12" y2="12" />
      <line x1="8" x2="21" y1="18" y2="18" />
      <line x1="3" x2="3.01" y1="6" y2="6" />
      <line x1="3" x2="3.01" y1="12" y2="12" />
      <line x1="3" x2="3.01" y1="18" y2="18" />
    </svg>
  );
}

export function IconTerminal({ className = "h-4 w-4", style }: IconProps) {
  return (
    <svg {...baseProps} className={className} style={style}>
      <polyline points="4 17 10 11 4 5" />
      <line x1="12" x2="20" y1="19" y2="19" />
    </svg>
  );
}

export function IconTrash({ className = "h-4 w-4", style }: IconProps) {
  return (
    <svg {...baseProps} className={className} style={style}>
      <path d="M3 6h18" />
      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
    </svg>
  );
}

export function IconImagePlus({ className = "h-4 w-4", style }: IconProps) {
  return (
    <svg {...baseProps} className={className} style={style}>
      <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7" />
      <line x1="16" x2="22" y1="5" y2="5" />
      <line x1="19" x2="19" y1="2" y2="8" />
      <circle cx="9" cy="9" r="2" />
      <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
    </svg>
  );
}

export function IconAlertCircle({ className = "h-4 w-4", style }: IconProps) {
  return (
    <svg {...baseProps} className={className} style={style}>
      <circle cx="12" cy="12" r="10" />
      <line x1="12" x2="12" y1="8" y2="12" />
      <line x1="12" x2="12.01" y1="16" y2="16" />
    </svg>
  );
}

export function IconPencil({ className = "h-4 w-4", style }: IconProps) {
  return (
    <svg {...baseProps} className={className} style={style}>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
    </svg>
  );
}
