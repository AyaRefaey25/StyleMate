import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
 
  FlatList,
  TextInput,
  Platform,
} from 'react-native';
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from '@expo/vector-icons';
import ChatCard from '../../components/ChatCard';
import conversationChatData from '../../data/conversationChatData.json';
import BackButton from "../../components/shared/BackButton";
import { AppColors } from "../../styles/colors";

export default function ConversationsScreen({ navigation }) {
  const [searchText, setSearchText] = useState('');

  const chatList = conversationChatData?.conversationChat || [];

  const filteredConversationChat = chatList.filter((item) =>
    item?.name?.toLowerCase().includes(searchText.trim().toLowerCase())
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* الرأس البورجندي وشريط البحث المدمج */}
      <View style={styles.header}>
        <View style={styles.topRow}>
          <BackButton variant="onDark" onPress={() => navigation?.goBack()} />
          <Text style={styles.title}>المحادثات</Text>
          <View style={{ width: 38 }} />
        </View>

        {/* حقل البحث مع دعم RTL */}
        <View style={styles.searchContainer}>
          <Ionicons
            name="search-outline"
            size={18}
            color={AppColors.primary}
            style={styles.searchIcon}
          />
          <TextInput
            value={searchText}
            onChangeText={setSearchText}
            placeholder="ابحث عن محادثة أو منسق..."
            placeholderTextColor={AppColors.placeholder}
            style={styles.searchInput}
            textAlign="right"
          />
          {searchText.length > 0 && (
            <TouchableOpacity onPress={() => setSearchText('')} activeOpacity={0.7}>
              <Ionicons name="close-circle" size={18} color={AppColors.textSubtle} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* قائمة المحادثات */}
      <FlatList
        data={filteredConversationChat}
        keyExtractor={(item) => String(item.id || item._id)}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <ChatCard
            chat={item}
            onPress={() => navigation.navigate('ConversationChat', { chat: item })}
          />
        )}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="chatbubbles-outline" size={28} color={AppColors.primary} />
            </View>
            <Text style={styles.emptyTitle}>لا توجد محادثات</Text>
            <Text style={styles.emptySubtitle}>
              {searchText ? 'لم يتم العثور على نتائج تطابق بحثك' : 'ستظهر هنا كافة محادثاتك مع المنسقين'}
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: AppColors.background, // أوف وايت عاجي هادئ
  },
  header: {
    backgroundColor: AppColors.primary, // البورجندي الملكي
    paddingTop: Platform.OS === 'android' ? 36 : 16,
    paddingBottom: 20,
    paddingHorizontal: 18,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    elevation: 4,
    shadowColor: AppColors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
  },
  topRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: AppColors.white,
    textAlign: 'center',
  },
  searchContainer: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    backgroundColor: AppColors.white,
    borderRadius: 16,
    paddingHorizontal: 14,
    height: 48,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  searchIcon: {
    marginLeft: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: AppColors.text,
    height: '100%',
    outlineWidth: 0,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 40,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 50,
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: AppColors.surfaceSoft,
    borderWidth: 1,
    borderColor: AppColors.border,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: AppColors.text,
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 12.5,
    color: AppColors.textMuted,
    textAlign: 'center',
  },
});