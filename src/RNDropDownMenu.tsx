import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
} from 'react';
import {
  StyleSheet,
  View,
  Image,
  Keyboard,
  Pressable,
  FlatList,
  TextInput,
  Text,
  TouchableOpacity,
  Dimensions,
  Platform,
  StatusBar,
  BackHandler,
  ListRenderItemInfo,
} from 'react-native';

import {
  DropDownMenuProps,
  DropDownItem,
  AnchorMeasurement,
  MultipleValue,
  DropDownColors,
  DropDownIcons,
} from './types';

import {
  DEFAULTS,
  DEFAULT_COLORS,
  IS_ANDROID,
  roundToPixel,
} from './constants';

// ============================================
// BUILT-IN ICONS (simple triangles via unicode)
// ============================================

const FallbackArrow = ({ color, rotated }: { color: string; rotated: boolean }) => (
  <Text
    style={{
      fontSize: DEFAULTS.DROPDOWN_HEIGHT * 0.3,
      color,
      transform: [{ rotate: rotated ? '180deg' : '0deg' }],
    }}>
    ▼
  </Text>
);

const FallbackCheck = ({ color }: { color: string }) => (
  <Text style={{ fontSize: 12, color }}>✓</Text>
);

const FallbackClose = ({ color }: { color: string }) => (
  <Text style={{ fontSize: 14, color, fontWeight: '600' }}>✕</Text>
);

const FallbackSearch = ({ color }: { color: string }) => (
  <Text style={{ fontSize: 14, color }}>🔍</Text>
);

// ============================================
// MAIN COMPONENT
// ============================================

