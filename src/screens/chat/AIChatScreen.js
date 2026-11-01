import React, { useState, useEffect, useRef } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Image,
  ActivityIndicator,
  Linking,
  Alert,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { sendStylistMessage } from '../../api/ai';
import { uploadImageToCloudinary, saveWardrobeItemFromChat } from '../../api/wardrobe';

const ACCENT = '#E31C79';
const ACCENT_SOFT = '#FBE3EF';
const BG = '#F4EEF6';
const INK = '#1A1A1A';
const MUTED = '#8E8E93';

// محادثة واحدة مستمرة محفوظة محلياً (زي واتساب) - بتفضل موجودة
// حتى لو قفلتي التطبيق وفتحتيه تاني، لحد ما تدوسي "محادثة جديدة" بنفسك
const CHAT_STATE_KEY = '@murafiq_ai_chat_state';

const PROMPT_CHIPS = [
  'رشحيلي إطلالة لمقابلة شغل',
  'إيه المناسب لجو النهاردة؟',
  'نسقيلي طلة كاجوال',
  'قيّمي قطعة هبعتهالك',
];

const buildWelcomeMessage = () => ({
  id: Date.now().toString(),
  text: 'أهلاً! أنا منسقة الأزياء الذكية في مُرافق. احكيلي عن المناسبة اللي هتحضريها، أو ابعتيلي صورة قطعة، وهساعدك توصلي للإطلالة المناسبة.',
  isAI: true,
  time: 'الآن',
});

