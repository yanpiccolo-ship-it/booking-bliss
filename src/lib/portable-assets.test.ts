import { describe, expect, it } from 'vitest';
import { portableAssetUrl } from './portable-assets';
describe('portable media', () => {
  it('resolves Lovable assets on a host with an actual media endpoint', () => {
    expect(portableAssetUrl('/__l5e/assets-v1/example/photo.jpg')).toBe('https://flowbooking.lovable.app/__l5e/assets-v1/example/photo.jpg');
  });
  it('preserves independently hosted media', () => {
    expect(portableAssetUrl('https://example.com/photo.jpg')).toBe('https://example.com/photo.jpg');
  });
});
