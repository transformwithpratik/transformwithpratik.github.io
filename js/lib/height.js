// Height in cm or in feet and inches, whatever the weight is in. The choice is remembered on this device.
import { CM_PER_IN, cmFromFtIn } from './calc.js';
const KEY = 'twp-feet';
export const wantsFeet = (fallback = false) => { try { const v = localStorage.getItem(KEY); return v == null ? fallback : v === '1'; } catch { return fallback; } };
export const rememberFeet = (on) => { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* private mode */ } };
export const toFeet = (cm) => { const all = Math.round(Number(cm) / CM_PER_IN); return { ft: Math.floor(all / 12), inch: all % 12 }; };
// Empty feet: null. 12 inches or more: NaN, so the form says what is wrong.
export const toCm = (ft, inch) => (ft === '' || ft == null ? null : Number(inch || 0) > 11.99 || Number(inch || 0) < 0 ? NaN : Math.round(cmFromFtIn(ft, inch || 0) * 10) / 10);
