/**
 * Single source of truth for IPC channel names and their payload/return types.
 * main registers handlers by these names; preload exposes typed wrappers.
 */
export const IpcChannels = {
  appGetInfo: 'app:get-info',
} as const;

export type IpcChannel = (typeof IpcChannels)[keyof typeof IpcChannels];

export interface AppInfo {
  name: string;
  version: string;
  platform: string;
}

/** invoke channels: request payload and response type per channel */
export interface IpcInvokeMap {
  'app:get-info': { request: void; response: AppInfo };
}

/** Shape of the API exposed on window.markly by the preload script. */
export interface MarklyApi {
  getAppInfo(): Promise<AppInfo>;
}

export function isKnownChannel(value: string): value is IpcChannel {
  return (Object.values(IpcChannels) as string[]).includes(value);
}
