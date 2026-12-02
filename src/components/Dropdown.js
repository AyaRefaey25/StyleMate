import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { AppColors } from "../styles/colors";

export default function Dropdown({
  label,
  value,
  onSelect,
  data = [],
  placeholder = "اختر...",
  disabled = false,
  containerStyle,
}) {
  const [isOpen, setIsOpen] = useState(false);

  // استخراج الاسم سواء كان العنصر نصاً عادياً أو كائناً قادماً من الـ API
  const getItemLabel = (item) => {
    if (typeof item === "object" && item !== null) {
      return item.nameAr || item.nameEn || item.name || "";
    }
    return String(item || "");
  };

  const handleSelect = (item) => {
    const itemLabel = getItemLabel(item);
    onSelect(itemLabel);
    setIsOpen(false);
  };

  return (
    <View style={[styles.container, containerStyle]}>
      {label && <Text style={styles.label}>{label}</Text>}

      {/* زر فتح القائمة */}
      <TouchableOpacity
        activeOpacity={disabled ? 1 : 0.7}
        onPress={() => {
          if (!disabled) setIsOpen((prev) => !prev);
        }}
        style={[
          styles.trigger,
          disabled && styles.triggerDisabled,
          isOpen && styles.triggerOpen,
        ]}
      >
        <Ionicons
          name={isOpen ? "chevron-up" : "chevron-down"}
          size={18}
          color={disabled ? "#ccc" : "#888"}
        />
        <Text
          style={[
            styles.valueText,
            !value && styles.placeholderText,
            disabled && styles.disabledText,
          ]}
          numberOfLines={1}
        >
          {value || placeholder}
        </Text>
      </TouchableOpacity>

      {/* محتوى القائمة المنسدلة */}
      {isOpen && !disabled && (
        <View style={styles.dropdownMenu}>
          {data.length === 0 ? (
            <View style={styles.emptyItem}>
              <Text style={styles.emptyText}>لا توجد خيارات متاحة</Text>
            </View>
          ) : (
            <ScrollView
              nestedScrollEnabled
              showsVerticalScrollIndicator={true}
              style={styles.optionsList}
            >
              {data.map((item, index) => {
                const itemLabel = getItemLabel(item);
                const isSelected = itemLabel === value;

                return (
                  <TouchableOpacity
                    key={index}
                    style={[
                      styles.optionItem,
                      isSelected && styles.optionItemSelected,
                    ]}
                    onPress={() => handleSelect(item)}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        isSelected && styles.optionTextSelected,
                      ]}
                    >
                      {itemLabel}
                    </Text>
                    {isSelected && (
                      <Ionicons name="checkmark" size={16} color="#F8A9C4" />
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
    width: "100%",
  },
  label: {
    fontSize: 13,
    color: "#666",
    textAlign: "right",
    marginBottom: 6,
    fontWeight: "500",
  },
  trigger: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: AppColors.primaryBorder,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  triggerOpen: {
    borderColor: "#F8A9C4",
  },
  triggerDisabled: {
    backgroundColor: AppColors.gray100,
    borderColor: AppColors.gray100,
  },
  valueText: {
    fontSize: 15,
    color: "#222",
    textAlign: "right",
    flex: 1,
  },
  placeholderText: {
    color: "#aaa",
  },
  disabledText: {
    color: "#bbb",
  },
  dropdownMenu: {
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: AppColors.borderMauve,
    marginTop: 6,
    maxHeight: 200,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    elevation: 3,
    overflow: "hidden",
  },
  optionsList: {
    maxHeight: 200,
  },
  optionItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: AppColors.primaryLight,
  },
  optionItemSelected: {
    backgroundColor: AppColors.primaryLight,
  },
  optionText: {
    fontSize: 14,
    color: "#333",
    textAlign: "right",
    flex: 1,
  },
  optionTextSelected: {
    color: "#E282A4",
    fontWeight: "600",
  },
  emptyItem: {
    padding: 14,
    alignItems: "center",
  },
  emptyText: {
    fontSize: 13,
    color: "#999",
  },
});