/**
 * src/screens/chat/AIChatScreen.js
 * محادثة المنسّق الذكي: تحديث تفاؤلي، إلغاء، إعادة محاولة، قفل الحصة، polling عبر ai.js
 */
import React, { useState, useEffect, useCallback, useRef, useContext } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ScrollView,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Image,
  ActivityIndicator,
  Linking,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect } from '@react-navigation/native';
import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';
import {
  createAiConversation,
  getAiConversationMessages,
  getAiConversations,
  deleteAiConversation,
  submitStylistFeedback,
  sendStylistMessage,
  cancelStylistRequest,
  fetchAiQuotaStatus,
  normalizeError,
} from '../../api/ai';
import { uploadImageToCloudinary, saveWardrobeItemFromChat } from '../../api/wardrobe';
import { withGuestGuard } from '../../components/GuestPrompt';
import OutfitBoard from '../../components/chat/OutfitBoard';
import { DATE_LOCALE } from "../../utils/locale";
import BackButton from "../../components/shared/BackButton";
import { AppColors } from "../../styles/colors";

const ACCENT = AppColors.primary;
const ACCENT_SOFT = AppColors.primarySoft;
const BG = AppColors.background;
const INK = AppColors.text;
const MUTED = AppColors.textSubtle;
const DANGER = '#B04A4A';

const SLOW_HINT_AFTER_MS = 10000;
const QUOTA_REFRESH_THROTTLE_MS = 20000;

const PROMPT_CHIPS = [
  'اقتراح إطلالة لمقابلة عمل',
  'ما المناسب لطقس اليوم؟',
  'تنسيق طقم كاجوال',
  'تقييم قطعة سأرسلها',
];

// أسئلة متابعة تظهر لما الرد ما فيهوش قطع كافية، عشان الحوار يكمل
const DEFAULT_FOLLOW_UPS = [
  'في الصيف',
  'في الشتاء',
  'ميزانيتي أقل من 1500 جنيه',
  'ستايل كلاسيكي',
  'ستايل عصري',
];

const nowTime = () =>
  new Date().toLocaleTimeString(DATE_LOCALE, { hour: '2-digit', minute: '2-digit' });

const buildWelcomeMessage = () => ({
  id: `welcome-${Date.now()}`,
  text: 'أهلاً بك! أنا منسق الأزياء الذكي في مُرافق. شاركني بالمناسبة المطلوبة أو ارفع صورة لقطعة معينة لمساعدتك في تنسيق الإطلالة المناسبة.',
  isAI: true,
  isWelcome: true,
  time: 'الآن',
});

const mapServerMessage = (message) => {
  const structured = message.structuredResult || null;
  const isAI = message.role === 'assistant';
  const timestamp = message.createdAt ? new Date(message.createdAt) : new Date();

  return {
    id: String(message.id || message._id || `${message.role || 'message'}-${timestamp.getTime()}`),
    text: isAI
      ? structured?.assistantMessage || message.content || message.text || ''
      : message.content,
    imagePreview: message.imageUrl || null,
    isAI,
    time: timestamp.toLocaleTimeString(DATE_LOCALE, { hour: '2-digit', minute: '2-digit' }),
    structured: isAI ? structured : null,
    _ts: timestamp.getTime(),
  };
};

const isValidImageUrl = (value) =>
  typeof value === 'string' &&
  /^(https?:\/\/|file:\/\/|content:\/\/|data:image\/)/i.test(value.trim());

const getItemIdentifier = (item) =>
  item?.id ?? item?._id ?? item?.itemId ?? item?.productId;

const deduplicateItemsById = (items) => {
  const seenIds = new Set();
  return items.filter((item) => {
    const identifier = getItemIdentifier(item);
    if (identifier == null) return true;
    const id = String(identifier);
    if (seenIds.has(id)) return false;
    seenIds.add(id);
    return true;
  });
};

const getAssistantText = (response, refused) => {
  const text = response?.assistantMessage ?? response?.content;
  if (typeof text === 'string' && text.trim()) return text.trim();
  return refused && typeof response?.message === 'string' ? response.message.trim() : '';
};

const getRenderableOutfitItems = (data) => {
  const outfits = Array.isArray(data?.outfits) ? data.outfits : [];
  const wardrobeOutfits = outfits
    .map((outfit, index) => ({
      ...outfit,
      id: outfit?.outfitId || outfit?.id || outfit?._id || `outfit-${index}`,
      fromYourWardrobe: deduplicateItemsById(
        Array.isArray(outfit?.fromYourWardrobe) ? outfit.fromYourWardrobe : []
      ).map((item) => ({
        ...item,
        imageUrl: isValidImageUrl(item?.imageUrl) ? item.imageUrl.trim() : null,
      })),
    }))
    .filter((outfit) => outfit.fromYourWardrobe.length > 0);
  const wardrobeItems = outfits.flatMap((outfit) =>
    Array.isArray(outfit?.fromYourWardrobe) ? outfit.fromYourWardrobe : []
  );
  const shoppingItems = deduplicateItemsById([
    ...(Array.isArray(data?.suggestedToAcquire) ? data.suggestedToAcquire : []),
    ...(Array.isArray(data?.suggestedStoreItems) ? data.suggestedStoreItems : []),
    ...(Array.isArray(data?.suggestedItems) ? data.suggestedItems : []),
  ])
    .filter((item) => isValidImageUrl(item?.imageUrl))
    .map((item) => ({ ...item, imageUrl: item.imageUrl.trim() }));

  return { wardrobeItems, wardrobeOutfits, shoppingItems };
};

const hasRenderableRecommendations = (data) => {
  const { wardrobeItems, shoppingItems } = getRenderableOutfitItems(data);
  return wardrobeItems.length > 0 || shoppingItems.length > 0;
};

/* حاجز أخطاء: لو رد الـ AI جاي بشكل غير متوقع ما يوقعش الشاشة كلها */
class SafeBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error) {
    console.log('Structured content render failed:', error?.message);
  }
  render() {
    if (this.state.failed) return null;
    return this.props.children;
  }
}

