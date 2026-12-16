// The icon set.
//
// These are drawn in the style of Lucide: a 24×24 grid, a 2 px stroke and
// round caps and joins, so the weight matches the text beside them.

type IconProps = {
  className?: string
  size?: number
}

function Icon({ className, size = 20, children }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  )
}

export function SearchIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </Icon>
  )
}

export function MenuIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M3 6h18" />
      <path d="M3 12h18" />
      <path d="M3 18h18" />
    </Icon>
  )
}

export function CloseIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </Icon>
  )
}

export function SparkleIcon(props: IconProps) {
  return (
    <Icon {...props}>
      {/* A four-pointed sparkle with concave sides, not a rayed circle:
          the sun and the moon buttons sit next to this one, and a
          sun-like shape here would be read as a second appearance
          control. */}
      <path d="M12 3c.45 3.6 2.4 5.55 6 6-3.6.45-5.55 2.4-6 6-.45-3.6-2.4-5.55-6-6 3.6-.45 5.55-2.4 6-6Z" />
      <path d="M18 15.5c.28 1.6 1.15 2.47 2.75 2.75-1.6.28-2.47 1.15-2.75 2.75-.28-1.6-1.15-2.47-2.75-2.75 1.6-.28 2.47-1.15 2.75-2.75Z" />
    </Icon>
  )
}

export function RowsIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="3" y="4" width="18" height="6" rx="1.5" />
      <rect x="3" y="14" width="18" height="6" rx="1.5" />
    </Icon>
  )
}

export function SunIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2" />
      <path d="M12 20v2" />
      <path d="m4.9 4.9 1.4 1.4" />
      <path d="m17.7 17.7 1.4 1.4" />
      <path d="M2 12h2" />
      <path d="M20 12h2" />
      <path d="m6.3 17.7-1.4 1.4" />
      <path d="m19.1 4.9-1.4 1.4" />
    </Icon>
  )
}

export function MoonIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </Icon>
  )
}

export function ExternalLinkIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M15 3h6v6" />
      <path d="M10 14 21 3" />
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
    </Icon>
  )
}

export function GlobeIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3a15 15 0 0 1 0 18" />
      <path d="M12 3a15 15 0 0 0 0 18" />
    </Icon>
  )
}

export function GitHubIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
      <path d="M9 18c-4.51 2-5-2-7-2" />
    </Icon>
  )
}

export function ChevronDownIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="m6 9 6 6 6-6" />
    </Icon>
  )
}

export function CheckIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M20 6 9 17l-5-5" />
    </Icon>
  )
}

export function ArrowUpDownIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="m21 16-4 4-4-4" />
      <path d="M17 20V4" />
      <path d="m3 8 4-4 4 4" />
      <path d="M7 4v16" />
    </Icon>
  )
}

/* ---------- category symbols ---------- */

export function CodeIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="m16 18 6-6-6-6" />
      <path d="m8 6-6 6 6 6" />
    </Icon>
  )
}

export function GearIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v3" />
      <path d="M12 19v3" />
      <path d="m4.9 4.9 2.1 2.1" />
      <path d="m17 17 2.1 2.1" />
      <path d="M2 12h3" />
      <path d="M19 12h3" />
      <path d="m4.9 19.1 2.1-2.1" />
      <path d="m17 7 2.1-2.1" />
    </Icon>
  )
}

export function DatabaseIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <ellipse cx="12" cy="6" rx="8" ry="3" />
      <path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6" />
      <path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" />
    </Icon>
  )
}

export function BookIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" />
    </Icon>
  )
}

export function PenIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </Icon>
  )
}

export function PaletteIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="13.5" cy="6.5" r=".5" fill="currentColor" />
      <circle cx="17.5" cy="10.5" r=".5" fill="currentColor" />
      <circle cx="8.5" cy="7.5" r=".5" fill="currentColor" />
      <circle cx="6.5" cy="12.5" r=".5" fill="currentColor" />
      <path d="M12 2a10 10 0 0 0 0 20 2 2 0 0 0 2-2v-1a2 2 0 0 1 2-2h2a4 4 0 0 0 4-4 10 10 0 0 0-10-11Z" />
    </Icon>
  )
}

export function ShieldIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M20 13c0 5-3.5 7.5-7.7 8.9a1 1 0 0 1-.6 0C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.2-2.7a1.2 1.2 0 0 1 1.6 0C14.5 3.8 17 5 19 5a1 1 0 0 1 1 1Z" />
    </Icon>
  )
}

export function PeopleIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.9" />
      <path d="M16 3.1a4 4 0 0 1 0 7.8" />
    </Icon>
  )
}

export function FolderIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 20a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2Z" />
    </Icon>
  )
}

export function GridIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </Icon>
  )
}

/* ---------- platform symbols ---------- */

/* An apple, the mark the Mac platform is known by. */
export function AppleIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 8.5c-1.4-1.9-3.4-2.4-4.8-1.9C4.4 7.3 3 9.9 3 13.4c0 4.3 2.4 8.6 4.9 8.6 1.3 0 2-.9 4.1-.9s2.8.9 4.1.9c2.5 0 4.9-4.3 4.9-8.6 0-3.5-1.4-6.1-4.2-6.8-1.4-.5-3.4 0-4.8 1.9Z" />
      <path d="M12 6.5c0-1.9 1.4-3.5 3.3-3.7" />
    </Icon>
  )
}