export default function AIChatScreen({ navigation, route }) {
  const [messages, setMessages] = useState([buildWelcomeMessage()]);
  const [input, setInput] = useState('');
  const [conversationId, setConversationId] = useState(null);
  const [isSending, setIsSending] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [pendingImage, setPendingImage] = useState(null); // { previewUri, uploadRef }
  const [savingItemId, setSavingItemId] = useState(null);
  const [activeTabByMsg, setActiveTabByMsg] = useState({}); // { [messageId]: 'wardrobe' | 'shopping' }

  // بنمنع الحفظ في AsyncStorage قبل ما نخلص تحميل المحادثة المحفوظة،
  // عشان منكتبش فوق البيانات القديمة بالرسالة الترحيبية الافتراضية
  const hasLoadedRef = useRef(false);

  const nowTime = () =>
    new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });

  // تحميل المحادثة المحفوظة عند فتح الشاشة لأول مرة
  useEffect(() => {
    const loadChatState = async () => {
      try {
        const raw = await AsyncStorage.getItem(CHAT_STATE_KEY);
        if (raw) {
          const saved = JSON.parse(raw);
          if (Array.isArray(saved.messages) && saved.messages.length > 0) {
            setMessages(saved.messages);
          }
          if (saved.conversationId) {
            setConversationId(saved.conversationId);
          }
        }
      } catch (e) {
        console.log('⚠️ Error loading saved chat state:', e?.message);
      } finally {
        hasLoadedRef.current = true;
      }
    };
    loadChatState();
  }, []);

  // حفظ المحادثة تلقائياً كل ما تتغير (بعد ما يخلص التحميل الأول)
  useEffect(() => {
    if (!hasLoadedRef.current) return;
    AsyncStorage.setItem(
      CHAT_STATE_KEY,
      JSON.stringify({ conversationId, messages })
    ).catch((e) => console.log('⚠️ Error saving chat state:', e?.message));
  }, [messages, conversationId]);

  // 👈 استقبال صورة المانيكان الجاهزة (ملتقطة ومرفوعة) من شاشة الاستوديو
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

  const handleAttachImage = async () => {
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
      console.log('❌ Error attaching image:', err?.message);
      Alert.alert('خطأ', 'تعذر رفع الصورة، حاولي مرة أخرى.');
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleRemovePendingImage = () => setPendingImage(null);

  const handleSend = async (overrideText) => {
    const trimmed = (overrideText ?? input).trim();
    if (!trimmed && !pendingImage) return;
    if (isSending) return;

    const userMsg = {
      id: Date.now().toString(),
      text: trimmed || 'قيّمي هذه القطعة من فضلك',
      imagePreview: pendingImage?.previewUri || null,
      isAI: false,
      time: nowTime(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    const imageRefToSend = pendingImage?.uploadRef || null;
    setPendingImage(null);
    setIsSending(true);

    try {
      const res = await sendStylistMessage({
        message: userMsg.text,
        conversationId,
        imageRef: imageRefToSend,
      });

      if (res.conversationId) setConversationId(res.conversationId);

      const aiMsg = {
        id: `${Date.now()}-ai`,
        isAI: true,
        time: nowTime(),
        refused: Boolean(res.refused),
        text: res.refused ? res.message : null,
        structured: res.refused ? null : res,
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
console.log('❌ FULL ERROR OBJECT:', err.message, err.code, err);
   const errMsg = {
        id: `${Date.now()}-err`,
        isAI: true,
        time: nowTime(),
        text:
          err?.response?.data?.message ||
          'حصل خطأ أثناء التواصل مع منسق الأزياء، حاولي مرة أخرى.',
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setIsSending(false);
    }
  };

  const handleSaveToWardrobe = async (messageId) => {
    if (!messageId) return;
    try {
      setSavingItemId(messageId);
      await saveWardrobeItemFromChat(messageId);
      Alert.alert('تم ✨', 'تم حفظ القطعة في خزانتك بنجاح.');
    } catch (err) {
      console.log('❌ Error saving item from chat:', err?.response?.data || err?.message);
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
    setConversationId(null);
    setMessages([
      {
        id: Date.now().toString(),
        text: 'بدأنا من جديد. احكيلي عن اللي محتاجة تنسيقيه.',
        isAI: true,
        time: nowTime(),
      },
    ]);
    try {
      await AsyncStorage.removeItem(CHAT_STATE_KEY);
    } catch (e) {
      console.log('⚠️ Error clearing chat state:', e?.message);
    }
  };

  // 👈 عرض محتوى رد الـ AI (شبكة صور + فلتر pills + CTAs) بنفس روح التصميم المرجعي
  const renderStructuredContent = (data, messageId) => {
    const wardrobeItems = (data.outfits || []).flatMap((o) => o.fromYourWardrobe || []);
    const shoppingItems = data.suggestedToAcquire || [];
    const hasBoth = wardrobeItems.length > 0 && shoppingItems.length > 0;
    const activeTab = activeTabByMsg[messageId] || (wardrobeItems.length > 0 ? 'wardrobe' : 'shopping');
    const gridData = activeTab === 'wardrobe' ? wardrobeItems : shoppingItems;

    const rationales = (data.outfits || []).map((o) => o.rationale).filter(Boolean);

    return (
      <View style={{ marginTop: 8 }}>
        {data.anchor?.imageUrl && (
          <View style={styles.anchorRow}>
            <Image source={{ uri: data.anchor.imageUrl }} style={styles.anchorImage} />
            {data.matchHint && <Text style={styles.matchHintText}>{data.matchHint}</Text>}
          </View>
        )}

        {rationales.map((r, idx) => (
          <Text key={idx} style={styles.rationaleText}>
            {r}
          </Text>
        ))}

        {data.gapDescriptions?.length > 0 && (
          <View style={{ marginBottom: 8 }}>
            {data.gapDescriptions.map((desc, idx) => (
              <Text key={idx} style={styles.gapText}>
                • {desc}
              </Text>
            ))}
          </View>
        )}

        {/* فلتر Pills زي الريفرنس - بس لو فيه النوعين مع بعض */}
        {hasBoth && (
          <View style={styles.pillTabsRow}>
            <TouchableOpacity
              style={[styles.pillTab, activeTab === 'wardrobe' && styles.pillTabActive]}
              onPress={() => setActiveTabByMsg((prev) => ({ ...prev, [messageId]: 'wardrobe' }))}
            >
              <Text style={[styles.pillTabText, activeTab === 'wardrobe' && styles.pillTabTextActive]}>
                من خزانتك
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.pillTab, activeTab === 'shopping' && styles.pillTabActive]}
              onPress={() => setActiveTabByMsg((prev) => ({ ...prev, [messageId]: 'shopping' }))}
            >
              <Text style={[styles.pillTabText, activeTab === 'shopping' && styles.pillTabTextActive]}>
                مقترحة للشراء
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* شبكة الصور (3 أعمدة) بدل السكرول الأفقي */}
        {gridData.length > 0 && (
          <View style={styles.imageGrid}>
            {gridData.map((item, idx) => {
              const isShopping = activeTab === 'shopping';
              const imgUri = item.imageUrl;
              const key = item.itemId || `${idx}-${item.title}`;

              return (
                <TouchableOpacity
                  key={key}
                  style={styles.gridCell}
                  activeOpacity={isShopping && item.sourceUrl ? 0.75 : 1}
                  onPress={() => isShopping && item.sourceUrl && openExternalLink(item.sourceUrl)}
                >
                  {imgUri ? (
                    <Image source={{ uri: imgUri }} style={styles.gridImage} resizeMode="cover" />
                  ) : (
                    <View style={[styles.gridImage, styles.gridImagePlaceholder]}>
                      <Ionicons name="shirt-outline" size={20} color="#D8C9D2" />
                    </View>
                  )}
                  {isShopping && item.estimatedPriceEgp != null && (
                    <View style={styles.gridPriceBadge}>
                      <Text style={styles.gridPriceText}>{item.estimatedPriceEgp} ج.م</Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {data.productSearchUpgradeCta && (
          <Text style={styles.upgradeCtaText}>{data.productSearchUpgradeCta}</Text>
        )}

        {data.canSaveToWardrobe && (
          <TouchableOpacity
            style={styles.saveToWardrobeBtn}
            activeOpacity={0.85}
            onPress={() => handleSaveToWardrobe(data.saveMessageId)}
            disabled={savingItemId === data.saveMessageId}
          >
            {savingItemId === data.saveMessageId ? (
              <ActivityIndicator size="small" color={ACCENT} />
            ) : (
              <>
                <Ionicons name="bookmark-outline" size={15} color={ACCENT} />
                <Text style={styles.saveToWardrobeBtnText}>
                  {data.saveToWardrobeCta || 'حفظ في خزانتي'}
                </Text>
              </>
            )}
          </TouchableOpacity>
        )}

        {data.stylistBookingCta && (
          <Text style={styles.bookingCtaText}>{data.stylistBookingCta}</Text>
        )}
      </View>
    );
  };

  const isHero = messages.length === 1;

  const renderHero = () => (
    <View style={styles.heroBlock}>
      <Text style={styles.heroTitle}>ازاي أقدر أساعدك النهاردة؟</Text>
      <Text style={styles.heroSubtitle}>اسأليني عن تنسيق، مناسبة، أو ابعتيلي صورة قطعة</Text>

      <View style={styles.chipsWrap}>
        {PROMPT_CHIPS.map((chip) => (
          <TouchableOpacity
            key={chip}
            style={styles.chip}
            activeOpacity={0.8}
            onPress={() => handleSend(chip)}
          >
            <Text style={styles.chipText}>{chip}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* HEADER - أزرار دائرية عائمة زي الريفرنس */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.glassBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-forward" size={18} color={INK} />
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>منسق الأزياء الذكي</Text>
        </View>

        <TouchableOpacity style={styles.glassBtn} onPress={handleNewConversation}>
          <Ionicons name="refresh-outline" size={18} color={INK} />
        </TouchableOpacity>
      </View>

      {/* قائمة الرسائل */}
      <FlatList
        data={messages}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={isHero ? renderHero : null}
        renderItem={({ item }) => (
          <View
            style={[
              styles.messageRow,
              item.isAI ? styles.messageRowAI : styles.messageRowUser,
            ]}
          >
            {item.isAI && (
              <View style={styles.avatarCircle}>
                <Ionicons name="sparkles" size={13} color={ACCENT} />
              </View>
            )}

            <View style={[styles.bubble, item.isAI ? styles.aiBubble : styles.userBubble]}>
              {item.imagePreview && (
                <Image source={{ uri: item.imagePreview }} style={styles.messageImagePreview} />
              )}

              {!!item.text && (
                <Text style={[styles.bubbleText, item.isAI ? styles.aiText : styles.userText]}>
                  {item.text}
                </Text>
              )}

              {item.isAI && item.structured && renderStructuredContent(item.structured, item.id)}
            </View>
          </View>
        )}
        ListFooterComponent={
          isSending ? (
            <View style={[styles.messageRow, styles.messageRowAI]}>
              <View style={styles.avatarCircle}>
                <Ionicons name="sparkles" size={13} color={ACCENT} />
              </View>
              <View style={[styles.bubble, styles.aiBubble, styles.loadingBubble]}>
                <ActivityIndicator size="small" color={ACCENT} />
                <Text style={styles.loadingText}>بتفكر في أفضل إطلالة...</Text>
              </View>
            </View>
          ) : null
        }
      />

      {/* معاينة الصورة المرفقة */}
      {pendingImage && (
        <View style={styles.pendingImageBar}>
          <Image source={{ uri: pendingImage.previewUri }} style={styles.pendingImageThumb} />
          <Text style={styles.pendingImageText}>جاهزة للإرسال</Text>
          <TouchableOpacity onPress={handleRemovePendingImage} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="close-circle" size={20} color="#B04A4A" />
          </TouchableOpacity>
        </View>
      )}

      {/* شريط الإدخال - شكل Pill عائم */}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.inputBarWrapper}>
          <View style={styles.inputBar}>
            <TouchableOpacity
              style={styles.inputIconBtn}
              activeOpacity={0.8}
              onPress={handleAttachImage}
              disabled={isUploadingImage}
            >
              {isUploadingImage ? (
                <ActivityIndicator size="small" color={ACCENT} />
              ) : (
                <Ionicons name="camera-outline" size={20} color={ACCENT} />
              )}
            </TouchableOpacity>

            <TextInput
              style={styles.input}
              placeholder="اسألي عن تنسيق طقم أو مناسبة..."
              placeholderTextColor="#B2A8AF"
              value={input}
              onChangeText={setInput}
              textAlign="right"
              editable={!isSending}
            />

            <TouchableOpacity
              style={[styles.sendBtn, !input.trim() && !pendingImage && styles.sendBtnDisabled]}
              onPress={() => handleSend()}
              disabled={(!input.trim() && !pendingImage) || isSending}
              activeOpacity={0.85}
            >
              <Ionicons name="send" size={15} color="#fff" style={{ transform: [{ rotate: '180deg' }] }} />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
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
  headerCenter: { alignItems: 'center' },
  headerTitle: { fontSize: 13.5, fontWeight: '700', color: INK },

  listContent: { padding: 16, paddingTop: 4, gap: 14 },

  // Hero (العنوان الكبير + الچيبس)
  heroBlock: { paddingTop: 20, paddingBottom: 24 },
  heroTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: INK,
    textAlign: 'right',
    lineHeight: 34,
    marginBottom: 6,
  },
  heroSubtitle: { fontSize: 13, color: MUTED, textAlign: 'right', marginBottom: 18 },
  chipsWrap: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 },
  chip: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 1,
  },
  chipText: { fontSize: 12.5, color: INK, fontWeight: '600' },

  // رسائل
  messageRow: { flexDirection: 'row-reverse', alignItems: 'flex-end', gap: 8 },
  messageRowAI: { alignSelf: 'flex-start', maxWidth: '90%' },
  messageRowUser: { alignSelf: 'flex-end', maxWidth: '85%', flexDirection: 'row' },
  avatarCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: ACCENT_SOFT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubble: {
    flexShrink: 1,
    padding: 14,
    borderRadius: 20,
  },
  aiBubble: {
    backgroundColor: '#FFFFFF',
    borderBottomRightRadius: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 1,
  },
  userBubble: {
    backgroundColor: ACCENT,
    borderBottomLeftRadius: 6,
  },
  bubbleText: { fontSize: 14, lineHeight: 21 },
  aiText: { color: INK, textAlign: 'right' },
  userText: { color: '#fff', textAlign: 'right' },
  messageImagePreview: { width: 150, height: 150, borderRadius: 14, marginBottom: 8 },
  loadingBubble: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  loadingText: { fontSize: 12.5, color: MUTED },

  // محتوى الرد المركّب
  anchorRow: { alignItems: 'flex-end', marginBottom: 10 },
  anchorImage: { width: 84, height: 96, borderRadius: 14, backgroundColor: '#F6F2EE' },
  matchHintText: { fontSize: 11, color: MUTED, textAlign: 'right', marginTop: 4, maxWidth: 200 },

  rationaleText: { fontSize: 13, color: INK, textAlign: 'right', lineHeight: 19, marginBottom: 6 },
  gapText: { fontSize: 12, color: '#6B6264', textAlign: 'right', lineHeight: 18 },

  pillTabsRow: {
    flexDirection: 'row-reverse',
    backgroundColor: '#F4EEF6',
    borderRadius: 14,
    padding: 3,
    marginBottom: 10,
    alignSelf: 'flex-end',
  },
  pillTab: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 12 },
  pillTabActive: { backgroundColor: ACCENT },
  pillTabText: { fontSize: 11.5, fontWeight: '700', color: MUTED },
  pillTabTextActive: { color: '#fff' },

  imageGrid: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 8,
  },
  gridCell: {
    width: '31%',
    aspectRatio: 1,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#FAF7F4',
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

  upgradeCtaText: { fontSize: 11.5, color: '#B8860B', textAlign: 'right', marginTop: 10, lineHeight: 17 },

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

  bookingCtaText: {
    fontSize: 11,
    color: MUTED,
    textAlign: 'right',
    marginTop: 10,
    lineHeight: 16,
    fontStyle: 'italic',
  },

  pendingImageBar: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 8,
  },
  pendingImageThumb: { width: 40, height: 40, borderRadius: 10 },
  pendingImageText: { flex: 1, fontSize: 12, color: MUTED, textAlign: 'right' },

  inputBarWrapper: { paddingHorizontal: 16, paddingBottom: 14, paddingTop: 4 },
  inputBar: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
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







