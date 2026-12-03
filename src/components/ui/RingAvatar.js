import React from "react";
import { View, Text, Image } from "react-native";
import SoftGradient from "./SoftGradient";
import { TrialColors as C } from "../../styles/colors";
import { Type } from "../../styles/design";

/**
 * صورة دايرية حواليها حلقة ملونة متدرّجة (بنفسجي ← ليموني).
 * لو مفيش صورة، بيظهر أول حرف من الاسم.
 *
 * مثال:
 *   <RingAvatar uri={user.profileImage} name={user.name} size={56} id="chat-12" />
 *
 * id: اسم مختلف لكل صورة في نفس الشاشة (بيستخدمه التدرّج من جوه).
 */
export default function RingAvatar({ uri, name, size = 56, id = "ring" }) {
  const inner = size - 6; // الحلقة سُمكها 3 من كل ناحية

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        overflow: "hidden",
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <SoftGradient id={id} from={C.lavender} to={C.lime} />
      <View
        style={{
          width: inner,
          height: inner,
          borderRadius: inner / 2,
          borderWidth: 2,
          borderColor: C.card,
          overflow: "hidden",
          backgroundColor: C.lavenderSoft,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        {uri ? (
          <Image source={{ uri }} style={{ width: "100%", height: "100%" }} />
        ) : (
          <Text style={{ ...Type.title, color: C.lavenderText }}>
            {String(name || "?").charAt(0).toUpperCase()}
          </Text>
        )}
      </View>
    </View>
  );
}
