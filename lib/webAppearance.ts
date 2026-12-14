export const APPEARANCE_KEY = 'weekflow.appearance';
export const DARK_MEDIA_QUERY = '(prefers-color-scheme: dark)';

export const APPEARANCE_OPTIONS = [
  { value: 'system', label: 'Use device setting' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const;

export type AppearancePreference = typeof APPEARANCE_OPTIONS[number]['value'];

export function parseAppearance(value: string | null): AppearancePreference {
  return value === 'light' || value === 'dark' ? value : 'system';
}
