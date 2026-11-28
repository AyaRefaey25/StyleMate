import { useCallback, useEffect, useRef } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { getMutationVersion } from "../liv/axios";

// أقل مدة بين تحميلين لنفس الشاشة لما اليوزر يرجعلها
export const FOCUS_REFRESH_MS = 30000;

/**
 * زي useFocusEffect بالظبط، بس ما بيعيدش تحميل البيانات كل مرة الشاشة تتفتح.
 * بيحمّل لو حاجة من دول حصلت:
 *  1. أول مرة الشاشة تتفتح.
 *  2. فات minIntervalMs (30 ثانية) من آخر تحميل.
 *  3. التطبيق عمل أي حفظ/تعديل/حذف ناجح (POST/PATCH/PUT/DELETE) في أي مكان،
 *     عشان اليوزر يشوف التغيير على طول لما يرجع.
 *  4. الـ deps اتغيرت (زي تابة تانية أو مرافق تاني).
 *
 * الاستخدام:
 *   useFocusRefresh(() => { fetchData(); }, [activeTab]);
 * والسحب للتحديث (pull to refresh) بيفضل يحمّل على طول زي ما هو.
 *
 * لو الدالة رجّعت cleanup (زي active = false)، بيتنادى قبل التحميل اللي بعده
 * أو لما الشاشة تتقفل خالص، مش لما اليوزر يخرج منها مؤقتاً. كده لو خرج ورجع
 * بسرعة قبل ما الطلب يخلص، الرد بيوصل ويتعرض بدل ما الشاشة تفضل بتحمّل.
 */
export default function useFocusRefresh(load, deps = [], { minIntervalMs = FOCUS_REFRESH_MS } = {}) {
  const lastRef = useRef({ at: 0, version: -1, callback: null });
  const cleanupRef = useRef(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const callback = useCallback(load, deps);

  useEffect(
    () => () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
    },
    []
  );

  useFocusEffect(
    useCallback(() => {
      const last = lastRef.current;
      const version = getMutationVersion();
      const isFresh =
        last.callback === callback &&
        last.version === version &&
        Date.now() - last.at < minIntervalMs;
      if (isFresh) return undefined;

      lastRef.current = { at: Date.now(), version, callback };
      cleanupRef.current?.();
      const cleanup = callback();
      cleanupRef.current = typeof cleanup === "function" ? cleanup : null;
      return undefined;
    }, [callback, minIntervalMs])
  );
}
