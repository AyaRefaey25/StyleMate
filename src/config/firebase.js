import { initializeApp, getApps, getApp } from "firebase/app";
import {
  initializeAuth,
  getAuth,
  getReactNativePersistence,
  browserLocalPersistence,
} from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

const firebaseConfig = {
  apiKey: "AIzaSyAr7h0d_5FjAQbDpJMkMWRoF1hhhknJPnM",
  authDomain: "murafiq-comp.firebaseapp.com",
  projectId: "murafiq-comp",
  storageBucket: "murafiq-comp.firebasestorage.app",
  messagingSenderId: "18210876079",
  appId: "1:18210876079:web:55eed811a7f32c13d9425a",
  measurementId: "G-CRN53M4SX1",
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

let auth;
try {
  const persistence =
    Platform.OS === "web"
      ? browserLocalPersistence
      : getReactNativePersistence(AsyncStorage);

  auth = initializeAuth(app, { persistence });
} catch (e) {
  if (e?.code === "auth/already-initialized") {
    auth = getAuth(app);
  } else {
    console.warn("Firebase Auth fallback to getAuth:", e?.message);
    auth = getAuth(app);
  }
}

export { auth };
export const db = getFirestore(app);
export default app;