function ChatHeader({
  navigation,
  onNewConversation,
  onDeleteConversation,
  newConversationDisabled,
  deleteConversationDisabled,
}) {
  return (
    <View style={styles.header}>
      <BackButton />
      <View style={styles.headerCenter}>
        <Text style={styles.headerTitle}>منسق الأزياء الذكي</Text>
      </View>
      <View style={styles.headerActions}>
        <TouchableOpacity
          style={styles.glassBtn}
          onPress={onNewConversation}
          disabled={newConversationDisabled}
          accessibilityRole="button"
          accessibilityLabel="محادثة جديدة"
        >
          <Ionicons name="refresh-outline" size={18} color={INK} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.glassBtn}
          onPress={onDeleteConversation}
          disabled={deleteConversationDisabled}
          accessibilityRole="button"
          accessibilityLabel="حذف المحادثة"
        >
          <Ionicons name="trash-outline" size={17} color={DANGER} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

// أسماء الأقسام بالعربي (السيرفر بيبعتها بالإنجليزي: top / bottom / shoes ...)
const SLOT_LABELS_AR = {
  top: 'قطعة علوية',
  bottom: 'بنطلون أو جيبة',
  shoes: 'حذاء',
  outerwear: 'جاكيت',
  dress: 'فستان',
  accessory: 'إكسسوار',
  bag: 'شنطة',
};

// القطع الناقصة: الوصف العربي من السيرفر (gapDescriptions) لو موجود،
// وإلا أسماء الأقسام مترجمة. ومش بنخلط الاتنين (كان بيطلع "top, bottom, shoes" وسط الكلام)
const getMissingPieces = (data) => {
  const gaps = (Array.isArray(data?.gapDescriptions) ? data.gapDescriptions : [])
    .map((gap) => (typeof gap === 'string' ? gap : gap?.description || gap?.label || ''))
    .map((text) => String(text).trim())
    .filter(Boolean);
  if (gaps.length) return [...new Set(gaps)];
  return [...new Set(
    (Array.isArray(data?.missingSlots) ? data.missingSlots : [])
      .map((slot) => SLOT_LABELS_AR[String(slot).toLowerCase()] || '')
      .filter(Boolean)
  )];
};

// قطعة مقترحة من متجر: صورة، اسم، متجر وسعر، ولينك الشراء
function ShopItemCard({ item, onOpenLink }) {
  const canOpen = Boolean(item.sourceUrl);
  const price = item.estimatedPriceEgp != null ? `${Math.round(item.estimatedPriceEgp)} ج.م` : null;
  const meta = [item.retailer, price].filter(Boolean).join(' · ');
  return (
    <TouchableOpacity
      style={styles.shopCard}
      activeOpacity={canOpen ? 0.8 : 1}
      onPress={() => canOpen && onOpenLink(item.sourceUrl)}
      accessibilityRole={canOpen ? 'link' : undefined}
      accessibilityLabel={canOpen ? `افتح ${item.title} في المتجر` : item.title}
    >
      {item.imageUrl ? (
        <Image source={{ uri: item.imageUrl }} style={styles.shopImage} resizeMode="cover" />
      ) : (
        <View style={[styles.shopImage, styles.pieceImagePlaceholder]}>
          <Ionicons name="bag-handle-outline" size={22} color={AppColors.primaryBorder} />
        </View>
      )}
      <View style={styles.shopBody}>
        <Text style={styles.shopTitle} numberOfLines={2}>{item.title || item.itemType}</Text>
        {!!meta && <Text style={styles.shopMeta} numberOfLines={1}>{meta}</Text>}
        {canOpen && (
          <View style={styles.shopLinkRow}>
            <Ionicons name="open-outline" size={12} color={ACCENT} />
            <Text style={styles.shopLink}>افتح في المتجر</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

function FeedbackButtons({ selected, pending, onFeedback }) {
  return (
    <View style={styles.feedbackRow}>
      {[
        { value: 'liked', icon: 'thumbs-up-outline', label: 'أعجبني' },
        { value: 'disliked', icon: 'thumbs-down-outline', label: 'لم يعجبني' },
      ].map(({ value, icon, label }) => (
        <TouchableOpacity
          key={value}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ selected: selected === value, disabled: Boolean(pending) }}
          style={[styles.feedbackButton, selected === value && styles.feedbackButtonSelected]}
          onPress={() => onFeedback(value)}
          disabled={pending}
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
        >
          <Ionicons name={icon} size={15} color={selected === value ? AppColors.white : MUTED} />
        </TouchableOpacity>
      ))}
    </View>
  );
}

// ردود المساعد ممكن تيجي إنجليزي: نظبط اتجاه النص حسب لغته بدل ما يتحاذي يمين دايماً
const ARABIC_CHARS = /[\u0600-\u06FF]/;
const textDirectionStyle = (text) =>
  ARABIC_CHARS.test(text || '')
    ? { textAlign: 'right', writingDirection: 'rtl' }
    : { textAlign: 'left', writingDirection: 'ltr' };

function StructuredResponse({
  data,
  feedbackByOutfitId,
  feedbackPendingByOutfitId,
  onFeedback,
  onOpenLink,
  onSave,
  onUpgrade,
  onDragStateChange,
  savingItemId,
}) {
  const { wardrobeOutfits } = getRenderableOutfitItems(data);
  const missingPieces =
    data?.sufficiency === 'none' || data?.sufficiency === 'partial' ? getMissingPieces(data) : [];
  // من المتاجر: القطع اللي ليها صورة أو لينك بس (الباقي ظاهر في "ناقصك")
  const shopItems = (Array.isArray(data?.suggestedToAcquire) ? data.suggestedToAcquire : [])
    .filter((item) => item && (isValidImageUrl(item.imageUrl) || item.sourceUrl))
    .slice(0, 6);
  const upgradeText = data?.productSearchUpgradeCta;
  const canSave = data?.canSaveToWardrobe && data?.saveMessageId;

  if (!wardrobeOutfits.length && !missingPieces.length && !shopItems.length && !upgradeText && !canSave && !data?.matchHint) {
    return null;
  }

  return (
    <View style={styles.structuredWrap}>
      {/* الإطلالات من خزانة اليوزر: كارت لكل إطلالة */}
      {wardrobeOutfits.map((outfit, outfitIndex) => (
        <View key={`outfit-${outfit.id}-${outfitIndex}`} style={styles.outfitCard}>
          <View style={styles.outfitHeaderRow}>
            <Text style={styles.outfitTitle} numberOfLines={1}>
              {outfit.name || outfit.title || `إطلالة ${outfitIndex + 1}`}
            </Text>
            {outfit.outfitId ? (
              <FeedbackButtons
                selected={feedbackByOutfitId[String(outfit.outfitId)]}
                pending={feedbackPendingByOutfitId[String(outfit.outfitId)]}
                onFeedback={(value) => onFeedback(outfit.outfitId, value)}
              />
            ) : null}
          </View>
          {/* لوحة الإطلالة: القطع في أماكنها واليوزر يقدر يحركها */}
          <OutfitBoard pieces={outfit.fromYourWardrobe} onDragStateChange={onDragStateChange} />
          {!!outfit.rationale && (
            <Text style={[styles.rationaleText, textDirectionStyle(outfit.rationale)]}>
              <Text style={styles.rationaleLabel}>ليه؟ </Text>
              {outfit.rationale}
            </Text>
          )}
        </View>
      ))}

      {/* القطع الناقصة عشان الإطلالة تكمل */}
      {missingPieces.length > 0 && (
        <View style={styles.missingWrap}>
          <Text style={styles.sectionLabel}>ناقصك عشان تكمّل الإطلالة</Text>
          <View style={styles.missingChips}>
            {missingPieces.map((text, index) => (
              <View key={`missing-${index}`} style={styles.missingChip}>
                <Ionicons name="add-circle-outline" size={14} color={ACCENT} />
                <Text style={[styles.missingChipText, textDirectionStyle(text)]}>{text}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* قطع من المتاجر */}
      {shopItems.length > 0 && (
        <View>
          <Text style={styles.sectionLabel}>تكمّلها من المتاجر</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.shopRow}
            keyboardShouldPersistTaps="handled"
          >
            {shopItems.map((item, index) => (
              <ShopItemCard key={`shop-${item.sourceUrl || item.title}-${index}`} item={item} onOpenLink={onOpenLink} />
            ))}
          </ScrollView>
        </View>
      )}

      {/* الباقة ما فيهاش بحث المتاجر: السيرفر بيبعت الرسالة دي */}
      {!!upgradeText && (
        <TouchableOpacity style={styles.upgradeBanner} activeOpacity={0.85} onPress={onUpgrade}>
          <Ionicons name="sparkles-outline" size={16} color={ACCENT} />
          <Text style={styles.upgradeText}>{upgradeText}</Text>
          <Text style={styles.upgradeLink}>الباقات</Text>
        </TouchableOpacity>
      )}

      {/* لو اليوزر بعت صورة قطعة */}
      {!!data?.matchHint && <Text style={styles.hintText}>{data.matchHint}</Text>}
      {canSave && (
        <View>
          {!!data.saveToWardrobeCta && <Text style={styles.hintText}>{data.saveToWardrobeCta}</Text>}
          <TouchableOpacity
            style={styles.saveToWardrobeBtn}
            activeOpacity={0.85}
            onPress={() => onSave(data.saveMessageId)}
            disabled={savingItemId === data.saveMessageId}
          >
            {savingItemId === data.saveMessageId ? (
              <ActivityIndicator size="small" color={ACCENT} />
            ) : (
              <>
                <Ionicons name="bookmark-outline" size={15} color={ACCENT} />
                <Text style={styles.saveToWardrobeBtnText}>حفظ في الخزانة</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

function ChatMessage({
  item,
  messages,
  navigation,
  isSending,
  inputLocked,
  onRetry,
  onSend,
  renderStructuredResponse,
}) {
  const failed = item.status === 'failed' || item.status === 'cancelled';
  const isAssistant = item.sender == null ? item.isAI : item.sender !== 'user';
  const responseData = { ...(item.structured || {}), ...(item.data || {}) };
  const displayText = (
    (isAssistant && responseData.assistantMessage) ||
    item.text ||
    item.message ||
    ''
  ).trim();
  const structuredContent =
    isAssistant && (item.data || item.structured)
      ? renderStructuredResponse(responseData, item.id)
      : null;
  const showBookingAction = isAssistant && responseData.suggestBookStylist === true;
  const assistantBubbleText =
    displayText || (!structuredContent ? 'تم استلام طلبك ولكن تعذر عرض التفاصيل.' : '');
  const showBubble = isAssistant
    ? Boolean(assistantBubbleText)
    : Boolean(item.imagePreview || displayText);

  return (
    <View style={[styles.messageRow, isAssistant ? styles.messageRowAI : styles.messageRowUser]}>
      {isAssistant && (
        <View style={styles.avatarCircle}>
          <Ionicons name="chatbubble-ellipses-outline" size={13} color={ACCENT} />
        </View>
      )}
      <View style={{ flexShrink: 1 }}>
        {showBubble && (
          <View
            style={[
              styles.bubble,
              isAssistant ? styles.aiBubble : styles.userBubble,
              item.status === 'sending' && styles.bubbleSending,
              failed && styles.bubbleFailed,
            ]}
          >
            {item.imagePreview && (
              <Image source={{ uri: item.imagePreview }} style={styles.messageImagePreview} />
            )}
            {!!(isAssistant ? assistantBubbleText : displayText) && (
              <Text
                style={[
                  styles.bubbleText,
                  isAssistant ? styles.aiText : styles.userText,
                  textDirectionStyle(isAssistant ? assistantBubbleText : displayText),
                ]}
              >
                {isAssistant ? assistantBubbleText : displayText}
              </Text>
            )}
          </View>
        )}

        {structuredContent && <SafeBoundary>{structuredContent}</SafeBoundary>}

        {showBookingAction && (
          <TouchableOpacity
            style={styles.bookingLink}
            activeOpacity={0.7}
            accessibilityRole="link"
            onPress={() =>
              navigation.navigate('MainTabs', {
                screen: 'Home',
                params: { screen: 'ExploreMain' },
              })
            }
          >
            <Ionicons name="calendar-outline" size={15} color={MUTED} />
            <Text style={styles.bookingLinkText}>
              محتاج رأي متخصص؟ <Text style={styles.bookingLinkAccent}>احجز جلسة مع منسق</Text>
            </Text>
          </TouchableOpacity>
        )}

        {failed && (
          <View style={styles.failedRow}>
            <Text style={styles.failedText}>{item.errorText || 'تعذر الإرسال.'}</Text>
            <TouchableOpacity onPress={() => onRetry(item)} disabled={isSending || inputLocked}>
              <Text style={styles.retryText}>إعادة المحاولة</Text>
            </TouchableOpacity>
          </View>
        )}

        {item.isWelcome && messages.length === 1 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.promptChipsRow}
            keyboardShouldPersistTaps="handled"
          >
            {PROMPT_CHIPS.map((chip, chipIndex) => (
              <TouchableOpacity
                key={`${chip}-${chipIndex}`}
                style={styles.promptChip}
                activeOpacity={0.8}
                onPress={() => onSend(chip)}
                disabled={inputLocked || isSending}
              >
                <Text style={styles.promptChipText}>{chip}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}
      </View>
    </View>
  );
}

function SendingIndicator({ showSlowHint, onCancel }) {
  return (
    <View style={[styles.messageRow, styles.messageRowAI]}>
      <View style={styles.avatarCircle}>
        <Ionicons name="chatbubble-ellipses-outline" size={13} color={ACCENT} />
      </View>
      <View style={[styles.bubble, styles.aiBubble, styles.loadingBubble]}>
        <ActivityIndicator size="small" color={ACCENT} />
        <Text style={styles.loadingText}>
          {showSlowHint
            ? 'الطلب أخد وقت أطول من المعتاد، لحظات ونكمل...'
            : 'جاري تجهيز أفضل إطلالة...'}
        </Text>
        <TouchableOpacity onPress={onCancel} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={styles.cancelText}>إلغاء</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function FollowUpChips({ suggestions, onSend }) {
  return (
    <View style={styles.followUpsWrap}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.followUpsRow}
        keyboardShouldPersistTaps="handled"
      >
        {suggestions.map((text, index) => (
          <TouchableOpacity
            key={`${text}-${index}`}
            style={styles.followUpChip}
            activeOpacity={0.8}
            onPress={() => onSend(text)}
          >
            <Text style={styles.followUpText}>{text}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

function ChatComposer({
  pendingImage,
  onClearImage,
  quotaReached,
  quotaBerryRemaining,
  quotaCounts,
  onAttachImage,
  isUploadingImage,
  inputLocked,
  isSending,
  input,
  onChangeInput,
  onSend,
}) {
  const sendDisabled = (!input.trim() && !pendingImage) || inputLocked || isSending;

  return (
    <>
      {pendingImage && (
        <View style={styles.pendingImageBar}>
          <Image source={{ uri: pendingImage.previewUri }} style={styles.pendingImageThumb} />
          <Text style={styles.pendingImageText}>جاهزة للإرسال</Text>
          <TouchableOpacity
            onPress={onClearImage}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="close-circle" size={20} color={DANGER} />
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.inputBarWrapper}>
        <View style={[styles.inputBar, quotaReached && styles.inputBarLocked]}>
          {quotaBerryRemaining != null && (
            <View
              style={styles.berryQuota}
              accessibilityRole="text"
              accessibilityLabel={
                quotaCounts
                  ? `${quotaCounts.remaining} من ${quotaCounts.limit} رسائل متبقية`
                  : undefined
              }
            >
              {Array.from({ length: 5 }, (_, index) => (
                <View
                  key={`quota-${index}`}
                  style={[
                    styles.berry,
                    index < quotaBerryRemaining ? styles.berryAvailable : styles.berryUsed,
                  ]}
                />
              ))}
              {quotaCounts && (
                <Text style={styles.berryQuotaText}>
                  {quotaCounts.remaining} / {quotaCounts.limit}
                </Text>
              )}
            </View>
          )}

          <TouchableOpacity
            style={styles.inputIconBtn}
            activeOpacity={0.8}
            onPress={onAttachImage}
            disabled={isUploadingImage || inputLocked || isSending}
          >
            {isUploadingImage ? (
              <ActivityIndicator size="small" color={ACCENT} />
            ) : (
              <Ionicons name="camera-outline" size={20} color={ACCENT} />
            )}
          </TouchableOpacity>

          <TextInput
            style={styles.input}
            placeholder={
              quotaReached ? 'انتهت رسائل باقتك' : 'اسألي عن إطلالتك...'
            }
            placeholderTextColor={AppColors.placeholder}
            value={input}
            onChangeText={onChangeInput}
            textAlign="right"
            returnKeyType="send"
            onSubmitEditing={() => onSend()}
            editable={!isSending && !inputLocked}
          />

          <TouchableOpacity
            style={[styles.sendBtn, sendDisabled && styles.sendBtnDisabled]}
            onPress={() => onSend()}
            disabled={sendDisabled}
            activeOpacity={0.85}
          >
            <Ionicons name="send" size={15} color="#fff" style={{ transform: [{ rotate: '180deg' }] }} />
          </TouchableOpacity>
        </View>
      </View>
    </>
  );
}

function AIChatScreen({ navigation, route }) {
  const [messages, setMessages] = useState([buildWelcomeMessage()]);
  const [input, setInput] = useState('');
  const [conversationId, setConversationId] = useState(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [conversationError, setConversationError] = useState(false);
  const [quotaReached, setQuotaReached] = useState(false);
  const [messageQuota, setMessageQuota] = useState(null);
  const [optimisticQuotaUsage, setOptimisticQuotaUsage] = useState(0);
  const [isSending, setIsSending] = useState(false);
  const [showSlowHint, setShowSlowHint] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [pendingImage, setPendingImage] = useState(null); // { previewUri, uploadRef }
  const [savingItemId, setSavingItemId] = useState(null);
  // بيتقفل وقت سحب قطعة في لوحة الإطلالة، عشان الشاشة ما تتحركش مع الصباع
  const [listScrollEnabled, setListScrollEnabled] = useState(true);
  const [feedbackByOutfitId, setFeedbackByOutfitId] = useState({});
  const [feedbackPendingByOutfitId, setFeedbackPendingByOutfitId] = useState({});

  const listRef = useRef(null);
  const abortRef = useRef(null);
  const requestIdRef = useRef(null);
  const sendInFlightRef = useRef(false);
  const mountedRef = useRef(true);
  const quotaFetchRef = useRef({ inFlight: false, last: 0 });

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  /* ───────────── الحصة: طلب واحد في كل مرة + throttle ───────────── */
  const refreshQuota = useCallback(async (force = false) => {
    const state = quotaFetchRef.current;
    if (state.inFlight) return;
    if (!force && Date.now() - state.last < QUOTA_REFRESH_THROTTLE_MS) return;

    state.inFlight = true;
    try {
      const quota = await fetchAiQuotaStatus();
      if (mountedRef.current) {
        setQuotaReached(quota.exhausted);
        setMessageQuota(quota);
      }
    } catch (error) {
      console.log('Failed to check AI chat quota:', error?.message);
    } finally {
      state.inFlight = false;
      state.last = Date.now();
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      refreshQuota();
    }, [refreshQuota])
  );

  /* ───────────── تهيئة المحادثة ───────────── */
  const initializeConversation = useCallback(async () => {
    setIsInitializing(true);
    setConversationError(false);
    try {
      const conversations = await getAiConversations();
      const requestedId = route?.params?.conversationId;
      let conversation =
        conversations.find((item) => String(item.id || item._id) === String(requestedId)) ||
        conversations[0];

      if (!conversation) {
        conversation = await createAiConversation('محادثة تنسيق الأزياء');
      }

      const activeId = String(conversation.id || conversation._id);
      setConversationId(activeId);

      const history = await getAiConversationMessages(activeId);
      const loaded = Array.from(
        new Map(history.map(mapServerMessage).map((message) => [message.id, message])).values()
      ).sort((a, b) => a._ts - b._ts);
      setMessages(loaded.length ? loaded : [buildWelcomeMessage()]);
    } catch (error) {
      console.log('Failed to initialize AI conversation:', error?.response?.data || error?.message);
      setConversationError(true);
    } finally {
      setIsInitializing(false);
    }
  }, [route?.params?.conversationId]);

  useEffect(() => {
    initializeConversation();
  }, [initializeConversation]);

  useEffect(() => {
    const incomingRef = route?.params?.incomingImageRef;
    if (incomingRef) {
      setPendingImage({
        previewUri: route.params.incomingImagePreview || null,
        uploadRef: incomingRef,
      });
      navigation.setParams({ incomingImageRef: undefined, incomingImagePreview: undefined });
    }
  }, [route?.params?.incomingImageRef]);

  /* تلميح "الطلب أخد وقت" بعد 10 ثواني */
  useEffect(() => {
    if (!isSending) {
      setShowSlowHint(false);
      return undefined;
    }
    const timer = setTimeout(() => setShowSlowHint(true), SLOW_HINT_AFTER_MS);
    return () => clearTimeout(timer);
  }, [isSending]);

  const inputLocked = isInitializing || quotaReached || !conversationId;

  /* ───────────── الصور ───────────── */
  const handleAttachImage = async () => {
    if (inputLocked || isSending) return;
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.85,
      });
      if (result.canceled || !result.assets?.[0]?.uri) return;

      const uri = result.assets[0].uri;
      setIsUploadingImage(true);
      const uploadRef = await uploadImageToCloudinary(uri, 'ai-chat');
      setPendingImage({ previewUri: uri, uploadRef });
    } catch (err) {
      console.log('Error attaching image:', err?.message);
      Alert.alert('خطأ', 'تعذر رفع الصورة، حاولي مرة أخرى.');
    } finally {
      setIsUploadingImage(false);
    }
  };

  /* ───────────── الإرسال (تحديث تفاؤلي + إلغاء + إعادة محاولة) ───────────── */
  const updateMessage = (id, patch) =>
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));

  const performSend = async ({ userMsgId, text, imageRef }) => {
    const controller = new AbortController();
    abortRef.current = controller;
    requestIdRef.current = null;

    setIsSending(true);
    updateMessage(userMsgId, { status: 'sending', errorText: null });

    try {
      const res = await sendStylistMessage({
        message: text,
        conversationId,
        signal: controller.signal,
        onRequestId: (id) => {
          requestIdRef.current = id;
        },
      });

      if (!mountedRef.current || controller.signal.aborted) return;

      if (res?.conversationId) setConversationId(String(res.conversationId));
      updateMessage(userMsgId, { status: 'sent' });

      const refused = Boolean(res?.refused);
      const aiMsg = {
        id: `${userMsgId}-assistant`,
        isAI: true,
        time: nowTime(),
        refused,
        text: getAssistantText(res, refused),
        data: refused ? null : res,
        structured: refused ? null : res,
        requestId: res?.requestId || null,
      };
      setMessages((prev) =>
        prev.some((message) => message.id === aiMsg.id) ? prev : [...prev, aiMsg]
      );
      setMessageQuota((prev) => {
        if (!prev || refused) return prev;
        const remaining = prev.remaining ?? Math.max(prev.limit - (prev.used ?? 0), 0);
        const nextRemaining = Math.max(remaining - 1, 0);
        return { ...prev, used: prev.limit - nextRemaining, remaining: nextRemaining };
      });
      setOptimisticQuotaUsage(0);
      refreshQuota(true);
    } catch (err) {
      if (!mountedRef.current) return;
      const error = normalizeError(err);

      if (error.kind === 'cancelled') {
        setOptimisticQuotaUsage(0);
        updateMessage(userMsgId, { status: 'cancelled', errorText: 'تم إلغاء الطلب.' });
        refreshQuota(true); // الإلغاء بيرجّع الحصة
        return;
      }

      if (error.kind === 'quota') {
        setOptimisticQuotaUsage(0);
        setQuotaReached(true);
        setMessages((prev) => prev.filter((m) => m.id !== userMsgId));
        setInput(text);
        refreshQuota(true);
        return;
      }

      setOptimisticQuotaUsage(0);
      console.log('AI stylist request failed:', error.kind, error.status, error.message);
      updateMessage(userMsgId, { status: 'failed', errorText: error.message });
      refreshQuota(true);
    } finally {
      if (mountedRef.current) setIsSending(false);
      sendInFlightRef.current = false;
      abortRef.current = null;
      requestIdRef.current = null;
    }
  };

  const handleSend = (overrideText) => {
    const trimmed = (typeof overrideText === 'string' ? overrideText : input).trim();
    if (!trimmed && !pendingImage) return;
    if (isSending || inputLocked || sendInFlightRef.current) return;
    sendInFlightRef.current = true;

    const userMsgId = `${Date.now()}-user`;
    const text = trimmed || 'قيّمي هذه القطعة من فضلك';
    const imageRef = pendingImage?.uploadRef || null;

    setOptimisticQuotaUsage((count) => count + 1);
    setMessages((prev) => [
      ...prev,
      {
        id: userMsgId,
        text,
        imagePreview: pendingImage?.previewUri || null,
        isAI: false,
        time: nowTime(),
        status: 'sending',
        _imageRef: imageRef,
      },
    ]);
    setInput('');
    setPendingImage(null);
    performSend({ userMsgId, text, imageRef });
  };

  const handleRetry = (message) => {
    if (isSending || inputLocked || sendInFlightRef.current) return;
    sendInFlightRef.current = true;
    setOptimisticQuotaUsage((count) => count + 1);
    performSend({ userMsgId: message.id, text: message.text, imageRef: message._imageRef || null });
  };

  const handleCancel = () => {
    setOptimisticQuotaUsage(0);
    const requestId = requestIdRef.current;
    abortRef.current?.abort();
    if (requestId) {
      cancelStylistRequest(requestId).catch((e) =>
        console.log('Cancel request failed:', e?.response?.data || e?.message)
      );
    }
  };

  /* ───────────── أخرى ───────────── */
  const handleSaveToWardrobe = async (messageId) => {
    if (!messageId) return;
    try {
      setSavingItemId(messageId);
      await saveWardrobeItemFromChat(messageId);
      Alert.alert('تم الحفظ', 'تم حفظ القطعة في خزانتك بنجاح.');
    } catch (err) {
      console.log('Error saving item from chat:', err?.response?.data || err?.message);
      Alert.alert('خطأ', 'تعذر حفظ القطعة في الخزانة، حاولي مرة أخرى.');
    } finally {
      setSavingItemId(null);
    }
  };

  const openExternalLink = (url) => {
    if (!url) return;
    Linking.openURL(url).catch(() => Alert.alert('خطأ', 'تعذر فتح الرابط.'));
  };

  const handleNewConversation = async () => {
    abortRef.current?.abort();
    setIsInitializing(true);
    setConversationError(false);
    try {
      const conversation = await createAiConversation('محادثة تنسيق جديدة');
      setConversationId(String(conversation.id || conversation._id));
      setMessages([buildWelcomeMessage()]);
      setPendingImage(null);
      setInput('');
    } catch (error) {
      console.log('Failed to create AI conversation:', error?.response?.data || error?.message);
      setConversationError(true);
    } finally {
      setIsInitializing(false);
    }
  };

  const handleDeleteConversation = () => {
    if (!conversationId || isInitializing || isSending) return;

    const deleteAndRestart = async () => {
      abortRef.current?.abort();
      setIsInitializing(true);
      setConversationError(false);
      let conversationDeleted = false;
      try {
        await deleteAiConversation(conversationId);
        conversationDeleted = true;
        setMessages([]);
        setFeedbackByOutfitId({});

        const conversation = await createAiConversation('محادثة تنسيق جديدة');
        setConversationId(String(conversation.id || conversation._id));
        setMessages([buildWelcomeMessage()]);
        setPendingImage(null);
        setInput('');
      } catch (error) {
        console.log('Failed to delete or restart AI conversation:', error?.response?.data || error?.message);
        if (conversationDeleted) {
          setConversationId(null);
          setMessages([buildWelcomeMessage()]);
          setConversationError(true);
        } else {
          Alert.alert('خطأ', 'تعذر حذف المحادثة الحالية. حاولي مرة أخرى.');
        }
      } finally {
        setIsInitializing(false);
      }
    };

    Alert.alert('حذف المحادثة', 'هل تريد حذف المحادثة الحالية؟', [
      { text: 'إلغاء', style: 'cancel' },
      { text: 'حذف', style: 'destructive', onPress: deleteAndRestart },
    ]);
  };

  const handleStylistFeedback = async (outfitId, feedback) => {
    const key = String(outfitId);
    if (feedbackPendingByOutfitId[key]) return;

    const previousFeedback = feedbackByOutfitId[key];
    setFeedbackByOutfitId((current) => ({ ...current, [key]: feedback }));
    setFeedbackPendingByOutfitId((current) => ({ ...current, [key]: true }));

    try {
      await submitStylistFeedback({ outfitId, feedback });
    } catch (error) {
      console.log('Failed to submit stylist feedback:', error?.response?.data || error?.message);
      setFeedbackByOutfitId((current) => {
        const next = { ...current };
        if (previousFeedback) next[key] = previousFeedback;
        else delete next[key];
        return next;
      });
      Alert.alert('خطأ', 'تعذر إرسال تقييمك. حاولي مرة أخرى.');
    } finally {
      setFeedbackPendingByOutfitId((current) => {
        const next = { ...current };
        delete next[key];
        return next;
      });
    }
  };

  const isWelcomeOnly = messages.length === 1 && messages[0].isWelcome;

  /* أسئلة المتابعة: من الباك إند لو موجودة، وإلا افتراضية لما الرد ما فيهوش قطع */
  const lastMessage = messages[messages.length - 1];
  const serverFollowUps = Array.isArray(lastMessage?.structured?.suggestedReplies)
    ? [...new Set(
        lastMessage.structured.suggestedReplies
          .filter((suggestion) => typeof suggestion === 'string')
          .map((suggestion) => suggestion.trim())
          .filter((suggestion) => suggestion.length > 0 && suggestion.length <= 48)
      )].slice(0, 3)
    : [];
  const followUps =
    serverFollowUps.length > 0
      ? serverFollowUps
      : lastMessage?.isAI &&
          !lastMessage.isWelcome &&
          !hasRenderableRecommendations(lastMessage.structured)
        ? DEFAULT_FOLLOW_UPS.slice(0, 3)
        : [];
  const showFollowUps =
    followUps.length > 0 && lastMessage?.isAI && !lastMessage.isWelcome && !isSending && !inputLocked;
  // الرقم المكتوب هو العدد الحقيقي (مثلاً 7 / 10)، والـ 5 نقط بتمثل النسبة
  const quotaCounts =
    messageQuota?.limit > 0
      ? {
          limit: messageQuota.limit,
          remaining: Math.max(
            0,
            (messageQuota.remaining ??
              Math.max(messageQuota.limit - (messageQuota.used ?? 0), 0)) -
              optimisticQuotaUsage
          ),
        }
      : null;
  const quotaBerryRemaining = quotaCounts
    ? Math.min(5, Math.ceil((quotaCounts.remaining / quotaCounts.limit) * 5))
    : null;

  // لو الشاشة مفتوحة جوه التابات، شريط التابات بياخد مساحة أزرار النظام؛
  // لو مفتوحة لوحدها لازم نسيب مساحة تحت عشان خانة الكتابة متتغطاش
  const tabBarHeight = useContext(BottomTabBarHeightContext);
  const safeAreaEdges = tabBarHeight ? ['top'] : ['top', 'bottom'];

  useEffect(() => {
    if (isWelcomeOnly) return undefined;
    const frame = requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));
    return () => cancelAnimationFrame(frame);
  }, [messages, isSending, isWelcomeOnly]);

  return (
    <SafeAreaView style={styles.container} edges={safeAreaEdges}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        <ChatHeader
          navigation={navigation}
          onNewConversation={handleNewConversation}
          onDeleteConversation={handleDeleteConversation}
          newConversationDisabled={isInitializing}
          deleteConversationDisabled={isInitializing || isSending || !conversationId}
        />

        {conversationError && (
          <View style={styles.conversationError}>
            <Text style={styles.conversationErrorText}>
              تعذر تحميل المحادثة. اضغطي على زر التحديث للمحاولة مجدداً.
            </Text>
          </View>
        )}

        <FlatList
          ref={listRef}
          scrollEnabled={listScrollEnabled}
          data={messages}
          keyExtractor={(item, index) => `${item._id || item.id || 'item'}-${index}`}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <ChatMessage
              item={item}
              messages={messages}
              navigation={navigation}
              isSending={isSending}
              inputLocked={inputLocked}
              onRetry={handleRetry}
              onSend={handleSend}
              renderStructuredResponse={(data, messageId) => (
                <StructuredResponse
                  data={data}
                  feedbackByOutfitId={feedbackByOutfitId}
                  feedbackPendingByOutfitId={feedbackPendingByOutfitId}
                  onFeedback={handleStylistFeedback}
                  onOpenLink={openExternalLink}
                  onSave={handleSaveToWardrobe}
                  onUpgrade={() => navigation.navigate('SubscriptionPlans')}
                  onDragStateChange={(isDragging) => setListScrollEnabled(!isDragging)}
                  savingItemId={savingItemId}
                />
              )}
            />
          )}
          onContentSizeChange={() => {
            if (!isWelcomeOnly) {
              requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));
            }
          }}
          ListFooterComponent={
            isSending ? <SendingIndicator showSlowHint={showSlowHint} onCancel={handleCancel} /> : null
          }
        />

        {showFollowUps && <FollowUpChips suggestions={followUps} onSend={handleSend} />}
        <ChatComposer
          pendingImage={pendingImage}
          onClearImage={() => setPendingImage(null)}
          quotaReached={quotaReached}
          quotaBerryRemaining={quotaBerryRemaining}
          quotaCounts={quotaCounts}
          onAttachImage={handleAttachImage}
          isUploadingImage={isUploadingImage}
          inputLocked={inputLocked}
          isSending={isSending}
          input={input}
          onChangeInput={setInput}
          onSend={handleSend}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ✅ الضيف مايفتحش الشاشة دي ولا يبعت أي طلب للسيرفر (كان بيرجع 401)
// الحماية بتتطبق على الشاشة نفسها، فمهما اتفتحت من أي مكان الضيف هيشوف طلب تسجيل الدخول
export default withGuestGuard(AIChatScreen, {
  title: 'المساعد الذكي',
  message: 'سجّل دخولك للدردشة مع منسق الأزياء الذكي.',
  icon: 'sparkles-outline',
});

const styles = StyleSheet.create({
  // ── رد الـ AI (التصميم الجديد) ──
  structuredWrap: { marginTop: 10, gap: 12 },
  outfitCard: {
    backgroundColor: AppColors.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: AppColors.border,
    padding: 12,
    gap: 10,
  },
  piecesRow: { flexDirection: 'row', gap: 8 },
  pieceTile: { width: 84, gap: 5 },
  pieceImage: { width: 84, height: 96, borderRadius: 14, backgroundColor: AppColors.surfaceSoft },
  pieceImagePlaceholder: { alignItems: 'center', justifyContent: 'center' },
  pieceName: { fontSize: 11, lineHeight: 15, color: INK, textAlign: 'center' },
  rationaleText: { fontSize: 12.5, lineHeight: 19, color: MUTED },
  rationaleLabel: { fontWeight: '700', color: INK },
  sectionLabel: { fontSize: 12.5, fontWeight: '700', color: INK, textAlign: 'right', marginBottom: 8 },
  missingWrap: {},
  missingChips: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6 },
  missingChip: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#D9B9C0',
    backgroundColor: AppColors.white,
    maxWidth: '100%',
  },
  missingChipText: { fontSize: 12, color: INK, flexShrink: 1 },
  shopRow: { flexDirection: 'row', gap: 8 },
  shopCard: {
    width: 140,
    backgroundColor: AppColors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: AppColors.border,
    overflow: 'hidden',
  },
  shopImage: { width: '100%', height: 110, backgroundColor: AppColors.surfaceSoft },
  shopBody: { padding: 8, gap: 3 },
  shopTitle: { fontSize: 12, lineHeight: 16, color: INK, textAlign: 'right' },
  shopMeta: { fontSize: 11, color: MUTED, textAlign: 'right' },
  shopLinkRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 4, marginTop: 2 },
  shopLink: { fontSize: 11, fontWeight: '700', color: ACCENT },
  upgradeBanner: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 14,
    backgroundColor: ACCENT_SOFT,
  },
  upgradeText: { flex: 1, fontSize: 12, lineHeight: 18, color: INK, textAlign: 'right' },
  upgradeLink: { fontSize: 12, fontWeight: '700', color: ACCENT },
  hintText: { fontSize: 12.5, lineHeight: 19, color: MUTED, textAlign: 'right', marginBottom: 6 },
  bookingLink: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6, marginTop: 10, paddingVertical: 4 },
  bookingLinkText: { fontSize: 12.5, color: MUTED, textAlign: 'right' },
  bookingLinkAccent: { color: ACCENT, fontWeight: '700' },
  container: { flex: 1, backgroundColor: BG },

  header: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 6,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  glassBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerCenter: { alignItems: 'center' },
  headerTitle: { fontSize: 13.5, fontWeight: '700', color: INK },

  conversationError: {
    marginHorizontal: 16,
    marginVertical: 8,
    padding: 12,
    borderRadius: 14,
    backgroundColor: AppColors.white,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  conversationErrorText: { color: INK, fontSize: 12, lineHeight: 18, textAlign: 'right' },

  listContent: { padding: 16, paddingTop: 4, gap: 14 },

  promptChipsRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 7, paddingVertical: 2 },
  promptChip: {
    backgroundColor: AppColors.white,
    borderWidth: 1,
    borderColor: AppColors.primaryBorderDeep,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 14,
  },
  promptChipText: { fontSize: 11.5, color: ACCENT, fontWeight: '600' },

  messageRow: { flexDirection: 'row-reverse', alignItems: 'flex-end', gap: 8 },
  // أيقونة المساعد على الطرف الخارجي وفوق، مش لازقة في آخر الصور
  messageRowAI: { alignSelf: 'flex-start', maxWidth: '92%', flexDirection: 'row', alignItems: 'flex-start' },
  messageRowUser: { alignSelf: 'flex-end', maxWidth: '85%', flexDirection: 'row' },
  avatarCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: ACCENT_SOFT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubble: { flexShrink: 1, padding: 14, borderRadius: 20 },
  aiBubble: {
    backgroundColor: AppColors.white,
    borderTopLeftRadius: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 1,
  },
  userBubble: { backgroundColor: ACCENT, borderBottomRightRadius: 6 },
  bubbleSending: { opacity: 0.7 },
  bubbleFailed: { backgroundColor: '#9B5560' },
  bubbleText: { fontSize: 14, lineHeight: 21 },
  missingSlotsNote: {
    marginTop: 6,
    color: MUTED,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'right',
  },
  aiText: { color: INK, textAlign: 'right' },
  userText: { color: '#fff', textAlign: 'right' },
  messageImagePreview: { width: 150, height: 150, borderRadius: 14, marginBottom: 8 },

  failedRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
    paddingHorizontal: 4,
  },
  failedText: { flexShrink: 1, fontSize: 11.5, color: DANGER, textAlign: 'right' },
  retryText: { fontSize: 11.5, fontWeight: '700', color: ACCENT },

  loadingBubble: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  loadingText: { flexShrink: 1, fontSize: 12.5, color: MUTED, textAlign: 'right' },
  cancelText: { fontSize: 12, fontWeight: '700', color: DANGER },

  pillTabsRow: {
    flexDirection: 'row-reverse',
    backgroundColor: AppColors.borderMauve,
    borderRadius: 14,
    padding: 3,
    marginBottom: 10,
    alignSelf: 'flex-end',
  },
  pillTab: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 12 },
  pillTabActive: { backgroundColor: ACCENT },
  pillTabText: { fontSize: 11.5, fontWeight: '700', color: MUTED },
  pillTabTextActive: { color: '#fff' },

  // row-reverse جوه ScrollView أفقي كان بيبدأ من آخر قطعة ويقص أول واحدة
  imageGrid: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
  outfitGroups: { gap: 12 },
  outfitGroup: { gap: 6 },
  outfitTitle: {
    flexShrink: 1,
    color: INK,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'right',
  },
  outfitHeaderRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 2,
  },
  feedbackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  feedbackButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: AppColors.primarySoft,
  },
  feedbackButtonSelected: { backgroundColor: ACCENT },
  gridCell: {
    width: 88,
    height: 88,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: AppColors.surfaceSoft,
    position: 'relative',
  },
  gridImage: { width: '100%', height: '100%' },
  gridImagePlaceholder: { alignItems: 'center', justifyContent: 'center' },
  gridPriceBadge: {
    position: 'absolute',
    bottom: 5,
    left: 5,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  gridPriceText: { color: '#fff', fontSize: 9.5, fontWeight: '700' },

  saveToWardrobeBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: ACCENT_SOFT,
    borderRadius: 14,
    paddingVertical: 10,
    marginTop: 10,
  },
  saveToWardrobeBtnText: { fontSize: 12.5, fontWeight: '700', color: ACCENT },
  bookingAction: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: ACCENT,
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 14,
    marginTop: 10,
  },
  bookingActionText: { color: AppColors.white, fontSize: 12.5, fontWeight: '700' },
  followUpsWrap: {
    flexGrow: 0,
    flexShrink: 0,
    height: 42,
    paddingHorizontal: 16,
    marginBottom: 4,
  },
  followUpsRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  followUpChip: {
    backgroundColor: AppColors.white,
    borderWidth: 1,
    borderColor: AppColors.primaryBorderDeep,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
  },
  followUpText: { fontSize: 12, color: ACCENT, fontWeight: '700' },

  pendingImageBar: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 8,
  },
  pendingImageThumb: { width: 40, height: 40, borderRadius: 10 },
  pendingImageText: { flex: 1, fontSize: 12, color: MUTED, textAlign: 'right' },

  inputBarWrapper: { paddingHorizontal: 16, paddingBottom: 8, paddingTop: 4 },
  inputBar: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    backgroundColor: AppColors.white,
    borderRadius: 28,
    paddingHorizontal: 8,
    paddingVertical: 8,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  berryQuota: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 0,
    paddingHorizontal: 4,
  },
  berry: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    marginHorizontal: 2,
  },
  berryAvailable: { backgroundColor: ACCENT },
  berryUsed: { backgroundColor: AppColors.primaryBorderDeep },
  berryQuotaText: { color: ACCENT, fontSize: 11, fontWeight: '600', marginLeft: 2 },
  inputBarLocked: { opacity: 0.6 },
  input: { flex: 1, fontSize: 14, color: INK, paddingHorizontal: 4 },
  inputIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: ACCENT_SOFT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: ACCENT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: { opacity: 0.5 },
});
