import React, {useState} from "react";

import {
  View,
  Text,
  StyleSheet,

  FlatList,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Image,
} from 'react-native';
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";


import { colors, commonStyles } from '../../styles/theme';
const initialMessages = [
  { id: '1', text: 'مرحبا!هل يمكنك مساعدتي اليوم؟', sender: 'helper' },
  { id: '2', text: '  بالتأكيد ', sender: 'user' },
  { id: '3', text: ' أريد مساعدة في اختيار ستايل جديد لمناسبة مساء.', sender: 'helper' },
];

const COLORS = {
  background: "#FFFFFF",
  primary:  "#E7A2C0",
  primaryLight: "#FCE7F3",
  text: "#1A1A1A",
  textSecondary: "#9CA3AF",
  border: "#F3F4F6",
  borderFocus: "#F9A8D4",   // وردي خفيف لمااضغط
  inputBg: "#F9FAFB",
  white: "#FFFFFF",
};

export default function ConversationChatScreen({ navigation,
  route,}){
 const [messages, setMessages] = useState(initialMessages);
  const [input, setInput] = useState('');
  const { chat } = route.params;

  const handleSend = () => {
    if (!input.trim()) return;
    setMessages((prev) => [
      ...prev,
      { id: String(prev.length + 1), text: input.trim(), sender: 'user' },
    ]);
    setInput('');
  };

    function goBack() {
    navigation.goBack();
  }
    return(

        <SafeAreaView style={commonStyles.container}>
             <View style={styles.header}>
              
 {/* زرار الرجوع */}
        <TouchableOpacity  
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color={COLORS.text} />

      

        </TouchableOpacity>    
        
    <View style={styles.itemsheader}>
             <Image
      source={{ uri: chat.avatar }}
      style={styles.avatar}
   />

   <View style={styles.userInfo}>

      <Text  style={styles.name}>
         {chat.name}
      </Text>

      <Text  style={styles.time}>
         آخر ظهور {chat.time}
      </Text>

   </View>

<TouchableOpacity style={styles.videoButton}>
   <Ionicons
      name="videocam-outline"
      size={24}
      color={colors.text}
   />
</TouchableOpacity>
             </View>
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
 
     header: {
  backgroundColor: '#f8a9c4',
  paddingTop: 30,
  paddingBottom: 20,
  paddingHorizontal: 20,
  borderBottomLeftRadius: 30,
  borderBottomRightRadius: 30,
},

itemsheader:{
   flexDirection:'row',
   alignItems:'center',
    justifyContent: 'space-between',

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
    paddingTop:20,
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
    boxShadow: '0px 1px 4px rgba(0,0,0,0.08)',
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
    boxShadow: '0px 1px 4px rgba(0,0,0,0.08)',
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
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
},
userInfo: {
    marginLeft: 12,
      alignItems:"flex-start",

},
time:{
    color:colors.textSecondary,
    fontSize:13,
},
name:{
    fontWeight:'bold',
    fontSize:18,
},
videoButton:{
   marginLeft:20,
   padding:6,
}
});

