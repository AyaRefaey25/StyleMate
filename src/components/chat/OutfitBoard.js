import React, { useMemo, useRef, useState } from 'react';
import {
  View,
  Image,
  Text,
  Animated,
  PanResponder,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppColors } from "../../styles/colors";

/**
 * لوحة الإطلالة: القطع مترصّصة مكان ما بتتلبس (علوي فوق، سفلي تحت، حذاء تحت خالص،
 * والإكسسوارات والشنطة على الجنب)، واليوزر يقدر يسحب أي قطعة ويحركها.
 *
 * props:
 *  - pieces: قطع الإطلالة من السيرفر [{ itemId, name, category, imageUrl }]
 *  - onDragStateChange(isDragging): عشان الشاشة توقف السكرول وقت السحب
 *
 * ملحوظة: الصور لسه بخلفيتها (مفيش إزالة خلفية في الباك اند)، فكل قطعة في مربع أبيض.
 */

// مكان كل قسم في اللوحة: نسبة من العرض والطول (مركز القطعة) + عرض القطعة
const SLOT_LAYOUT = {
  outerwear: { x: 0.2, y: 0.28, w: 0.3 },
  top: { x: 0.5, y: 0.2, w: 0.34 },
  dress: { x: 0.5, y: 0.36, w: 0.36, tall: true },
  bottom: { x: 0.5, y: 0.55, w: 0.32, tall: true },
  shoes: { x: 0.5, y: 0.86, w: 0.28 },
  bag: { x: 0.82, y: 0.56, w: 0.26 },
  accessory: { x: 0.82, y: 0.22, w: 0.22 },
};
// أماكن احتياطية لقسم مش معروف أو قطعتين من نفس القسم
const SPARE_SPOTS = [
  { x: 0.18, y: 0.62, w: 0.24 },
  { x: 0.82, y: 0.84, w: 0.22 },
  { x: 0.18, y: 0.86, w: 0.22 },
];
const BOARD_RATIO = 1.15; // الطول = العرض × 1.15

const normalizeSlot = (category) => {
  const value = String(category || '').toLowerCase();
  if (SLOT_LAYOUT[value]) return value;
  if (/jacket|coat|blazer|outer/.test(value)) return 'outerwear';
  if (/shoe|sneaker|boot|heel|sandal/.test(value)) return 'shoes';
  if (/pant|jean|skirt|short|trouser|bottom/.test(value)) return 'bottom';
  if (/bag|purse/.test(value)) return 'bag';
  if (/dress|abaya|jumpsuit/.test(value)) return 'dress';
  if (/acc|jewel|watch|belt|scarf|hat|necklace|earring/.test(value)) return 'accessory';
  return 'top';
};

// يحسب مكان البداية لكل قطعة (بالبكسل) حسب قسمها
const buildLayout = (pieces, boardWidth) => {
  const boardHeight = boardWidth * BOARD_RATIO;
  const used = {};
  let spare = 0;
  return pieces.map((piece) => {
    const slot = normalizeSlot(piece.category);
    let spot = SLOT_LAYOUT[slot];
    if (used[slot]) spot = SPARE_SPOTS[spare++ % SPARE_SPOTS.length];
    used[slot] = true;
    const width = spot.w * boardWidth;
    const height = spot.tall ? width * 1.25 : width;
    return {
      left: spot.x * boardWidth - width / 2,
      top: Math.min(spot.y * boardHeight - height / 2, boardHeight - height - 6),
      width,
      height,
    };
  });
};

