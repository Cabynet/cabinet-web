export type Density = "comfortable" | "compact" | "visual"

export const densityOptions: { value: Density; label: string }[] = [
  { value: "comfortable", label: "Comfortable" },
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
  density: "visual",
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

/** Load saved preferences and migrate the old Open preview default once. */
export function loadDisplayPreferences(
  storage: Pick<Storage, "getItem" | "setItem">,
  defaults = defaultDisplayPreferences,
): DisplayPreferences {
  const raw = storage.getItem(DISPLAY_PREFERENCES_KEY)
  const saved: unknown = raw ? JSON.parse(raw) : null
  const parsed = typeof saved === "object" && saved !== null ? saved as Partial<DisplayPreferences> : {}
  const savedDensity = (parsed as { density?: unknown }).density
  const density = isDensity(savedDensity) ? savedDensity : defaults.density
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

/** Preserve legacy Compact visibility preferences; other densities use their fixed layout. */
export const effectiveDisplayPreferences = (preferences: DisplayPreferences): DisplayPreferences =>
  preferences.density === "compact" ? preferences : { ...defaultDisplayPreferences, density: preferences.density, openLinksDirectly: preferences.openLinksDirectly }
