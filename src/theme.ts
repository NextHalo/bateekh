// bateekh brand tokens (from the bateekh brand kit). Every colour comes from the fruit.
export const colors = {
  // grounds
  ground: '#FFF6EA', // surface: the bateekh cream, default ground for everything
  card: '#FFFFFF', // surface-raised: cards, sheets, inputs
  soft: '#F6EAD6', // surface-sunken: wells, lists, skeletons
  // text and lines
  ink: '#1C1C1C', // text, chunky outlines, primary buttons
  muted: '#5B5346', // ink-muted: secondary text
  line: '#1C1C1C', // outline: always solid, never grey
  hairline: '#E9DCC8', // dividers inside cards
  cream: '#FFF6EA', // fixed cream: labels on black pills, circle behind the pal on icons
  // brand colours
  palGreen: '#6BBF6B', // the pal's body, illustration only
  greenDark: '#2E7D3A', // rind-green: stripes, links, green text
  green: '#5DB862', // field-green: scan button, icon tile, green blocks
  red: '#E8515D', // melon-red: accent, boycott / not-halal fills
  redText: '#B8303C', // melon-red as text
  blush: '#F4A3A6',
  gold: '#F2C14E',
  dark: '#171A16',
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
