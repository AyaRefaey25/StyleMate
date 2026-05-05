import React, { useState } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  FlatList,
  Text,
  ImageBackground,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, commonStyles, spacing } from '../styles/theme';
import Header from '../components/Header';
import SearchBar from '../components/SearchBar';
import QuickActionCard from '../components/QuickActionCard';
import HorizontalHelperCard from '../components/HorizontalHelperCard';
import ReviewCard from '../components/ReviewCard';
import CTABanner from '../components/CTABanner';
import helpersData from '../data/helpersData.json';

export default function HomeScreen({ navigation }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [favorites, setFavorites] = useState(new Set());

  const handleChatWithAI = () => {
    navigation.navigate('ChatScreen');
  };

  const handleMenuPress = () => navigation.toggleDrawer?.();
  const handleNotificationPress = () => console.log('Notifications');
  const handleLocationPress = () => console.log('Location');

  const handleSearchChange = (text) => setSearchQuery(text);

  const handleFavoritePress = (helperId, isFav) => {
    const newFav = new Set(favorites);
    if (isFav) newFav.add(helperId);
    else newFav.delete(helperId);
    setFavorites(newFav);
  };

  const handleHelperPress = (helper) => {
    navigation.navigate('HelperProfileScreen', { helper });
  };

  const featuredHelpers = [...helpersData.helpers]
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 5);

  const mockReviews = [
  {
    id: '1',
    name: 'Menna Said',
    avatar: 'https://plus.unsplash.com/premium_photo-1679064458881-76904cf6d1aa?w=600&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8MXx8RmFzaGlvbiUyMGlzbGFtaWN8ZW58MHx8MHx8fDA%3D',
    rating: 5,
    text: 'She has an amazing taste and made me feel so confident! ',
  },
  {
    id: '2',
    name: 'Yasmine Galal',
    avatar: 'https://images.unsplash.com/photo-1539109136881-3be0616acf4b?w=600&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8MTV8fEZhc2hpb258ZW58MHx8MHx8fDA%3D',
    rating: 5,
    text: 'Very professional and helpful. I highly recommend her!',
  },
  {
    id: '3',
    name: 'Dina Mostafa',
    avatar: 'https://images.unsplash.com/photo-1594048225077-fe0c6e35d822?w=600&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8NHx8RmFzaGlvbiUyMGlzbGFtaWN8ZW58MHx8MHx8fDA%3D',
    rating: 5,
    text: 'Loved the outfit recommendations, perfect choice! 💖',
  },
  {
    id: '4',
    name: 'Noor Ahmed',
    avatar: 'https://images.unsplash.com/photo-1579187707643-35646d22b596?w=600&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8MTJ8fE1pbmltYWx8ZW58MHx8MHx8fDA%3D',
    rating: 5,
    text: 'Excellent service and very attentive to my style!',
  },
];

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView showsVerticalScrollIndicator={false}>

        {/* HEADER */}
        <Header
          userName="Aya"
          location="Cairo, Egypt"
          onMenuPress={handleMenuPress}
          onNotificationPress={handleNotificationPress}
          onLocationPress={handleLocationPress}
        />

        {/* SEARCH */}
        <SearchBar
          placeholder="What are you looking for?"
          value={searchQuery}
          onChangeText={handleSearchChange}
          onAIStylistPress={handleChatWithAI}
        />

        {/* HERO BANNER */}
        <ImageBackground
          source={{
            uri: 'https://plus.unsplash.com/premium_photo-1664202526559-e21e9c0fb46a?w=600&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8MXx8RmFzaGlvbnxlbnwwfHwwfHx8MA%3D%3D',
          }}
          style={styles.hero}
          imageStyle={{ borderRadius: 20 }}
        >
          <View style={styles.overlay} />

          <View style={styles.heroContent}>
            <Text style={styles.title}>AI Stylist</Text>

            <Text style={styles.subtitle}>
              Find your perfect outfit with AI assistance
            </Text>

            <TouchableOpacity
              style={styles.button}
              onPress={handleChatWithAI}
            >
              <Text style={styles.buttonText}>
                Ask AI Stylist
              </Text>
            </TouchableOpacity>
          </View>
        </ImageBackground>

        {/* POPULAR STYLISTS */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Popular Stylists</Text>

          <FlatList
            horizontal
            data={featuredHelpers}
            keyExtractor={(item) => item.id}
            showsHorizontalScrollIndicator={false}
            renderItem={({ item }) => (
              <HorizontalHelperCard
                helper={item}
                onPress={() => handleHelperPress(item)}
                onFavoritePress={handleFavoritePress}
                isFavorite={favorites.has(item.id)}
              />
            )}
          />
        </View>

        {/* REVIEWS */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>What Customers Say</Text>

          <FlatList
            horizontal
            data={mockReviews}
            keyExtractor={(item) => item.id}
            showsHorizontalScrollIndicator={false}
            renderItem={({ item }) => (
              <ReviewCard review={item} />
            )}
          />
        </View>

        {/* CTA */}
        {/* <CTABanner onPostRequestPress={() =>
          navigation.navigate('ChatScreen')
        } /> */}
          <ImageBackground
          source={{
            uri: 'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?w=600&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8M3x8ZmFzaGlvbiUyMGNsb3RoZXN8ZW58MHx8MHx8fDA%3D',
          }}
          style={styles.hero}
          imageStyle={{ borderRadius: 20 }}
        >
          <View style={styles.overlay} />

          <View style={styles.heroContent}>
            <Text style={styles.title}></Text>

            <Text style={styles.subtitle}>
              Post a request & get offers from top stylists. It's free and it only takes a minute!
            </Text>

            <TouchableOpacity
              style={styles.buttoncta}
              onPress={handleChatWithAI}
            >
              <Text style={styles.buttonText}>
              Post a request
              </Text>
            </TouchableOpacity>
          </View>
        </ImageBackground>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8F6F2',
  },

  hero: {
    height: 180,
    margin: 16,
    justifyContent: 'center',
    overflow: 'hidden',
  },

  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.25)',
  },

  heroContent: {
    padding: 16,
  },

  title: {
    color: '#fff',
    fontSize: 26,
    fontWeight: '700',
  },

  subtitle: {
    color: '#fff',
    marginTop: 5,
    marginBottom: 12,
  },

  button: {
    backgroundColor: '#000',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 20,
    alignSelf: 'flex-start',
  },
   buttoncta: {
    backgroundColor: '#f09292',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 20,
    alignSelf: 'flex-start',
  },

  buttonText: {
    color: '#fff',
    fontWeight: '600',
  },

  section: {
    marginTop: 20,
    paddingHorizontal: 16,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 10,
  },
});