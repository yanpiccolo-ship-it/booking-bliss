/** Lovable media remains hosted on the published origin when exported to another host. */
export function portableAssetUrl(url: string): string {
  return url.startsWith('/__l5e/assets-v1/')
    ? new URL(url, 'https://flowbooking.lovable.app').href
    : url;
}
