/**
 * Farmer-to-World (working title) shared design tokens.
 * Original palette designed for WCAG AA contrast on both mobile and web.
 *
 * Accessibility rules:
 * - Never use Harvest Gold (#D5A03A) as text on Mist White (#F5F7F2).
 *   Use forestGreen (#135B45) or forestGreenDark (#0E4735) for primary CTAs and text accents.
 * - Status indicators must always combine color + icon/symbol + readable text label.
 * - Interactive touch targets must be at least 44px (touchTarget.min).
 */

export const colors = {
  // Brand core
  forestGreen: '#135B45',
  forestGreenDark: '#0E4735',
  forestGreenLight: '#1E7A5D',
  forestGreenMuted: '#E3EFEA',
  mistWhite: '#F5F7F2',
  surfaceWhite: '#FFFFFF',
  ink: '#122B25',
  inkSecondary: '#3E5750',
  inkMuted: '#5C736C',
  harvestGold: '#D5A03A',
  harvestGoldDark: '#7A540E',
  harvestGoldSurface: '#FBF3E0',

  // Dark / analyst mode tokens
  darkBg: '#102522',
  darkSurface: '#183530',
  darkBorder: '#264E46',
  darkAccent: '#B4E1C7',
  darkText: '#EDF5F1',
  darkTextMuted: '#A7C2B7',

  // Borders & neutral surfaces
  border: '#D5DFD9',
  borderStrong: '#B5C5BC',
  surfaceSubtle: '#EBF0EC',
  disabledBg: '#DCE3DE',
  disabledText: '#62736C',

  // Semantic statuses (pair with icon + text label in UI!)
  successText: '#0F5132',
  successBg: '#E1F3EA',
  successBorder: '#8FD0B2',

  warningText: '#744800',
  warningBg: '#FFF4DC',
  warningBorder: '#E7C26E',

  errorText: '#8A1C1C',
  errorBg: '#FDEAEA',
  errorBorder: '#E6A1A1',

  infoText: '#14495C',
  infoBg: '#E4F2F7',
  infoBorder: '#97C6D6',

  offlineText: '#4A3B10',
  offlineBg: '#F7EED3',
  offlineBorder: '#D5BC78',

  overlay: 'rgba(16, 37, 34, 0.55)',
} as const;

export const lightTheme = {
  background: colors.mistWhite,
  surface: colors.surfaceWhite,
  surfaceSubtle: colors.surfaceSubtle,
  text: colors.ink,
  textSecondary: colors.inkSecondary,
  textMuted: colors.inkMuted,
  primary: colors.forestGreen,
  primaryPressed: colors.forestGreenDark,
  primarySurface: colors.forestGreenMuted,
  onPrimary: '#FFFFFF',
  accent: colors.harvestGold,
  accentText: colors.harvestGoldDark,
  accentSurface: colors.harvestGoldSurface,
  border: colors.border,
  borderStrong: colors.borderStrong,
} as const;

export const darkTheme = {
  background: colors.darkBg,
  surface: colors.darkSurface,
  surfaceSubtle: '#142E2A',
  text: colors.darkText,
  textSecondary: colors.darkAccent,
  textMuted: colors.darkTextMuted,
  primary: colors.darkAccent,
  primaryPressed: '#92CEAC',
  primarySurface: '#1D423A',
  onPrimary: colors.darkBg,
  accent: colors.harvestGold,
  accentText: '#F0CA7A',
  accentSurface: '#342A12',
  border: colors.darkBorder,
  borderStrong: '#34665C',
} as const;

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
} as const;

export const radii = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

export const typography = {
  fontSize: {
    xs: 12,
    sm: 13,
    base: 15,
    md: 16,
    lg: 18,
    xl: 21,
    xxl: 26,
    hero: 30,
  },
  lineHeight: {
    xs: 16,
    sm: 18,
    base: 22,
    md: 24,
    lg: 26,
    xl: 28,
    xxl: 34,
    hero: 38,
  },
  fontWeight: {
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
  },
} as const;

export const touchTarget = {
  /** Minimum WCAG/Android/iOS accessible tap target size (dp/px) */
  min: 44,
  /** Comfortable primary button / input height */
  comfortable: 48,
  /** Extra-large farmer-friendly CTA height */
  large: 52,
} as const;

export const elevation = {
  none: {
    shadowColor: '#122B25',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  card: {
    shadowColor: '#122B25',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  raised: {
    shadowColor: '#122B25',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 4,
  },
} as const;

export type StatusTone = 'success' | 'warning' | 'error' | 'info' | 'neutral' | 'offline';

export interface StatusStyle {
  text: string;
  bg: string;
  border: string;
  /** Accessible short text symbol paired with every status label */
  symbol: string;
}

export const statusStyles: Record<StatusTone, StatusStyle> = {
  success: {
    text: colors.successText,
    bg: colors.successBg,
    border: colors.successBorder,
    symbol: '✓',
  },
  warning: {
    text: colors.warningText,
    bg: colors.warningBg,
    border: colors.warningBorder,
    symbol: '!',
  },
  error: {
    text: colors.errorText,
    bg: colors.errorBg,
    border: colors.errorBorder,
    symbol: '×',
  },
  info: {
    text: colors.infoText,
    bg: colors.infoBg,
    border: colors.infoBorder,
    symbol: 'i',
  },
  offline: {
    text: colors.offlineText,
    bg: colors.offlineBg,
    border: colors.offlineBorder,
    symbol: '○',
  },
  neutral: {
    text: colors.inkSecondary,
    bg: colors.surfaceSubtle,
    border: colors.borderStrong,
    symbol: '•',
  },
};

export const brand = {
  workingTitle: 'Farmer-to-World',
  workingTitleNote: 'Working title — final brand pending owner approval',
  tagline: 'Farmer supply, pooled with consent, connected to global buyers.',
} as const;
