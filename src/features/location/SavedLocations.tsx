import { useMemo, useRef, useState } from 'react';
import type { DragEvent } from 'react';
import {
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import type { SelectedLocation } from '../../domain/location/locationTypes';
import type { SavedLocation } from '../../domain/location/savedLocationTypes';
import { uiColors } from '../../ui/visualStyle';
import { formatLocationCoordinates } from './formatLocation';
import { LocationActionLabel } from './LocationActionLabel';
import { getSavedLocationId } from './useSavedLocations';

type Props = {
  onSelect: (location: SelectedLocation) => void;
  onRemove: (location: SelectedLocation) => void;
  onReorder: (locations: SavedLocation[]) => void;
  onDragStateChange: (isDragging: boolean) => void;
  locations: SavedLocation[];
  isLoaded: boolean;
};

type RowLayout = { y: number; height: number };
type DragSession = { id: string; startCenter: number };
type PendingDrop = { id: string; index: number };

const REORDER_HOVER_DELAY_MS = 320;

function moveLocation(locations: SavedLocation[], id: string, toIndex: number) {
  const fromIndex = locations.findIndex((saved) => getSavedLocationId(saved.location) === id);
  if (fromIndex < 0 || fromIndex === toIndex) return locations;

  const next = [...locations];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(Math.max(0, Math.min(toIndex, next.length)), 0, moved);
  return next;
}

export function SavedLocations({
  isLoaded,
  locations,
  onDragStateChange,
  onRemove,
  onReorder,
  onSelect,
}: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [previewOrder, setPreviewOrder] = useState<SavedLocation[] | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const orderRef = useRef(locations);
  const layoutsRef = useRef(new Map<string, RowLayout>());
  const dragRef = useRef<DragSession | null>(null);
  const draggedIdRef = useRef<string | null>(null);
  const pendingDropRef = useRef<PendingDrop | null>(null);
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const panResponderGrantedRef = useRef(false);
  const suppressNextPressRef = useRef(false);
  const onDragStateChangeRef = useRef(onDragStateChange);
  const onReorderRef = useRef(onReorder);

  orderRef.current = previewOrder ?? locations;
  onDragStateChangeRef.current = onDragStateChange;
  onReorderRef.current = onReorder;

  function updatePreview(next: SavedLocation[]) {
    orderRef.current = next;
    setPreviewOrder(next);
  }

  function clearPendingDrop() {
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = null;
    pendingDropRef.current = null;
  }

  function scheduleDropPreview(id: string, index: number) {
    const order = orderRef.current;
    const currentIndex = order.findIndex((saved) => getSavedLocationId(saved.location) === id);
    if (currentIndex === index) {
      clearPendingDrop();
      return;
    }

    if (pendingDropRef.current?.id === id && pendingDropRef.current.index === index) return;

    clearPendingDrop();
    pendingDropRef.current = { id, index };
    hoverTimerRef.current = setTimeout(() => {
      const pending = pendingDropRef.current;
      if (!pending || draggedIdRef.current !== pending.id) return;
      updatePreview(moveLocation(orderRef.current, pending.id, pending.index));
      clearPendingDrop();
    }, REORDER_HOVER_DELAY_MS);
  }

  function getWebDropIndex(order: SavedLocation[], sourceId: string, targetId: string, afterTarget: boolean) {
    const withoutSource = order.filter((saved) => getSavedLocationId(saved.location) !== sourceId);
    const targetIndex = withoutSource.findIndex((saved) => getSavedLocationId(saved.location) === targetId);
    return targetIndex < 0 ? -1 : targetIndex + (afterTarget ? 1 : 0);
  }

  function finishNativeDrag(shouldSave: boolean) {
    const drag = dragRef.current;
    const next = orderRef.current;
    clearPendingDrop();
    dragRef.current = null;
    panResponderGrantedRef.current = false;
    setDraggedId(null);
    setPreviewOrder(null);
    onDragStateChangeRef.current(false);
    if (shouldSave && drag) onReorderRef.current(next);
  }

  const panResponder = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: () => dragRef.current !== null,
    onMoveShouldSetPanResponderCapture: () => dragRef.current !== null,
    onPanResponderGrant: () => { panResponderGrantedRef.current = true; },
    onPanResponderMove: (_, gesture) => {
      const drag = dragRef.current;
      if (!drag) return;
      const pointerCenter = drag.startCenter + gesture.dy;
      const order = orderRef.current;
      const toIndex = order.reduce((count, saved) => {
        const id = getSavedLocationId(saved.location);
        if (id === drag.id) return count;
        const layout = layoutsRef.current.get(id);
        return layout && layout.y + layout.height / 2 < pointerCenter ? count + 1 : count;
      }, 0);
      scheduleDropPreview(drag.id, toIndex);
    },
    onPanResponderRelease: () => finishNativeDrag(true),
    onPanResponderTerminate: () => finishNativeDrag(false),
    onPanResponderTerminationRequest: () => false,
  }), []);

  function beginNativeDrag(id: string) {
    if (locations.length < 2) return;
    const order = orderRef.current;
    const layout = layoutsRef.current.get(id);
    if (!layout) return;

    dragRef.current = { id, startCenter: layout.y + layout.height / 2 };
    panResponderGrantedRef.current = false;
    suppressNextPressRef.current = true;
    draggedIdRef.current = id;
    setDraggedId(id);
    updatePreview(order);
    onDragStateChangeRef.current(true);
  }

  function finishWebDrag() {
    clearPendingDrop();
    draggedIdRef.current = null;
    setDraggedId(null);
    setDropTargetId(null);
    setPreviewOrder(null);
    onDragStateChangeRef.current(false);
  }

  function startWebDrag(event: DragEvent<HTMLDivElement>, id: string) {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', id);
    const transparentDragImage = document.createElement('canvas');
    transparentDragImage.width = 1;
    transparentDragImage.height = 1;
    event.dataTransfer.setDragImage(transparentDragImage, 0, 0);
    draggedIdRef.current = id;
    updatePreview(locations);
    setDraggedId(id);
    onDragStateChangeRef.current(true);
  }

  function dropOnWebRow(event: DragEvent<HTMLDivElement>, targetId: string) {
    event.preventDefault();
    const sourceId = draggedIdRef.current || event.dataTransfer.getData('text/plain');
    if (!sourceId) return;

    const order = orderRef.current;
    const bounds = event.currentTarget.getBoundingClientRect();
    const afterTarget = event.clientY > bounds.top + bounds.height / 2;
    const nextIndex = getWebDropIndex(order, sourceId, targetId, afterTarget);
    const next = nextIndex < 0 ? order : moveLocation(order, sourceId, nextIndex);
    clearPendingDrop();
    updatePreview(next);
    onReorderRef.current(next);
  }

  const shownLocations = previewOrder ?? locations;
  const nativePanHandlers = Platform.OS === 'web' ? {} : panResponder.panHandlers;

  return (
    <View style={styles.section}>
      {Platform.OS === 'web' ? (
        <button
          aria-expanded={isOpen}
          onClick={() => setIsOpen((open) => !open)}
          style={{
            alignItems: 'center',
            background: 'transparent',
            border: 0,
            color: uiColors.ink,
            cursor: 'pointer',
            display: 'flex',
            fontFamily: 'system-ui, sans-serif',
            fontSize: 15,
            fontWeight: 400,
            justifyContent: 'center',
            minHeight: 48,
            padding: 8,
            position: 'relative',
            width: '100%',
          }}
          type="button"
        >
          <LocationActionLabel label="Saved locations" />
          <span
            aria-hidden="true"
            style={{
              color: uiColors.ink,
              fontSize: 19,
              lineHeight: '22px',
              position: 'absolute',
              right: 12,
            }}
          >
            {isOpen ? '⌃' : '⌄'}
          </span>
        </button>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: isOpen }}
          onPress={() => setIsOpen((open) => !open)}
          style={({ pressed }) => [styles.savedButton, pressed && styles.pressed]}
        >
          <LocationActionLabel label="Saved locations" />
          <Text style={styles.savedButtonIcon}>{isOpen ? '⌃' : '⌄'}</Text>
        </Pressable>
      )}

      {isOpen && (
        <View style={styles.body} {...nativePanHandlers}>
          <View style={styles.bodyDivider} />
          {locations.length === 0 && (
            <Text style={styles.empty}>
              {!isLoaded
                ? 'Loading saved locations…'
                : 'Saved locations will appear here.'}
            </Text>
          )}

          {shownLocations.map((savedLocation, index) => {
            const id = getSavedLocationId(savedLocation.location);
            const isDragged = draggedId === id;
            const row = (
              <View style={[styles.row, isDragged && styles.draggedRow]}>
                <Pressable
                  accessibilityHint={Platform.OS === 'web'
                    ? 'Drag this row to change its order'
                    : 'Long press and drag to change its order'}
                  accessibilityRole="button"
                  onLongPress={Platform.OS === 'web' ? undefined : () => beginNativeDrag(id)}
                  delayLongPress={350}
                  onPressIn={() => { suppressNextPressRef.current = false; }}
                  onTouchEnd={() => {
                    if (dragRef.current?.id === id && !panResponderGrantedRef.current) {
                      finishNativeDrag(false);
                    }
                  }}
                  onPress={() => {
                    if (suppressNextPressRef.current) {
                      suppressNextPressRef.current = false;
                      return;
                    }
                    onSelect(savedLocation.location);
                  }}
                  style={styles.selectButton}
                >
                  <Text numberOfLines={1} style={styles.locationName}>
                    {savedLocation.name}
                  </Text>
                  <Text style={styles.coordinates}>
                    {formatLocationCoordinates(savedLocation.location)}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityLabel={`Remove ${savedLocation.name} from saved locations`}
                  accessibilityRole="button"
                  hitSlop={8}
                  onPress={() => onRemove(savedLocation.location)}
                  style={({ pressed }) => [styles.removeButton, pressed && styles.pressed]}
                >
                  <Text style={styles.removeText}>×</Text>
                </Pressable>
              </View>
            );
            const divider = index < shownLocations.length - 1 && <View style={styles.rowDivider} />;

            if (Platform.OS === 'web') {
              return (
                <div
                  aria-label={`${savedLocation.name}, drag to reorder`}
                  key={id}
                  draggable
                  onDragStart={(event) => startWebDrag(event, id)}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDropTargetId(id);
                    const sourceId = draggedIdRef.current;
                    if (!sourceId || sourceId === id) return;
                    const bounds = event.currentTarget.getBoundingClientRect();
                    const afterTarget = event.clientY > bounds.top + bounds.height / 2;
                    const index = getWebDropIndex(orderRef.current, sourceId, id, afterTarget);
                    if (index >= 0) scheduleDropPreview(sourceId, index);
                  }}
                  onDragLeave={() => setDropTargetId(null)}
                  onDrop={(event) => dropOnWebRow(event, id)}
                  onDragEnd={finishWebDrag}
                  style={{
                    backgroundColor: dropTargetId === id ? 'rgba(130, 118, 101, 0.08)' : 'transparent',
                    borderRadius: 8,
                    boxShadow: isDragged ? '0 4px 12px rgba(0, 0, 0, 0.14)' : 'none',
                    cursor: isDragged ? 'grabbing' : 'grab',
                    opacity: isDragged ? 0.86 : 1,
                    transform: isDragged ? 'scale(1.02)' : 'scale(1)',
                    transition: 'transform 120ms ease, box-shadow 120ms ease',
                    width: '100%',
                  }}
                >
                  {row}
                  {divider}
                </div>
              );
            }

            return (
              <View
                key={id}
                onLayout={(event) => {
                  const { y, height } = event.nativeEvent.layout;
                  layoutsRef.current.set(id, { y, height });
                }}
              >
                {row}
                {divider}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { width: '100%' },
  savedButton: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 8,
    position: 'relative',
  },
  savedButtonIcon: {
    color: uiColors.ink,
    fontSize: 19,
    lineHeight: 22,
    position: 'absolute',
    right: 12,
  },
  body: {
    paddingHorizontal: 12,
    paddingBottom: 4,
  },
  bodyDivider: {
    alignSelf: 'center',
    backgroundColor: uiColors.line,
    height: 1,
    marginBottom: 4,
    width: 48,
  },
  empty: {
    color: uiColors.muted,
    fontSize: 13,
    lineHeight: 19,
    paddingHorizontal: 5,
    paddingVertical: 10,
    textAlign: 'center',
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    marginHorizontal: 4,
  },
  draggedRow: {
    backgroundColor: uiColors.page,
    borderRadius: 8,
    elevation: 4,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.14,
    shadowRadius: 8,
    transform: [{ scale: 1.02 }],
    zIndex: 2,
  },
  rowDivider: {
    alignSelf: 'center',
    backgroundColor: uiColors.line,
    height: 1,
    marginVertical: 3,
    width: 48,
  },
  selectButton: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 42,
  },
  locationName: {
    color: uiColors.ink,
    fontSize: 14,
    fontWeight: '400',
    textAlign: 'center',
  },
  coordinates: {
    color: uiColors.muted,
    fontSize: 11,
    marginTop: 2,
    textAlign: 'center',
  },
  removeButton: {
    alignItems: 'center',
    height: 36,
    justifyContent: 'center',
    position: 'absolute',
    right: 0,
    width: 36,
  },
  removeText: {
    color: uiColors.ink,
    fontSize: 21,
    lineHeight: 24,
  },
  pressed: { opacity: 0.65 },
});
