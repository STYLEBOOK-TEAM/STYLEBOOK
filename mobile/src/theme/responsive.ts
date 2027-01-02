import { Dimensions, PixelRatio, StyleSheet } from 'react-native';

/**
 * Makes every screen fit the phone it runs on, with nothing for the user to set.
 *
 * The app was laid out for a typical 390 x 844 phone. On startup this reads the real
 * screen size and the phone's text-size setting, then adjusts every style made with
 * createStyles():
 *  - Text (fontSize, lineHeight, letterSpacing) shrinks a little on small or short
 *    screens (down to 82%) and grows a little on big ones (up to 112%).
 *  - Spacing (padding, margin, gap) tightens on narrow screens, so content gets the room.
 *  - If the phone's text size is set very large, text still grows, but only up to 115% of
 *    normal, so words don't spill out of buttons and cards.
 * Widths, heights and positions are left alone; the layouts already stretch to fit.
 */

const BASE_WIDTH = 390;
const BASE_HEIGHT = 844;
const MAX_TEXT_SCALE = 1.15;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const { width, height } = Dimensions.get('window');
const systemTextScale = PixelRatio.getFontScale() || 1;

/** How much bigger or smaller this screen is than the one the app was laid out for. */
export const sizeFactor = clamp(Math.min(width / BASE_WIDTH, (height / BASE_HEIGHT) * 1.04), 0.82, 1.12);
/**
 * Applied to text. The phone multiplies every font by its own text-size setting, so this
 * works out the size text should end up at on screen (the screen's size factor times the
 * user's setting, capped) and divides the setting back out.
 */
const onScreenText = Math.min(1.18, sizeFactor * Math.min(systemTextScale, MAX_TEXT_SCALE));
export const textFactor = onScreenText / systemTextScale;
/** Applied to padding, margins and gaps. */
export const spaceFactor = clamp(width / BASE_WIDTH, 0.86, 1.08);

/** Scale a font size used directly in a component, e.g. style={{ fontSize: fs(12) }}. */
export const fs = (n: number) => Math.round(n * textFactor * 2) / 2;
/** Scale a spacing value used directly in a component. */
export const sp = (n: number) => Math.round(n * spaceFactor);

const TEXT_KEYS = new Set(['fontSize', 'lineHeight', 'letterSpacing']);
const SPACE_KEYS = new Set([
  'padding', 'paddingHorizontal', 'paddingVertical', 'paddingTop', 'paddingBottom', 'paddingLeft', 'paddingRight',
  'margin', 'marginHorizontal', 'marginVertical', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight',
  'gap', 'rowGap', 'columnGap',
]);

function adjust(style: any): any {
  if (!style || typeof style !== 'object' || Array.isArray(style)) return style;
  const out: any = {};
  for (const key of Object.keys(style)) {
    const v = style[key];
    if (typeof v === 'number' && TEXT_KEYS.has(key)) out[key] = Math.round(v * textFactor * 2) / 2;
    else if (typeof v === 'number' && SPACE_KEYS.has(key) && v > 0) out[key] = Math.round(v * spaceFactor);
    else out[key] = v;
  }
  return out;
}

/** Use instead of StyleSheet.create: same styles, adjusted to this phone. */
export function createStyles<T extends Record<string, any>>(styles: T): T {
  const adjusted: any = {};
  for (const name of Object.keys(styles)) adjusted[name] = adjust(styles[name]);
  return StyleSheet.create(adjusted) as T;
}
