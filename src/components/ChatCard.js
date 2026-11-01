
import React from 'react';
import { Image, View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { colors } from '../styles/theme';

export default function ChatCard ({ chat, onPress })  {
  return (
    <TouchableOpacity style={styles.container} onPress={onPress}>
      <Image
        source={{ uri: chat.avatar }}
        style={styles.avatar}
      />
      <View style={styles.content}>
        <Text style={styles.name}>{chat.name}</Text>
        <Text style={styles.lastMessage}>{chat.lastMessage}</Text>
      </View>

      <View >
        <Text style={{ fontSize: 12, color: colors.textSecondary }}>
          {chat.time}
        </Text>
        {chat.unread > 0 && (
          <View style={styles.unreadBadge}>
            <Text style={styles.unreadText}>{chat.unread}</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

  

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    backgroundColor: colors.light,
    marginBottom: 10,
    borderRadius: 10,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    // alignItems: 'center',
    marginRight: 10,
  },
  avatarText: {
    color: colors.white,
    fontSize: 20,
    fontWeight: 'bold',
  },
  content: {
    flex: 1,
  },
  name: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  lastMessage: {
    fontSize: 14,
    color: colors.textSecondary,
  },
});