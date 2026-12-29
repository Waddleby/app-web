// The last settings snapshot and the form that is saving, shared by the settings views.
import type { SettingsPanel } from '../api/contract'

export const app = {
  // refresh() fills this before any settings view renders.
  state: null as unknown as SettingsPanel & { version: number },
  names: {} as Record<string, string>,
  pending: false,
  preparing: false,
  /** Unsaved settings went away while only a call kept the page open. */
  closedUnsaved: false,
}
