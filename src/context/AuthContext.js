import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { clearTokens, getAccessToken, saveTokens } from "../liv/tokenStorage";
import { setOnSessionExpired } from "../liv/axios";
import {
  getMyProfile,
  submitVerificationDocs,
  updateMyProfile,
} from "../api/users";

export const AuthContext = createContext(null);

// شكل الـ API غير ثابت، فنستخرج المستخدم من أي غلاف محتمل
const extractUser = (response) =>
  response?.data?.user || response?.user || response?.data || response || null;

const STYLIST_ROLES = ["stylist", "companion", "helper"];

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isGuest, setIsGuest] = useState(false);
  const [isHydrating, setIsHydrating] = useState(true);

  // استعادة الجلسة عند فتح التطبيق
  useEffect(() => {
    let cancelled = false;

    const restoreSession = async () => {
      try {
        const accessToken = await getAccessToken();
        if (!accessToken) return;

        const profile = await getMyProfile();
        if (!cancelled) setUser(extractUser(profile));
      } catch (error) {
        // نمسح الجلسة فقط إذا رفض السيرفر التوكن، وليس عند انقطاع الإنترنت
        const status = error?.response?.status;
        if (status === 401 || status === 403) {
          await clearTokens();
        }
      } finally {
        if (!cancelled) setIsHydrating(false);
      }
    };

    restoreSession();
    return () => {
      cancelled = true;
    };
  }, []);

  // لما السيرفر يرفض تجديد التوكن، axios بيمسح التوكنات ويبلغنا هنا
  // فنخرج المستخدم عشان يرجع لشاشة الدخول بدل ما يفضل جوه وكل الطلبات تفشل
  useEffect(() => {
    setOnSessionExpired(() => {
      setUser(null);
      setIsGuest(false);
    });
    return () => setOnSessionExpired(null);
  }, []);
const loginWithApiUser = useCallback(async (response) => {
    const payload = response?.data?.data || response?.data || response || {};
    const accessToken = payload.accessToken || payload.token || payload.data?.accessToken;
    const refreshToken = payload.refreshToken || payload.data?.refreshToken;
    
    // استخدام دالة extractUser لضمان التقاط كائن المستخدم مهما كان شكل الـ Response
    const apiUser = extractUser(response);

    if (accessToken) {
      await saveTokens(accessToken, refreshToken);
    }

    setIsGuest(false);
    setUser(apiUser);
  }, []);

  const updateProfileLocal = useCallback((profileData) => {
    setUser((current) => ({ ...(current || {}), ...profileData }));
  }, []);

  const updateUserProfile = useCallback(
    async (profileData) => {
      const response = await updateMyProfile(profileData);
      updateProfileLocal(extractUser(response));
      return response;
    },
    [updateProfileLocal]
  );

  const refreshUserProfile = useCallback(async () => {
    const profile = extractUser(await getMyProfile());
    setUser(profile);
    return profile;
  }, []);

  const saveVerificationDocs = useCallback(
    async (documents) => {
      const response = await submitVerificationDocs(documents);
      const updatedUser = response?.data?.user || response?.user;
      if (updatedUser) updateProfileLocal(updatedUser);
      return response;
    },
    [updateProfileLocal]
  );

  const enterAsGuest = useCallback(() => setIsGuest(true), []);

  // ✅ الخروج من وضع الضيف للرجوع لشاشة Welcome (بدون مسح أي توكنات)
  const exitGuest = useCallback(() => setIsGuest(false), []);

  const logout = useCallback(async () => {
    setUser(null);
    setIsGuest(false);
    try {
      await clearTokens();
    } catch (error) {
      console.log("Logout: failed to clear tokens:", error?.message);
    }
  }, []);

  const isStylist = STYLIST_ROLES.includes(
    String(user?.role || "").toLowerCase()
  );

  const value = useMemo(
    () => ({
      user,
      isGuest,
      isHydrating,
      isStylist,
      loginWithApiUser,
      logout,
      enterAsGuest,
      exitGuest,
      updateProfileLocal,
      updateUserProfile,
      refreshUserProfile,
      saveVerificationDocs,
    }),
    [
      user,
      isGuest,
      isHydrating,
      isStylist,
      loginWithApiUser,
      logout,
      enterAsGuest,
      exitGuest,
      updateProfileLocal,
      updateUserProfile,
      refreshUserProfile,
      saveVerificationDocs,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);