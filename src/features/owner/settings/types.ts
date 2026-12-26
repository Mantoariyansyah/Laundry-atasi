import { Bell, ShieldCheck, SlidersHorizontal, Store, type LucideIcon } from 'lucide-react';

export const SETTINGS_SECTIONS = ['general', 'notifications', 'roles-access', 'branches'] as const;

export type SettingsSectionKey = (typeof SETTINGS_SECTIONS)[number];

export const SETTINGS_NAV: { key: SettingsSectionKey; label: string; icon: LucideIcon }[] = [
  { key: 'general', label: 'General', icon: SlidersHorizontal },
  { key: 'notifications', label: 'Notifications', icon: Bell },
  { key: 'roles-access', label: 'Roles & access', icon: ShieldCheck },
  { key: 'branches', label: 'Branches', icon: Store },
];

export function isSettingsSection(value: string): value is SettingsSectionKey {
  return (SETTINGS_SECTIONS as readonly string[]).includes(value);
}

export interface SettingsStatus {
  dirty: boolean;
  saving: boolean;
}

/**
 * Shared wiring between the Settings page header (Save changes button) and the active section.
 * The section owns its form/draft state and hands the header a save callback plus a dirty/saving status.
 */
export interface SettingsSectionBridge {
  registerSave: (handler: (() => void) | null) => void;
  reportStatus: (status: SettingsStatus) => void;
}
