import { Dimensions, PixelRatio, Platform } from 'react-native';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Scaling based on iPhone 14 Pro (390 x 844)
const GUIDELINE_HEIGHT = 844;
const scale = (size: number): number => (SCREEN_HEIGHT / GUIDELINE_HEIGHT) * size;

export const DEFAULTS = {
  DROPDOWN_HEIGHT: scale(44),
  ITEM_HEIGHT: scale(44),
  SEARCH_HEIGHT: scale(40),
  FOOTER_HEIGHT: scale(44),
  MAX_DROPDOWN_HEIGHT: scale(250),
  DROPDOWN_GAP: scale(6),
  SCREEN_MARGIN_VERTICAL: scale(20),
  BORDER_RADIUS: scale(8),
  MIN_DROPDOWN_SPACE: scale(120),
  SCREEN_WIDTH,
  SCREEN_HEIGHT,
} as const;

export const DEFAULT_COLORS = {
  primary: '#007AFF',
  background: '#FFFFFF',
  text: '#333333',
  placeholder: '#999999',
  border: '#E0E0E0',
  borderActive: '#333333',
  error: '#FF3B30',
  chipBackground: '#F2F2F7',
  chipText: '#333333',
  checkboxSelected: '#007AFF',
  checkboxBorder: '#999999',
  white: '#FFFFFF',
  shadow: '#000000',
  disabledText: '#999999',
  selectedText: '#007AFF',
  doneButtonBackground: '#007AFF',
  doneButtonText: '#FFFFFF',
  clearAllText: '#FF3B30',
  searchIcon: '#999999',
} as const;

export const IS_ANDROID = Platform.OS === 'android';

export const roundToPixel = (value: number): number => {
  const ratio = PixelRatio.get();
  return Math.round(value * ratio) / ratio;
};