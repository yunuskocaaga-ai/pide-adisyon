/**
 * Mirrors lib/storage.ts's isValidAppData shape check. Duplicated rather than
 * imported: functions/ is bundled separately by Cloudflare (esbuild, no
 * tsconfig path-alias resolution), so pulling in app source across that
 * boundary would require extra build config for a single small check.
 */
export function isValidAppStatePayload(data: unknown): boolean {
  if (typeof data !== 'object' || data === null) return false;
  const d = data as Record<string, unknown>;
  const layout = d.layout as Record<string, unknown> | undefined;
  return (
    Array.isArray(d.menuItems) &&
    Array.isArray(d.categories) &&
    Array.isArray(d.salesHistory) &&
    typeof d.openOrders === 'object' &&
    d.openOrders !== null &&
    typeof d.settings === 'object' &&
    d.settings !== null &&
    typeof layout === 'object' &&
    layout !== null &&
    typeof layout.width === 'number' &&
    typeof layout.height === 'number' &&
    Array.isArray(layout.tables) &&
    Array.isArray(layout.objects)
  );
}
