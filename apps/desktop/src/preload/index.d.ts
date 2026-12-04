import type { MarklyApi } from '@markly/shared';

declare global {
  interface Window {
    markly: MarklyApi;
  }
}
export {};
