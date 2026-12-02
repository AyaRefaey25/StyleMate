import React, { createContext, useContext, useState, useCallback, useEffect } from "react";
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { setOnRateLimited } from "../liv/axios";
import { AppColors } from "../styles/colors";

const C = {
  primary: AppColors.primary,
  primaryDark: "#54131E",
  primaryLight: AppColors.primaryLight,
  primarySoft: AppColors.primarySoft,
  bg: AppColors.background,
  card: AppColors.white,
  text: AppColors.text,
  muted: AppColors.textMuted,
  border: AppColors.border,
  gold: AppColors.goldDark,
  goldBg: AppColors.cream,
};

const AlertContext = createContext(null);

const TYPE_CONFIG = {
  error: {
    icon: "alert-circle",
    color: C.primaryDark,
    bg: C.primarySoft,
    defaultTitle: "تنبيه",
  },
  success: {
    icon: "checkmark-circle",
    color: C.primary,
    bg: C.primaryLight,
    defaultTitle: "تم بنجاح",
  },
  warning: {
    icon: "sparkles",
    color: C.gold,
    bg: C.goldBg,
    defaultTitle: "تنبيه هام",
  },
  info: {
    icon: "sparkles",
    color: C.primary,
    bg: C.primaryLight,
    defaultTitle: "مُرافق",
  },
};

export function AlertProvider({ children }) {
  const [alertState, setAlertState] = useState({
    visible: false,
    title: "",
    message: "",
    type: "info",
    buttons: [],
  });

  const hideAlert = useCallback(() => {
    setAlertState((prev) => ({ ...prev, visible: false }));
  }, []);

  const showAlert = useCallback((title, message = "", options = {}) => {
    const inferredType =
      options.type ||
      (/خطأ|فشل|تعذر/.test(title)
        ? "error"
        : /نجاح|تم/.test(title)
        ? "success"
        : /تنبيه|تحذير|ناقص/.test(title)
        ? "warning"
        : "info");

    const buttons =
      Array.isArray(options.buttons) && options.buttons.length > 0
        ? options.buttons
        : [{ text: options.confirmText || "حسناً", onPress: options.onOk }];

    setAlertState({
      visible: true,
      title: title || TYPE_CONFIG[inferredType].defaultTitle,
      message,
      type: inferredType,
      buttons,
    });
  }, []);

  // تنبيه الـ 429 العام (axios بيحدد إمتى يتعرض). مش بيغطي على تنبيه مفتوح
  useEffect(() => {
    setOnRateLimited(() => {
      setAlertState((prev) =>
        prev.visible
          ? prev
          : {
              visible: true,
              title: "طلبات كثيرة",
              message: "تم إرسال طلبات كثيرة خلال وقت قصير، من فضلك انتظري قليلاً ثم حاولي مرة أخرى.",
              type: "warning",
              buttons: [{ text: "حسناً" }],
            }
      );
    });
    return () => setOnRateLimited(null);
  }, []);

  const config = TYPE_CONFIG[alertState.type] || TYPE_CONFIG.info;

  return (
    <AlertContext.Provider value={{ showAlert, hideAlert }}>
      {children}

      <Modal
        visible={alertState.visible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={hideAlert}
      >
        <View style={styles.overlay}>
          <View style={styles.dialog}>
            {/* شريط علوي بلون الهوية */}
            <View style={[styles.topAccent, { backgroundColor: config.color }]} />

            {/* أيقونة الحالة */}
            <View style={[styles.iconCircle, { backgroundColor: config.bg }]}>
              <Ionicons name={config.icon} size={30} color={config.color} />
            </View>

            {/* العنوان والرسالة */}
            <Text style={styles.title}>{alertState.title}</Text>
            {Boolean(alertState.message) && (
              <Text style={styles.message}>{alertState.message}</Text>
            )}

            {/* الأزرار */}
            <View
              style={[
                styles.actionsRow,
                alertState.buttons.length === 1 && styles.actionsRowSingle,
              ]}
            >
              {alertState.buttons.map((btn, idx) => {
                const isCancel = btn.style === "cancel";
                const isDestructive = btn.style === "destructive";
                return (
                  <TouchableOpacity
                    key={idx}
                    activeOpacity={0.85}
                    style={[
                      styles.btn,
                      alertState.buttons.length > 1 && styles.btnFlex,
                      isCancel
                        ? styles.btnCancel
                        : isDestructive
                        ? styles.btnDestructive
                        : styles.btnPrimary,
                    ]}
                   onPress={() => {
                      const action = btn.onPress;
                      hideAlert();
                      if (typeof action === "function") {
                        requestAnimationFrame(() => action());
                      }
                    }}
                  >
                    <Text
                      style={[
                        styles.btnText,
                        isCancel ? styles.btnCancelText : styles.btnPrimaryText,
                      ]}
                    >
                      {btn.text}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>
    </AlertContext.Provider>
  );
}

export function useAppAlert() {
  const ctx = useContext(AlertContext);
  if (!ctx) {
    throw new Error("useAppAlert must be used inside AlertProvider");
  }
  return ctx;
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(31, 26, 27, 0.55)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 26,
  },
  dialog: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: C.card,
    borderRadius: 28,
    paddingHorizontal: 22,
    paddingTop: 26,
    paddingBottom: 22,
    alignItems: "center",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: C.border,
    ...Platform.select({
      ios: {
        shadowColor: AppColors.text,
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.18,
        shadowRadius: 20,
      },
      android: {
        elevation: 12,
      },
    }),
  },
  topAccent: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 4.5,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 14,
  },
  title: {
    fontSize: 18,
    fontWeight: "800",
    color: C.text,
    textAlign: "center",
    marginBottom: 8,
  },
  message: {
    fontSize: 13.5,
    color: C.muted,
    textAlign: "center",
    lineHeight: 21,
    marginBottom: 22,
    fontWeight: "500",
  },
  actionsRow: {
    flexDirection: "row-reverse",
    gap: 10,
    width: "100%",
  },
  actionsRowSingle: {
    justifyContent: "center",
  },
  btn: {
    height: 48,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
    minWidth: 130,
  },
  btnFlex: {
    flex: 1,
    minWidth: 0,
  },
  btnPrimary: {
    backgroundColor: C.primary,
  },
  btnDestructive: {
    backgroundColor: C.primaryDark,
  },
  btnCancel: {
    backgroundColor: C.bg,
    borderWidth: 1.2,
    borderColor: C.border,
  },
  btnText: {
    fontSize: 14,
    fontWeight: "800",
  },
  btnPrimaryText: {
    color: AppColors.white,
  },
  btnCancelText: {
    color: C.text,
  },
});