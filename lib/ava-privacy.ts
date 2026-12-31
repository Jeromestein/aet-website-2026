// Shared build flag so the welcome notice matches the server's retention mode.
// TODO after testing: enable protection, review existing raw data and verify cleanup.
export function avaDataProtectionEnabled() {
  return process.env.NEXT_PUBLIC_AVA_DATA_PROTECTION_ENABLED === 'true';
}
