import { queryOptions, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import {
  DEFAULT_SETTINGS,
  settingsSchema,
  type Settings,
  type SettingsPatch,
} from '../../../shared/settings.ts';
import { apiRequest } from '../../api/request.ts';
import { overlaySettings } from '../../sync/overlay.ts';
import type { OpBody } from '../../sync/ops.ts';
import { useOutbox } from '../../sync/useOutbox.ts';
import { useQueuedAction } from '../../sync/useQueuedAction.ts';
import { readMirror } from './mirror.ts';

export const settingsQuery = queryOptions({
  queryKey: ['settings'],
  queryFn: () => apiRequest('/settings', { schema: settingsSchema }),
});

// What this device last showed: used until the saved cache or the server answers.
const startup: Settings = readMirror() ?? DEFAULT_SETTINGS;

/** The settings in effect: the server's (or this device's last known) with unsynced changes. */
export function useSettings(): Settings {
  const { data } = useQuery(settingsQuery);
  const { ops } = useOutbox();
  return useMemo(() => overlaySettings(data ?? startup, ops), [data, ops]);
}

const buildUpdate = (patch: SettingsPatch) => ({
  ops: [{ type: 'updateSettings', patch } satisfies OpBody],
  result: undefined,
});

/** Applies at once on this device and syncs like every other change. */
export function useUpdateSettings() {
  return useQueuedAction(buildUpdate);
}
