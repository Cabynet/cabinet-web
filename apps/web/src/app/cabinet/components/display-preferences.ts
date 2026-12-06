export type Density = "compact" | "visual"

export const densityOptions: { value: Density; label: string }[] = [
  { value: "compact", label: "Compact" },
  // Gallery cards: the preview fills the card and only the title sits below it.
  { value: "visual", label: "Visual" },
]

export const isDensity = (value: unknown): value is Density =>
  densityOptions.some((option) => option.value === value)

export interface DisplayPreferences {
  density: Density
  showTitle: boolean
  showDescription: boolean
  showImage: boolean
  showWebsite: boolean
  showFolder: boolean
  showDate: boolean
  /** Clicking a link card opens the original page in a new tab instead of the preview. */
  openLinksDirectly: boolean
}

export const defaultDisplayPreferences: DisplayPreferences = {
  density: "compact",
  showTitle: true,
  showDescription: true,
  showImage: true,
  showWebsite: true,
  showFolder: true,
  showDate: true,
  openLinksDirectly: true,
}

const DISPLAY_PREFERENCES_KEY = "cabinet_display_preferences"
const OPEN_LINK_DEFAULT_MIGRATION_KEY = "cabinet_open_link_default_v1"

/** Load saved preferences and migrate the old default (Comfortable + Open preview) once. */
export function loadDisplayPreferences(
  storage: Pick<Storage, "getItem" | "setItem">,
  defaults = defaultDisplayPreferences,
): DisplayPreferences {
  const raw = storage.getItem(DISPLAY_PREFERENCES_KEY)
  const saved: unknown = raw ? JSON.parse(raw) : null
  const parsed = typeof saved === "object" && saved !== null ? saved as Partial<DisplayPreferences> : {}
  const savedDensity = (parsed as { density?: unknown }).density
  const density = savedDensity === "comfortable"
    ? "compact"
    : isDensity(savedDensity) ? savedDensity : defaults.density
  const preferences: DisplayPreferences = { ...defaults, ...parsed, density }

  if (storage.getItem(OPEN_LINK_DEFAULT_MIGRATION_KEY) !== "1") {
    preferences.openLinksDirectly = true
    if (raw) storage.setItem(DISPLAY_PREFERENCES_KEY, JSON.stringify(preferences))
    storage.setItem(OPEN_LINK_DEFAULT_MIGRATION_KEY, "1")
  } else if (raw && JSON.stringify(preferences) !== raw) {
    storage.setItem(DISPLAY_PREFERENCES_KEY, JSON.stringify(preferences))
  }

  return preferences
}

/** Only Compact lets people pick which details show; the other densities have a fixed layout. */
export const hasVisibleDetails = (density: Density) => density === "compact"

/** The preferences cards actually render with: visibility choices apply in Compact only, and are kept for when it's chosen again. */
export const effectiveDisplayPreferences = (preferences: DisplayPreferences): DisplayPreferences =>
  hasVisibleDetails(preferences.density) ? preferences : { ...defaultDisplayPreferences, density: preferences.density, openLinksDirectly: preferences.openLinksDirectly }

/** Phones start in Compact (two columns) so more of the library fits on screen; a saved choice always wins. */
export const deviceDefaultDisplayPreferences = (): DisplayPreferences =>
  typeof window !== "undefined" && window.matchMedia?.("(max-width: 639px)").matches
    ? { ...defaultDisplayPreferences, density: "compact" }
    : defaultDisplayPreferences
