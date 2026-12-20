/** One line-icon set for the map markers and the panel: 16×16, drawn with the current colour. */
const PATHS = {
  river: "M1 6c2-2 4 2 6 0s4-2 6 0 2 1 2 1M1 10.5c2-2 4 2 6 0s4-2 6 0 2 1 2 1",
  hq: "M3 15V5h7v10M10 8h3v7M1.5 15h13M5 7.5h3M5 10h3M6 5V1.5h3.5V3.5H6",
  terminal: "M1.5 2.5h13v8.5h-13zM5 14.5h6M8 11v3.5M4 5.5l2 1.5-2 1.5M7.5 8.5h3",
  archive: "M1.5 5.5 8 2l6.5 3.5M3 6.5v6.5M6 6.5v6.5M10 6.5v6.5M13 6.5v6.5M1.5 14h13",
  safehouse: "M1.5 8 8 2.5 14.5 8M3.5 6.5V14h9V6.5M6.5 14v-3.5h3V14",
  garage: "M1.5 14V6L8 2.5 14.5 6v8M4 14V9h8v5M4 11.5h8",
  lock: "M4 7.5h8V14H4zM5.75 7.5V5.5a2.25 2.25 0 0 1 4.5 0v2",
  quiet: "M1.5 4h13v8.5h-13zM1.5 4 8 9l6.5-5",
  payroll: "M1.5 14V5H5v9M6.25 14V5h3.5v9M11 14V5h3.5v9M1 14h14",
  lasttrain: "M8 1.75a6.25 6.25 0 1 0 0 12.5 6.25 6.25 0 0 0 0-12.5zM8 4.5V8l2.5 1.75",
  audit: "M10.5 1.75a3.75 3.75 0 1 1-3.1 5.85L2 13v1.75h2v-1.5h1.5v-1.5L7.1 10.1M11.25 4.75h.01",
  thin: "M8 1.75a6.25 6.25 0 1 0 0 12.5 6.25 6.25 0 0 0 0-12.5zM5 8h6",
  glass: "M1.5 7 8 2l6.5 5v7.5h-13zM8 2v12.5M1.5 10.5h13",
  watcher: "M1 8s2.5-4.75 7-4.75S15 8 15 8s-2.5 4.75-7 4.75S1 8 1 8zM8 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4z",
  operation: "M1 11.5h14M2.5 11.5V6.5M13.5 11.5V6.5M2.5 6.5q5.5 6 11 0M5.5 11.5V9.5M8 11.5v-1.25M10.5 11.5V9.5",
  sun: "M8 4.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM8 1v1.5M8 13.5V15M1 8h1.5M13.5 8H15M3 3l1 1M12 12l1 1M3 13l1-1M12 4l1-1",
  dusk: "M2 11.5h12M4.5 11.5a3.5 3.5 0 0 1 7 0M8 4v2M3.5 6.5l1.25 1.25M12.5 6.5l-1.25 1.25M1 14h14",
  moon: "M13 10A6 6 0 0 1 6 3a6 6 0 1 0 7 7z",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 16, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" className={`icon ${className ?? ""}`} aria-hidden fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name]} />
    </svg>
  );
}

/** For drawing inside another SVG (map markers). */
export const iconPath = (name: IconName) => PATHS[name];