function DraggablePiece({ piece, frame, zIndex, onDragStart, onDragEnd, resetKey }) {
  const pan = useRef(new Animated.ValueXY()).current;
  const lastResetKey = useRef(resetKey);
  if (lastResetKey.current !== resetKey) {
    lastResetKey.current = resetKey;
    pan.setValue({ x: 0, y: 0 });
    pan.setOffset({ x: 0, y: 0 });
  }

  // الـ callbacks في ref: الـ PanResponder لازم يتعمل مرة واحدة،
  // لو اتعمل من جديد وسط السحب الحركة بتتلخبط
  const callbacks = useRef({ onDragStart, onDragEnd });
  callbacks.current = { onDragStart, onDragEnd };

  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      // ما نسيبش السحب للسكرول وهو شغال
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        pan.extractOffset();
        callbacks.current.onDragStart();
      },
      onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], {
        useNativeDriver: false,
      }),
      onPanResponderRelease: () => {
        pan.flattenOffset();
        callbacks.current.onDragEnd();
      },
      onPanResponderTerminate: () => {
        pan.flattenOffset();
        callbacks.current.onDragEnd();
      },
    })
  ).current;

  return (
    <Animated.View
      {...responder.panHandlers}
      style={[
        styles.piece,
        { left: frame.left, top: frame.top, width: frame.width, height: frame.height, zIndex, elevation: zIndex },
        { transform: pan.getTranslateTransform() },
      ]}
      accessibilityLabel={piece.name || 'قطعة'}
    >
      {piece.imageUrl ? (
        <Image source={{ uri: piece.imageUrl }} style={styles.pieceImage} resizeMode="contain" />
      ) : (
        <View style={styles.piecePlaceholder}>
          <Ionicons name="shirt-outline" size={22} color={AppColors.primaryBorder} />
          <Text style={styles.placeholderText} numberOfLines={2}>{piece.name}</Text>
        </View>
      )}
    </Animated.View>
  );
}

export default function OutfitBoard({ pieces = [], onDragStateChange }) {
  // عرض ثابت من عرض الشاشة: فقاعة الرسالة بتاخد مقاس محتواها، فـ '100%' ممكن تطلع صغيرة
  const { width: screenWidth } = useWindowDimensions();
  const boardWidth = Math.min(Math.round(screenWidth * 0.72), 360);
  // آخر قطعة اتسحبت تبقى فوق الباقي
  const [order, setOrder] = useState(() => pieces.map((_, index) => index));
  const [resetKey, setResetKey] = useState(0);
  const [moved, setMoved] = useState(false);

  const layout = useMemo(
    () => (boardWidth ? buildLayout(pieces, boardWidth) : []),
    [pieces, boardWidth]
  );

  if (!pieces.length) return null;

  return (
    <View>
      <View
        style={[styles.board, { width: boardWidth, height: boardWidth * BOARD_RATIO }]}
      >
        {layout.map((frame, index) => (
          <DraggablePiece
            key={`${pieces[index].itemId || 'piece'}-${index}`}
            piece={pieces[index]}
            frame={frame}
            zIndex={order.indexOf(index) + 1}
            resetKey={resetKey}
            onDragStart={() => {
              setOrder((current) => [...current.filter((i) => i !== index), index]);
              onDragStateChange?.(true);
            }}
            onDragEnd={() => {
              setMoved(true);
              onDragStateChange?.(false);
            }}
          />
        ))}
      </View>
      <View style={styles.footer}>
        <Text style={styles.hint}>اسحب أي قطعة وحرّكها</Text>
        {moved && (
          <TouchableOpacity
            onPress={() => {
              setResetKey((key) => key + 1);
              setMoved(false);
            }}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
          >
            <Text style={styles.reset}>رجّع الترتيب</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  board: {
    borderRadius: 16,
    backgroundColor: AppColors.surfaceSoft,
    overflow: 'hidden',
  },
  piece: {
    position: 'absolute',
    backgroundColor: AppColors.white,
    borderRadius: 14,
    padding: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
  },
  pieceImage: { width: '100%', height: '100%', borderRadius: 10 },
  piecePlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 },
  placeholderText: { fontSize: 10, color: AppColors.textSubtle, textAlign: 'center' },
  footer: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  hint: { fontSize: 11, color: AppColors.placeholder },
  reset: { fontSize: 11.5, fontWeight: '700', color: AppColors.primary },
});
