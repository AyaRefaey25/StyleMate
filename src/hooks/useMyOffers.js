import { useCallback, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import axiosInstance from "../liv/axios";

/**
 * عروض المرافق اللي قدّمها، مترتبة حسب رقم الطلب.
 * بتتحمّل من جديد كل ما الشاشة تظهر، عشان لو المرافق لسه باعت عرض ورجع، الحالة تظهر على طول.
 *
 * الاستخدام:
 *   const { offersByRequest } = useMyOffers();
 *   const myOffer = offersByRequest[requestId];   // undefined لو مقدمش عرض على الطلب ده
 */
export default function useMyOffers() {
  const [offersByRequest, setOffersByRequest] = useState({});

  useFocusEffect(
    useCallback(() => {
      let active = true;
      axiosInstance
        .get("/offers/mine", { params: { page: 1, limit: 100 } })
        .then((res) => {
          if (!active) return;
          const payload = res?.data?.data ?? res?.data;
          const list = Array.isArray(payload) ? payload : payload?.items || payload?.offers || [];
          // السيرفر بيرجّع الأحدث الأول، فبناخد أول عرض لكل طلب
          const map = {};
          for (const offer of list) {
            const requestId = String(offer?.requestId || offer?.request?.id || "");
            if (requestId && !map[requestId]) map[requestId] = offer;
          }
          setOffersByRequest(map);
        })
        .catch((err) => {
          console.log("My offers fetch error:", err?.response?.status, err?.message);
        });
      return () => {
        active = false;
      };
    }, [])
  );

  return { offersByRequest };
}
