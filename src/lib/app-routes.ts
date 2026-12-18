/**
 * Shared route constants usable across both Server and Client components.
 */
export const IS_WEBSITE_ONLY = process.env.NEXT_PUBLIC_WEBSITE_ONLY === 'true';
export const IS_CAPACITOR_APP = process.env.NEXT_PUBLIC_CAPACITOR_APP === 'true';

/**
 * Primary home href for links across the app:
 * - GitHub Pages website-only: `/` (Marketing Website)
 * - Capacitor Android/iOS build: `/` (Document Studio directly at root)
 * - Local / Desktop Tauri build: `/app` (Document Studio)
 */
export const STUDIO_HOME_PATH = IS_WEBSITE_ONLY || IS_CAPACITOR_APP ? '/' : '/app';
