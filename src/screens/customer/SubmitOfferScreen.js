import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,

  Image,
    TextInput,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
export default function SubmitOfferScreen({
  route,
  navigation,
}) {
    const [price, setPrice] = useState("");
const [message, setMessage] = useState("");
  const { request } = route.params;
    return (    
    <SafeAreaView>

        <TextInput
  value={price}
  onChangeText={setPrice}
  placeholder="Offer Price"
/>

<TextInput
  value={message}
  onChangeText={setMessage}
  placeholder="Write your offer"
  multiline
/>
<TouchableOpacity>

      <Text>
        Submit Offer for: {request.title}
      </Text>   
        </TouchableOpacity>
    </SafeAreaView>
  );
}