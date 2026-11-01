import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

const ACCESS_TOKEN_KEY = "accessToken";
const REFRESH_TOKEN_KEY = "refreshToken";

const isWeb = Platform.OS === "web";

// ============================================
// Save Tokens
// ============================================

export const saveTokens = async (accessToken, refreshToken) => {
  if (!accessToken) {
    throw new Error("Access token is missing");
  }

  if (isWeb) {
    await AsyncStorage.setItem(
      ACCESS_TOKEN_KEY,
      accessToken
    );

    if (refreshToken) {
      await AsyncStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
    }
  } else {
    await SecureStore.setItemAsync(
      ACCESS_TOKEN_KEY,
      accessToken
    );

    if (refreshToken) {
      await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken);
    }
  }
};

// ============================================
// Get Tokens
// ============================================

export const getTokens = async () => {
  let accessToken;
  let refreshToken;

  if (isWeb) {
    accessToken = await AsyncStorage.getItem(
      ACCESS_TOKEN_KEY
    );

    refreshToken = await AsyncStorage.getItem(
      REFRESH_TOKEN_KEY
    );
  } else {
    accessToken = await SecureStore.getItemAsync(
      ACCESS_TOKEN_KEY
    );

    refreshToken = await SecureStore.getItemAsync(
      REFRESH_TOKEN_KEY
    );
  }

  return {
    accessToken,
    refreshToken,
  };
};

// ============================================
// Get Access Token Only
// ============================================

export const getAccessToken = async () => {
  if (isWeb) {
    return await AsyncStorage.getItem(
      ACCESS_TOKEN_KEY
    );
  }

  return await SecureStore.getItemAsync(
    ACCESS_TOKEN_KEY
  );
};

// ============================================
// Clear Tokens
// ============================================

export const clearTokens = async () => {
  if (isWeb) {
    await AsyncStorage.removeItem(
      ACCESS_TOKEN_KEY
    );

    await AsyncStorage.removeItem(
      REFRESH_TOKEN_KEY
    );
  } else {
    await SecureStore.deleteItemAsync(
      ACCESS_TOKEN_KEY
    );

    await SecureStore.deleteItemAsync(
      REFRESH_TOKEN_KEY
    );
  }
};

// ============================================
// Get Refresh Token Only
// ============================================
export const getRefreshToken = async () => {
  const { refreshToken } = await getTokens();
  return refreshToken;
};

