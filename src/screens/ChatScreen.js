import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  FlatList,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { colors, commonStyles } from '../styles/theme';

const initialMessages = [
  { id: '1', text: 'مرحبا! كيف أساعدك اليوم؟', sender: 'helper' },
  { id: '2', text: 'أريد مساعدة في اختيار ستايل جديد لمناسبة مساء.', sender: 'user' },
  { id: '3', text: 'رائع. أرسل لي تفاصيل المناسبة وألوانك المفضلة.', sender: 'helper' },
];

export default function ChatScreen() {
  const [messages, setMessages] = useState(initialMessages);
  const [input, setInput] = useState('');

  const handleSend = () => {
    if (!input.trim()) return;
    setMessages((prev) => [
      ...prev,
      { id: String(prev.length + 1), text: input.trim(), sender: 'user' },
    ]);
    setInput('');
  };

  return (
    <SafeAreaView style={commonStyles.container}>
      <View style={styles.headerContainer}>
        <Text style={styles.title}>chat</Text>
        <Text style={styles.subtitle}>Simple Chat Design Without Real Connection</Text>
      </View>

      <FlatList
        data={messages}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.messagesList}
        renderItem={({ item }) => (
          <View
            style={[
              styles.messageBubble,
              item.sender === 'user' ? styles.messageRight : styles.messageLeft,
            ]}
          >
            <Text
              style={
                item.sender === 'user' ? styles.messageTextRight : styles.messageText
              }
            >
              {item.text}
            </Text>
          </View>
        )}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={100}
      >
        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            placeholder="اكتب رسالة..."
            value={input}
            onChangeText={setInput}
            placeholderTextColor={colors.textLight}
          />
          <TouchableOpacity style={styles.sendButton} onPress={handleSend}>
            <Text style={styles.sendButtonText}>إرسال</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  headerContainer: {
    padding: 20,
  },
  title: {
    fontSize: 26,
    fontWeight: 'bold',
    color: colors.text,
  },
  subtitle: {
    marginTop: 6,
    color: colors.textSecondary,
  },
  messagesList: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  messageBubble: {
    maxWidth: '80%',
    borderRadius: 18,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  messageLeft: {
    backgroundColor: colors.white,
    alignSelf: 'flex-start',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  messageRight: {
    backgroundColor: colors.primary,
    alignSelf: 'flex-end',
  },
  messageText: {
    color: colors.text,
  },
  messageTextRight: {
    color: colors.white,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 20,
  },
  input: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: 999,
    paddingVertical: 12,
    paddingHorizontal: 18,
    marginRight: 10,
    fontSize: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  sendButton: {
    backgroundColor: colors.primary,
    borderRadius: 999,
    paddingVertical: 12,
    paddingHorizontal: 18,
  },
  sendButtonText: {
    color: colors.white,
    fontWeight: '700',
  },
});