export default function DropDownMenu(props: DropDownMenuProps) {
  const {
    data,
    placeholder = 'Select item',
    title,
    value,
    onSelect,
    containerStyle,
    showCheckMark = true,
    showItemSeparator = false,
    labelField = 'label',
    valueField = 'value',
    showError = false,
    errorMessage,
    isRequired = false,
    isOpen: controlledIsOpen,
    onOpenChange,
    dismissKeyboardOnOpen = true,
    zIndex,
    onRequestClose,
    dropDownDirection = 'AUTO',
    searchable = false,
    searchPlaceholder = 'Search...',
    multiple: isMultiple = false,
    maxSelections,
    showSelectedCount = true,
    colors: userColors = {},
    icons: userIcons = {},
    // Style overrides
    triggerStyle,
    dropdownStyle,
    itemStyle,
    separatorStyle: separatorStyleProp,
    checkMarkStyle,
    arrowStyle,
    chipStyle,
    chipTextStyle,
    searchInputStyle,
    titleStyle,
    errorStyle,
    placeholderStyle,
    selectedTextStyle,
    doneButtonStyle,
    doneButtonTextStyle,
    // Render overrides
    renderItem: renderItemProp,
    renderChip: renderChipProp,
    renderEmpty,
    renderTitle: renderTitleProp,
  } = props;

  // ============================================
  // RESOLVED THEME
  // ============================================

  const colors: Required<DropDownColors> = useMemo(
    () => ({ ...DEFAULT_COLORS, ...userColors }),
    [userColors],
  );

  const icons = userIcons;

  // ============================================
  // STATE & REFS
  // ============================================

  const [internalIsVisible, setInternalIsVisible] = useState(false);
  const [anchorPosition, setAnchorPosition] = useState<AnchorMeasurement | null>(null);
  const [searchText, setSearchText] = useState('');
  const anchorRef = useRef<View>(null);
  const searchInputRef = useRef<TextInput>(null);
  const isSearchFocusedRef = useRef(false);
  const [pendingSelection, setPendingSelection] = useState<MultipleValue>([]);

  const isControlled = controlledIsOpen !== undefined;
  const isVisible = isControlled ? controlledIsOpen : internalIsVisible;

  // ============================================
  // HELPERS
  // ============================================

  const getItemValue = useCallback(
    (item: DropDownItem): string | number => {
      return (item as any)[valueField];
    },
    [valueField],
  );

  const getItemLabel = useCallback(
    (item: DropDownItem): string => {
      return String((item as any)[labelField]);
    },
    [labelField],
  );

  const selectedValues = useMemo((): MultipleValue => {
    if (isMultiple) return Array.isArray(value) ? value : [];
    return value !== null && value !== undefined && value !== ''
      ? [value as string | number]
      : [];
  }, [value, isMultiple]);

  // ============================================
  // FILTERED DATA
  // ============================================

  const filteredData = useMemo(() => {
    if (!searchable || !searchText.trim()) return data;
    const query = searchText.toLowerCase().trim();
    return data.filter(item =>
      String(getItemLabel(item)).toLowerCase().includes(query),
    );
  }, [data, searchText, searchable, getItemLabel]);

  // ============================================
  // MEASUREMENT
  // ============================================

  const measureAnchor = useCallback((): Promise<AnchorMeasurement | null> => {
    return new Promise(resolve => {
      if (!anchorRef.current) {
        resolve(null);
        return;
      }

      const timeout = setTimeout(() => resolve(null), 150);

      if (IS_ANDROID) {
        anchorRef.current.measure((x, y, width, height, pageX, pageY) => {
          clearTimeout(timeout);
          const result: AnchorMeasurement = {
            x: roundToPixel(pageX),
            y: roundToPixel(pageY),
            width: roundToPixel(width),
            height: roundToPixel(height),
          };

          if (width > 0 && height > 0 && Number.isFinite(pageX + pageY + width + height)) {
            resolve(result);
          } else {
            anchorRef.current?.measureInWindow((winX, winY, winW, winH) => {
              const sbH = StatusBar.currentHeight ?? 0;
              resolve(
                winW > 0 && winH > 0
                  ? {
                    x: roundToPixel(winX),
                    y: roundToPixel(winY + sbH),
                    width: roundToPixel(winW),
                    height: roundToPixel(winH),
                  }
                  : null,
              );
            });
          }
        });
      } else {
        anchorRef.current.measureInWindow((x, y, width, height) => {
          clearTimeout(timeout);
          if (!width || !height || !Number.isFinite(x + y + width + height)) {
            resolve(null);
            return;
          }
          resolve({
            x: roundToPixel(x),
            y: roundToPixel(y),
            width: roundToPixel(width),
            height: roundToPixel(height),
          });
        });
      }
    });
  }, []);

  // ============================================
  // DROPDOWN GEOMETRY
  // ============================================

  const dropdownGeometry = useMemo(() => {
    const {
      DROPDOWN_GAP,
      SCREEN_MARGIN_VERTICAL,
      MAX_DROPDOWN_HEIGHT,
      ITEM_HEIGHT,
      SEARCH_HEIGHT,
      FOOTER_HEIGHT,
      MIN_DROPDOWN_SPACE,
    } = DEFAULTS;

    const screenDims = Dimensions.get('window');

    if (!anchorPosition) {
      return {
        top: 0,
        left: 0,
        width: screenDims.width - 32,
        maxHeight: MAX_DROPDOWN_HEIGHT,
        direction: 'below' as const,
      };
    }

    const { x, y, width, height } = anchorPosition;
    const left = x;
    const spaceBelow = screenDims.height - (y + height + DROPDOWN_GAP) - SCREEN_MARGIN_VERTICAL;
    const spaceAbove = y - DROPDOWN_GAP - SCREEN_MARGIN_VERTICAL;

    let extraHeight = 0;
    if (searchable) extraHeight += SEARCH_HEIGHT + 8;
    if (isMultiple) extraHeight += FOOTER_HEIGHT;

    const contentHeight = Math.min(
      MAX_DROPDOWN_HEIGHT,
      filteredData.length * ITEM_HEIGHT + 18 + extraHeight,
    );

    let direction: 'above' | 'below';
    if (dropDownDirection === 'TOP') direction = 'above';
    else if (dropDownDirection === 'BOTTOM') direction = 'below';
    else {
      if (spaceBelow >= contentHeight || spaceBelow >= MIN_DROPDOWN_SPACE) direction = 'below';
      else if (spaceAbove > spaceBelow) direction = 'above';
      else direction = 'below';
    }

    let top: number;
    let maxHeight: number;

    if (direction === 'below') {
      top = y + height + DROPDOWN_GAP;
      maxHeight = Math.min(contentHeight, spaceBelow);
    } else {
      maxHeight = Math.min(contentHeight, spaceAbove);
      top = y - DROPDOWN_GAP - maxHeight;
    }

    if (top < SCREEN_MARGIN_VERTICAL) top = SCREEN_MARGIN_VERTICAL;

    return {
      top: roundToPixel(top),
      left: roundToPixel(left),
      width: roundToPixel(width),
      maxHeight: roundToPixel(Math.max(maxHeight, ITEM_HEIGHT)),
      direction,
    };
  }, [anchorPosition, filteredData.length, dropDownDirection, searchable, isMultiple]);

  // ============================================
  // OPEN / CLOSE
  // ============================================

  const closeDropdown = useCallback(() => {
    setInternalIsVisible(false);
    setAnchorPosition(null);
    setSearchText('');
    isSearchFocusedRef.current = false;
    if (isControlled && onOpenChange) onOpenChange(false);
    if (onRequestClose) onRequestClose();
  }, [isControlled, onOpenChange, onRequestClose]);

  const openDropdown = useCallback(async () => {
    if (dismissKeyboardOnOpen) Keyboard.dismiss();
    await new Promise<void>(r => setTimeout(r, 16));

    const position = await measureAnchor();
    if (position) {
      setAnchorPosition(position);
      setInternalIsVisible(true);

      if (isMultiple) {
        let initial: (string | number)[];
        if (Array.isArray(value)) initial = [...value];
        else if (typeof value === 'string' && value.length > 0)
          initial = value.split(',').map(v => v.trim()).filter(Boolean);
        else initial = [];
        setPendingSelection(initial);
      }

      if (isControlled && onOpenChange) onOpenChange(true);
    }
  }, [dismissKeyboardOnOpen, measureAnchor, isControlled, onOpenChange, isMultiple, value]);

  useEffect(() => {
    if (isControlled && controlledIsOpen && !anchorPosition) openDropdown();
    else if (isControlled && !controlledIsOpen && internalIsVisible) {
      setInternalIsVisible(false);
      setAnchorPosition(null);
      setSearchText('');
      isSearchFocusedRef.current = false;
    }
  }, [controlledIsOpen]);

  const handleToggle = useCallback(() => {
    if (isVisible) closeDropdown();
    else openDropdown();
  }, [isVisible, openDropdown, closeDropdown]);

  // ============================================
  // AUTO-DISMISS
  // ============================================

  useEffect(() => {
    if (!isVisible || !IS_ANDROID) return;
    const handler = BackHandler.addEventListener('hardwareBackPress', () => {
      closeDropdown();
      return true;
    });
    return () => handler.remove();
  }, [isVisible, closeDropdown]);

  useEffect(() => {
    if (!isVisible) return;
    const sub = Keyboard.addListener('keyboardDidShow', () => {
      if (!isSearchFocusedRef.current) closeDropdown();
    });
    return () => sub.remove();
  }, [isVisible, closeDropdown]);

  useEffect(() => {
    if (!isVisible) return;
    const sub = Dimensions.addEventListener('change', () => closeDropdown());
    return () => sub?.remove();
  }, [isVisible, closeDropdown]);

  // ============================================
  // SEARCH
  // ============================================

  const handleSearchFocus = useCallback(() => {
    isSearchFocusedRef.current = true;
  }, []);

  const handleSearchBlur = useCallback(() => {
    isSearchFocusedRef.current = false;
  }, []);

  const handleClearSearch = useCallback(() => {
    setSearchText('');
    searchInputRef.current?.focus();
  }, []);

  // ============================================
  // SELECTION
  // ============================================

  const handleSelectItem = useCallback(
    (item: DropDownItem) => {
      const itemValue = getItemValue(item);

      if (isMultiple) {
        setPendingSelection(prev => {
          const exists = prev.includes(itemValue);
          if (exists) return prev.filter(v => v !== itemValue);
          if (maxSelections && prev.length >= maxSelections) return prev;
          return [...prev, itemValue];
        });
      } else {
        onSelect?.(itemValue);
        closeDropdown();
      }
    },
    [getItemValue, isMultiple, maxSelections, onSelect, closeDropdown],
  );

  const handleDone = useCallback(() => {
    if (isMultiple && onSelect) onSelect(pendingSelection);
    closeDropdown();
  }, [isMultiple, onSelect, pendingSelection, closeDropdown]);

  const handleClearAll = useCallback(() => {
    if (isMultiple) setPendingSelection([]);
  }, [isMultiple]);

  // ============================================
  // DISPLAY TEXT
  // ============================================

  const displayText = useMemo(() => {
    if (isMultiple) {
      let vals: (string | number)[];
      if (Array.isArray(value)) vals = value;
      else if (typeof value === 'string' && value.length > 0)
        vals = value.split(',').map(v => v.trim()).filter(Boolean);
      else vals = [];

      if (vals.length === 0) return null;

      const labels = vals
        .map(v => {
          const found = data.find(item => getItemValue(item) === v);
          return found ? getItemLabel(found) : null;
        })
        .filter(Boolean);

      if (labels.length === 0) return null;
      if (showSelectedCount && labels.length > 2) return `${labels.length} items selected`;
      return labels.join(', ');
    }

    if (value === null || value === undefined || value === '' || Array.isArray(value))
      return null;

    const found = data.find(item => getItemValue(item) === value);
    return found ? getItemLabel(found) : null;
  }, [value, data, getItemValue, getItemLabel, isMultiple, showSelectedCount]);

  // ============================================
  // CHIPS
  // ============================================

  const selectedChips = useMemo(() => {
    if (!isMultiple) return [];
    let vals: (string | number)[];
    if (Array.isArray(value)) vals = value;
    else if (typeof value === 'string' && value.length > 0)
      vals = value.split(',').map(v => v.trim()).filter(Boolean);
    else vals = [];

    return vals
      .map(v => {
        const found = data.find(item => getItemValue(item) === v);
        return found ? { value: v, label: getItemLabel(found) } : null;
      })
      .filter(Boolean) as { value: string | number; label: string }[];
  }, [value, data, getItemValue, getItemLabel, isMultiple]);

  const handleRemoveChip = useCallback(
    (chipValue: string | number) => {
      if (!isMultiple || !onSelect) return;
      let currentVals: (string | number)[];
      if (Array.isArray(value)) currentVals = value;
      else if (typeof value === 'string' && value.length > 0)
        currentVals = value.split(',').map(v => v.trim()).filter(Boolean);
      else currentVals = [];
      onSelect(currentVals.filter(v => v !== chipValue));
    },
    [value, isMultiple, onSelect],
  );

  const triggerDisplayText = useMemo(() => {
    if (isMultiple && !isVisible && selectedChips.length > 0) return null;
    return displayText;
  }, [isMultiple, isVisible, selectedChips.length, displayText]);

  const triggerHasValue = triggerDisplayText !== null;

  // ============================================
  // ITEM CHECK
  // ============================================

  const isItemSelected = useCallback(
    (item: DropDownItem): boolean => {
      const itemValue = getItemValue(item);
      if (isMultiple) return pendingSelection.includes(itemValue);
      return itemValue === value;
    },
    [value, getItemValue, isMultiple, pendingSelection],
  );

  // ============================================
  // RENDER ITEM
  // ============================================

  const renderItem = useCallback(
    ({ item, index }: ListRenderItemInfo<DropDownItem>) => {
      const selected = isItemSelected(item);
      const itemLabel = getItemLabel(item);
      const isLast = index === filteredData.length - 1;
      const atLimit =
        isMultiple && maxSelections
          ? pendingSelection.length >= maxSelections && !selected
          : false;

      // Custom render
      if (renderItemProp) {
        return (
          <TouchableOpacity
            onPress={() => handleSelectItem(item)}
            activeOpacity={atLimit ? 1 : 0.7}
            disabled={atLimit}>
            {renderItemProp(item, selected, index)}
          </TouchableOpacity>
        );
      }

      return (
        <TouchableOpacity
          style={[
            styles.listItemContainer,
            { height: DEFAULTS.ITEM_HEIGHT },
            showItemSeparator &&
            !isLast && [styles.itemSeparator, { borderBottomColor: colors.border }, separatorStyleProp],
            atLimit && styles.listItemDisabled,
            itemStyle,
          ]}
          onPress={() => handleSelectItem(item)}
          activeOpacity={atLimit ? 1 : 0.7}
          disabled={atLimit}>
          {/* Multi-select checkbox */}
          {isMultiple && (
            <View
              style={[
                styles.checkbox,
                { borderColor: colors.checkboxBorder },
                selected && {
                  backgroundColor: colors.checkboxSelected,
                  borderColor: colors.checkboxSelected,
                },
                atLimit && {
                  borderColor: colors.border,
                  backgroundColor: colors.chipBackground,
                },
              ]}>
              {selected &&
                (icons.checkMark ? (
                  <Image source={icons.checkMark} style={styles.checkboxIcon} resizeMode="contain" />
                ) : (
                  <FallbackCheck color={colors.white} />
                ))}
            </View>
          )}

          <Text
            style={[
              styles.listItemText,
              {
                color: atLimit
                  ? colors.disabledText
                  : selected && !isMultiple
                    ? colors.selectedText
                    : colors.text,
                fontWeight: selected && !isMultiple ? '600' : '400',
              },
              selected && !isMultiple && selectedTextStyle,
            ]}
            numberOfLines={1}>
            {itemLabel}
          </Text>

          {/* Single-select checkmark */}
          {!isMultiple &&
            showCheckMark &&
            selected &&
            (icons.checkMark ? (
              <Image
                source={icons.checkMark}
                style={[styles.tickIcon, { tintColor: colors.primary }, checkMarkStyle]}
              />
            ) : (
              <FallbackCheck color={colors.primary} />
            ))}
        </TouchableOpacity>
      );
    },
    [
      isItemSelected,
      getItemLabel,
      handleSelectItem,
      showCheckMark,
      checkMarkStyle,
      showItemSeparator,
      separatorStyleProp,
      filteredData.length,
      isMultiple,
      maxSelections,
      pendingSelection.length,
      colors,
      icons,
      itemStyle,
      selectedTextStyle,
      renderItemProp,
    ],
  );

  const keyExtractor = useCallback(
    (item: DropDownItem, index: number) => `dropdown-${item.value}-${index}`,
    [],
  );

  const getInitialScrollIndex = useCallback(() => {
    if (isMultiple || !value) return 0;
    const idx = filteredData.findIndex(item => getItemValue(item) === value);
    return Math.max(0, idx);
  }, [value, filteredData, getItemValue, isMultiple]);

  // ============================================
  // LAYOUT
  // ============================================

  const titleOffset = title ? 20 : 0;
  const triggerBottomOffset = titleOffset + 4 + DEFAULTS.DROPDOWN_HEIGHT;
  const isBelow = dropdownGeometry.direction === 'below';

  // ============================================
  // RENDER
  // ============================================

  return (
    <View
      style={[
        styles.rootContainer,
        containerStyle,
        isVisible && styles.rootContainerOpen,
        zIndex !== undefined && { zIndex },
      ]}>
      {/* Title */}
      {title &&
        (renderTitleProp ? (
          renderTitleProp(title, isRequired)
        ) : (
          <Text style={[styles.titleText, { color: colors.text }, titleStyle]}>
            {title}
            {isRequired && <Text style={{ color: colors.error }}> *</Text>}
          </Text>
        ))}

      {/* Trigger */}
      <Pressable onPress={handleToggle}>
        <View
          ref={anchorRef}
          collapsable={false}
          style={[
            styles.triggerContainer,
            {
              minHeight: DEFAULTS.DROPDOWN_HEIGHT,
              borderRadius: DEFAULTS.BORDER_RADIUS,
              backgroundColor: colors.background,
              borderColor: isVisible ? colors.borderActive : colors.border,
            },
            triggerStyle,
          ]}>
          <Text
            style={[
              styles.displayText,
              {
                color: triggerHasValue ? colors.text : colors.placeholder,
              },
              triggerHasValue ? selectedTextStyle : placeholderStyle,
            ]}
            numberOfLines={1}>
            {triggerHasValue ? triggerDisplayText : placeholder}
          </Text>

          {icons.arrowDown ? (
            <Image
              source={icons.arrowDown}
              style={[
                styles.arrowIcon,
                {
                  tintColor: isVisible ? colors.text : colors.placeholder,
                  transform: [{ rotate: isVisible ? '180deg' : '0deg' }],
                },
                arrowStyle,
              ]}
            />
          ) : (
            <FallbackArrow
              color={isVisible ? colors.text : colors.placeholder}
              rotated={isVisible}
            />
          )}
        </View>
      </Pressable>

      {/* Chips (multi-select, when closed) */}
      {isMultiple &&
        !isVisible &&
        selectedChips.length > 0 && (
          <View style={styles.chipsContainer}>
            {selectedChips.map(chip =>
              renderChipProp ? (
                <React.Fragment key={`chip-${chip.value}`}>
                  {renderChipProp(chip, () => handleRemoveChip(chip.value))}
                </React.Fragment>
              ) : (
                <View
                  key={`chip-${chip.value}`}
                  style={[
                    styles.chip,
                    { backgroundColor: colors.chipBackground },
                    chipStyle,
                  ]}>
                  <Text
                    style={[
                      styles.chipText,
                      { color: colors.chipText },
                      chipTextStyle,
                    ]}
                    numberOfLines={1}>
                    {chip.label}
                  </Text>
                  <TouchableOpacity
                    onPress={() => handleRemoveChip(chip.value)}
                    style={styles.chipRemove}
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
                    {icons.close ? (
                      <Image
                        source={icons.close}
                        style={[styles.chipRemoveIcon, { tintColor: colors.placeholder }]}
                        resizeMode="contain"
                      />
                    ) : (
                      <FallbackClose color={colors.placeholder} />
                    )}
                  </TouchableOpacity>
                </View>
              ),
            )}
          </View>
        )}

      {/* Dropdown List */}
      {isVisible && anchorPosition !== null && (
        <View
          style={[
            styles.dropdownList,
            {
              borderRadius: DEFAULTS.BORDER_RADIUS,
              backgroundColor: colors.background,
              shadowColor: colors.shadow,
              maxHeight: dropdownGeometry.maxHeight,
            },
            isBelow
              ? { top: triggerBottomOffset + DEFAULTS.DROPDOWN_GAP }
              : { bottom: triggerBottomOffset + DEFAULTS.DROPDOWN_GAP },
            dropdownStyle,
          ]}
          onStartShouldSetResponder={() => true}>
          {/* Search */}
          {searchable && (
            <View style={[styles.searchContainer, { borderColor: colors.border }]}>
              {icons.search ? (
                <Image
                  source={icons.search}
                  style={[styles.searchIcon, { tintColor: colors.searchIcon }]}
                  resizeMode="contain"
                />
              ) : (
                <FallbackSearch color={colors.searchIcon} />
              )}
              <TextInput
                ref={searchInputRef}
                style={[
                  styles.searchInput,
                  { color: colors.text, height: DEFAULTS.SEARCH_HEIGHT },
                  searchInputStyle,
                ]}
                placeholder={searchPlaceholder}
                placeholderTextColor={colors.placeholder}
                value={searchText}
                onChangeText={setSearchText}
                onFocus={handleSearchFocus}
                onBlur={handleSearchBlur}
                autoCorrect={false}
                autoCapitalize="none"
                returnKeyType="search"
              />
              {searchText.length > 0 && (
                <TouchableOpacity onPress={handleClearSearch} style={styles.clearButton}>
                  {icons.close ? (
                    <Image
                      source={icons.close}
                      style={[styles.clearIcon, { tintColor: colors.placeholder }]}
                      resizeMode="contain"
                    />
                  ) : (
                    <FallbackClose color={colors.placeholder} />
                  )}
                </TouchableOpacity>
              )}
            </View>
          )}

          {/* Multi-select header */}
          {isMultiple && pendingSelection.length > 0 && (
            <View style={[styles.multiHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.multiHeaderCount, { color: colors.text }]}>
                {pendingSelection.length} selected
                {maxSelections ? ` (max ${maxSelections})` : ''}
              </Text>
              <TouchableOpacity onPress={handleClearAll}>
                <Text style={[styles.clearAllText, { color: colors.clearAllText }]}>
                  Clear all
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* List */}
          {filteredData.length > 0 ? (
            <FlatList
              data={filteredData}
              renderItem={renderItem}
              keyExtractor={keyExtractor}
              bounces={false}
              nestedScrollEnabled
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="always"
              getItemLayout={(_, index) => ({
                length: DEFAULTS.ITEM_HEIGHT,
                offset: DEFAULTS.ITEM_HEIGHT * index,
                index,
              })}
              initialScrollIndex={getInitialScrollIndex()}
            />
          ) : renderEmpty ? (
            renderEmpty()
          ) : (
            <View style={styles.emptyContainer}>
              <Text style={[styles.emptyText, { color: colors.placeholder }]}>
                No results found
              </Text>
            </View>
          )}

          {/* Multi-select footer */}
          {isMultiple && (
            <View style={[styles.multiFooter, { borderTopColor: colors.border }]}>
              <TouchableOpacity
                style={[
                  styles.doneButton,
                  {
                    backgroundColor: colors.doneButtonBackground,
                    borderRadius: DEFAULTS.BORDER_RADIUS,
                  },
                  doneButtonStyle,
                ]}
                onPress={handleDone}
                activeOpacity={0.7}>
                <Text
                  style={[
                    styles.doneText,
                    { color: colors.doneButtonText },
                    doneButtonTextStyle,
                  ]}>
                  Done
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}

      {/* Error */}
      {showError && (
        <Text style={[styles.errorText, { color: colors.error }, errorStyle]}>
          {errorMessage || `Please select ${title?.toLowerCase() || 'an option'}`}
        </Text>
      )}
    </View>
  );
}

// ============================================
// STYLES
// ============================================

const styles = StyleSheet.create({
  rootContainer: {
    position: 'relative',
  },
  rootContainerOpen: {
    zIndex: 9999,
    ...Platform.select({ android: { elevation: 9999 } }),
  },
  titleText: {
    fontSize: 14,
    fontWeight: '500',
  },
  triggerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    borderWidth: 1,
    paddingHorizontal: 15,
  },
  displayText: {
    flex: 1,
    fontSize: 14,
  },
  arrowIcon: {
    width: 16,
    height: 16,
    resizeMode: 'contain',
    marginLeft: 8,
  },
  dropdownList: {
    position: 'absolute',
    left: 0,
    right: 0,
    paddingVertical: 9,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    ...Platform.select({ android: { elevation: 12 } }),
    overflow: 'hidden',
    zIndex: 10000,
  },
  // Search
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 10,
    marginBottom: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  searchIcon: {
    width: 16,
    height: 16,
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
  },
  clearButton: {
    padding: 4,
    marginLeft: 4,
  },
  clearIcon: {
    width: 14,
    height: 14,
  },
  // Empty
  emptyContainer: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
  },
  // Multi header
  multiHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  multiHeaderCount: {
    fontSize: 13,
    fontWeight: '500',
  },
  clearAllText: {
    fontSize: 13,
    fontWeight: '500',
  },
  // Checkbox
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1,
    marginRight: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxIcon: {
    width: 12,
    height: 12,
    tintColor: '#FFFFFF',
  },
  // Footer
  multiFooter: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
    paddingHorizontal: 10,
    paddingBottom: 2,
  },
  doneButton: {
    height: 38,
    justifyContent: 'center',
    alignItems: 'center',
  },
  doneText: {
    fontSize: 14,
    fontWeight: '600',
  },
  // List items
  listItemContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
  },
  listItemDisabled: {
    opacity: 0.5,
  },
  listItemText: {
    fontSize: 14,
    flex: 1,
  },
  tickIcon: {
    width: 14,
    height: 14,
    resizeMode: 'contain',
  },
  itemSeparator: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  errorText: {
    marginTop: 2,
    fontSize: 12,
    fontWeight: '500',
  },
  // Chips
  chipsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 8,
    gap: 6,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 6,
    paddingLeft: 10,
    paddingRight: 6,
    paddingVertical: 6,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '500',
    maxWidth: 180,
  },
  chipRemove: {
    marginLeft: 6,
    padding: 2,
  },
  chipRemoveIcon: {
    width: 12,
    height: 12,
  },
});