/* A penguin, the mark the Linux platform is known by.
   Filled rather than outlined: at the 14 px the sidebar uses, a stroke
   outline loses its interior detail and reads as a blob. Two details do
   the work at that size — the beak juts out to one side, and the body
   flares out at the bottom. Without them the shape reads as a person. */
export function PenguinIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path
        fill="currentColor"
        fillRule="evenodd"
        stroke="none"
        d="M9.4 2.6a3.1 3.1 0 0 0-.3 6.1c-3.4 1.4-5.6 4.9-5.6 9.3 0 3.8 2.9 6.4 8.5 6.4s8.5-2.6 8.5-6.4c0-4.4-2.2-7.9-5.6-9.3a3.1 3.1 0 0 0-.3-6.1Z M11 5.9h3.2v1.3H11Z M12.2 6.2l3.5 1.3-3.5 1.3Z M11.3 15.9c-2.1 0-3.5-1.6-3.5-4.1 0-2.9 1.6-4.9 4.6-4.9s4.6 2 4.6 4.9c0 2.5-1.4 4.1-3.5 4.1Z"
      />
    </Icon>
  )
}

/* A window split into panes, the shape a desktop platform is drawn in. */
export function WindowIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="3" y="4" width="18" height="16" rx="1.5" />
      <path d="M12 4v16" />
      <path d="M3 12h18" />
    </Icon>
  )
}

/* A shell prompt, the shape a console platform arrives on. */
export function TerminalIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="m4 17 6-6-6-6" />
      <path d="M12 19h8" />
    </Icon>
  )
}

/* A terminal in a frame, for a tool that is itself a command line. */
export function SquareTerminalIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="m7 9 3 3-3 3" />
      <path d="M13 15h4" />
    </Icon>
  )
}

/* A puzzle piece, the shape a browser extension is installed as. */
export function PuzzleIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 5h6a2 2 0 0 1 4 0h6v6a2 2 0 0 0 0 4v4h-6a2 2 0 0 1-4 0H4Z" />
    </Icon>
  )
}

/* A robot head, the shape an Android platform is drawn as. */
export function BotIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="4" y="8" width="16" height="12" rx="3" />
      <path d="M12 8V4" />
      <path d="M8.5 14h.01" />
      <path d="M15.5 14h.01" />
    </Icon>
  )
}

/* A handset, the shape a mobile platform arrives on. */
export function PhoneIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="5" y="2" width="14" height="20" rx="2.5" />
      <path d="M12 18h.01" />
    </Icon>
  )
}

/* A package, the shape a container platform ships in. */
export function BoxIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
      <path d="m3.3 7 8.7 5 8.7-5" />
      <path d="M12 22V12" />
    </Icon>
  )
}

/* The Node.js mark: a hexagon with the letter in the middle.
   Outlined rather than solid: a filled hexagon is the only dark mass in
   a set of monoline icons, and at the 14 px the sidebar uses the
   knocked-out letter collapses into a slash. The outlined hexagon keeps
   the letter legible and the weight even with its neighbours. */
export function HexagonIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 2 21 7v10l-9 5-9-5V7Z" strokeWidth="2.6" />
      <path d="M9.4 16.4V8.2l5.2 8.2V8.2" strokeWidth="2.4" />
    </Icon>
  )
}

// The symbol that represents a platform in the sidebar. Each platform gets
// its own, so the icon carries meaning (sidebars.md › Best practices:
// icons should serve a clear purpose).
const PLATFORM_ICONS: Array<[string[], (props: IconProps) => JSX.Element]> = [
  [['mac'], AppleIcon],
  [['windows'], WindowIcon],
  [['linux'], PenguinIcon],
  [['web'], GlobeIcon],
  [['browser extension', 'extension'], PuzzleIcon],
  [['android'], BotIcon],
  [['ios'], PhoneIcon],
  [['docker', 'container'], BoxIcon],
  [['cli', 'command line', 'terminal'], SquareTerminalIcon],
  [['node'], HexagonIcon]
]

export function PlatformIcon({ platform, ...props }: IconProps & { platform: string }) {
  const lower = platform.toLowerCase()
  for (const [keywords, Component] of PLATFORM_ICONS) {
    if (keywords.some((keyword) => lower.includes(keyword))) {
      return <Component {...props} />
    }
  }
  return <GlobeIcon {...props} />
}

// The symbol that represents a category in the sidebar. Each category
// gets its own, so the icon carries meaning (sidebars.md › Best
// practices: icons should serve a clear purpose).
const CATEGORY_ICONS: Array<[string[], (props: IconProps) => JSX.Element]> = [
  [['developer', 'code'], CodeIcon],
  [['system', 'automation'], GearIcon],
  [['data', 'analytics'], DatabaseIcon],
  [['knowledge', 'reading', 'information'], BookIcon],
  [['text', 'writing'], PenIcon],
  [['media', 'creativity'], PaletteIcon],
  [['security', 'privacy'], ShieldIcon],
  [['communication'], PeopleIcon],
  [['file'], FolderIcon]
]

export function CategoryIcon({ category, ...props }: IconProps & { category: string }) {
  const lower = category.toLowerCase()
  for (const [keywords, Component] of CATEGORY_ICONS) {
    if (keywords.some((keyword) => lower.includes(keyword))) {
      return <Component {...props} />
    }
  }
  return <GlobeIcon {...props} />
}
