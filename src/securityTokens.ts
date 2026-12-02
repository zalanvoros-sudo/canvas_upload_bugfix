import { THEMES, useAppThemeKey, useSurfaceTokens } from './appTheme'

// Background of the grey panels in the Assignment submission screens (file list, document preview).
// Figma Legacy has a light grey panel on the white page. Light and Dark already have a page color that
// differs from the card color, so the panel is the card there. Both come from theme tokens.
export function usePanelBackground(): string {
  const t = useSurfaceTokens()
  const key = useAppThemeKey()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const nt = (THEMES[key] as any).newTheme
  const shared = nt.sharedTokens(nt.semantics(nt.primitives))
  return t.pageColor === t.containerColor ? (shared.background.mutedColor as string) : t.containerColor
}
