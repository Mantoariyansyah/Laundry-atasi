import { useEffect } from 'react';
import type { SettingsSectionBridge, SettingsStatus } from './types';

/**
 * Keep the Settings header Save button pointed at the section's latest save handler and
 * mirror the section's dirty/saving state into the header button.
 */
export function useSettingsBridge(bridge: SettingsSectionBridge, save: () => void, status: SettingsStatus): void {
  const { dirty, saving } = status;
  const { registerSave, reportStatus } = bridge;

  // No dependency array on purpose: the handler closes over the latest form/draft values after every render.
  useEffect(() => {
    registerSave(save);
    return () => registerSave(null);
  });

  useEffect(() => {
    reportStatus({ dirty, saving });
  }, [reportStatus, dirty, saving]);
}
