import { ViewStyle, ImageStyle, TextStyle, ImageSourcePropType } from 'react-native';

// ============================================
// DATA TYPES
// ============================================

export type DropDownItem = {
  label: string;
  value: string | number;
  [key: string]: any; // allow custom fields for labelField/valueField
};

export type DropDownDirection = 'TOP' | 'BOTTOM' | 'AUTO';

export type SingleValue = string | number | null;
export type MultipleValue = (string | number)[];

// ============================================
// THEME / CUSTOMIZATION
// ============================================

export interface DropDownColors {
  primary?: string;
  background?: string;
  text?: string;
  placeholder?: string;
  border?: string;
  borderActive?: string;
  error?: string;
  chipBackground?: string;
  chipText?: string;
  checkboxSelected?: string;
  checkboxBorder?: string;
  white?: string;
  shadow?: string;
  disabledText?: string;
  selectedText?: string;
  doneButtonBackground?: string;
  doneButtonText?: string;
  clearAllText?: string;
  searchIcon?: string;
}

export interface DropDownIcons {
  arrowDown?: ImageSourcePropType;
  checkMark?: ImageSourcePropType;
  close?: ImageSourcePropType;
  search?: ImageSourcePropType;
}

// ============================================
// COMPONENT PROPS
// ============================================

export interface DropDownMenuProps {
  // --- Required ---
  data: DropDownItem[];
  value: SingleValue | MultipleValue;

  // --- Callbacks ---
  onSelect?: (value: any) => void;
  onOpenChange?: (open: boolean) => void;
  onRequestClose?: () => void;

  // --- Display ---
  placeholder?: string;
  title?: string;
  labelField?: string;
  valueField?: string;

  // --- Behavior ---
  multiple?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  maxSelections?: number;
  showSelectedCount?: boolean;
  dismissKeyboardOnOpen?: boolean;
  dropDownDirection?: DropDownDirection;

  // --- Controlled open state ---
  isOpen?: boolean;

  // --- Validation ---
  showError?: boolean;
  errorMessage?: string;
  isRequired?: boolean;

  // --- Visual toggles ---
  showCheckMark?: boolean;
  showItemSeparator?: boolean;

  // --- Z-index ---
  zIndex?: number;
  zIndexInverse?: number;

  // --- Theming ---
  colors?: DropDownColors;
  icons?: DropDownIcons;

  // --- Style overrides ---
  containerStyle?: ViewStyle;
  triggerStyle?: ViewStyle;
  dropdownStyle?: ViewStyle;
  itemStyle?: ViewStyle;
  separatorStyle?: ViewStyle;
  checkMarkStyle?: ImageStyle;
  arrowStyle?: ImageStyle;
  chipStyle?: ViewStyle;
  chipTextStyle?: TextStyle;
  searchInputStyle?: TextStyle;
  titleStyle?: TextStyle;
  errorStyle?: TextStyle;
  placeholderStyle?: TextStyle;
  selectedTextStyle?: TextStyle;
  doneButtonStyle?: ViewStyle;
  doneButtonTextStyle?: TextStyle;

  // --- Render overrides ---
  renderItem?: (item: DropDownItem, selected: boolean, index: number) => React.ReactElement;
  renderChip?: (item: { value: string | number; label: string }, onRemove: () => void) => React.ReactElement;
  renderEmpty?: () => React.ReactElement;
  renderTitle?: (title: string, isRequired: boolean) => React.ReactElement;
}

// ============================================
// INTERNAL TYPES
// ============================================

export interface AnchorMeasurement {
  x: number;
  y: number;
  width: number;
  height: number;
}