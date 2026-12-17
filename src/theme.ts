// bateekh brand tokens (from the bateekh brand kit). Every colour comes from the fruit.
// Light is the brand's own look; dark is the same idea at night. The palette is picked once,
// before any screen's styles load (see index.ts), so a change applies when bateekh next opens.
const LIGHT = {
  // grounds
  ground: '#FFF6EA', // surface: the bateekh cream, default ground for everything
  card: '#FFFFFF', // surface-raised: cards, sheets, inputs
  soft: '#F6EAD6', // surface-sunken: wells, lists, skeletons
  // text and lines
  ink: '#1C1C1C', // text, chunky outlines, primary buttons
  muted: '#5B5346', // ink-muted: secondary text
  line: '#1C1C1C', // outline: always solid, never grey
  shadow: '#1C1C1C', // the hard offset shadow under cards and buttons
  hairline: '#E9DCC8', // dividers inside cards
  cream: '#FFF6EA', // the opposite of ink: labels on ink pills and buttons
  placeholder: '#9A8F7E',
  // fixed colours that don't change with the theme
  paper: '#FFF6EA', // cream that stays cream (on black boycott tiles)
  onFill: '#1C1C1C', // text and icons on green, red and gold fills
  // brand colours
  palGreen: '#6BBF6B', // the pal's body, illustration only
  greenDark: '#2E7D3A', // rind-green: stripes, links, green text
  green: '#5DB862', // field-green: scan button, icon tile, green blocks
  red: '#E8515D', // melon-red: accent, boycott / not-halal fills
  redText: '#B8303C', // melon-red as text
  blush: '#F4A3A6',
  gold: '#F2C14E',
  dark: '#171A16',
  // tinted cards
  goldBg: '#FFF3C4', // game, bateekh+ reasons, previews
  plusBg: '#FFE08A', // bateekh+ card and badges
  greenBg: '#E6F3E1', // guide, photo reading, chosen options
  redCard: '#E8515D', // big melon-red cards (with ink text)
  greenCard: '#5DB862', // big green cards (with ink text)
  // verdicts (reserved for verdicts)
  halalText: '#1F5E2A',
  halalBg: '#DDF1DA',
  haramText: '#9E2531',
  haramBg: '#FBDADC',
  doubtText: '#7A5200',
  doubtBg: '#FCEBC4',
  unknownText: '#5B5346',
  unknownBg: '#F6EAD6',
  boycott: '#1C1C1C', // boycott chip is solid ink with cream text: the loudest state
};
const DARK: typeof LIGHT = {
  ground: '#171A16',
  card: '#22261F',
  soft: '#2C3127',
  ink: '#FFF6EA',
  muted: '#CFC6B6',
  line: '#050605',
  shadow: '#000000',
  hairline: '#3A4034',
  cream: '#171A16',
  placeholder: '#8E8678',
  paper: '#FFF6EA',
  onFill: '#1C1C1C',
  palGreen: '#6BBF6B',
  greenDark: '#8FD89A',
  green: '#5DB862',
  red: '#E8515D',
  redText: '#FF8A93',
  blush: '#F4A3A6',
  gold: '#F2C14E',
  dark: '#0E100D',
  goldBg: '#3A3320',
  plusBg: '#4A3F1A',
  greenBg: '#1F3524',
  redCard: '#5A2329',
  greenCard: '#24432A',
  halalText: '#9BE0A6',
  halalBg: '#1F3524',
  haramText: '#FF9AA3',
  haramBg: '#3D1E22',
  doubtText: '#F5D27A',
  doubtBg: '#3A3018',
  unknownText: '#CFC6B6',
  unknownBg: '#2C3127',
  boycott: '#000000',
};

export const colors = { ...LIGHT };
export let isDark = false;
/** Called once at start-up, before any screen loads (index.ts). */
export function applyScheme(dark: boolean) {
  isDark = dark;
  Object.assign(colors, dark ? DARK : LIGHT);
}
export type Appearance = 'system' | 'light' | 'dark';
export const APPEARANCE_KEY = 'bateekh:appearance';

// Fredoka for display (titles, verdicts, buttons), Nunito for everything you read.
// Each weight is its own family, so never set fontWeight with these.
export const font = {
  display: 'Fredoka_700Bold',
  displayMed: 'Fredoka_600SemiBold',
  body: 'Nunito_500Medium',
  bodyMed: 'Nunito_600SemiBold',
  bodyBold: 'Nunito_800ExtraBold',
};

export const radius = { sm: 10, card: 18, lg: 28, pill: 999, tile: 18 };
export const OUTLINE = 2.5; // stroke-outline
export const SHADOW = 4; // shadow-chunky: hard 4px offset, no blur
export const SHADOW_SM = 2;
