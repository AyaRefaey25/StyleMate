import { useEffect } from "react";

export default function MeetingPlacePicker({ visible, onClose }) {
  useEffect(() => {
    if (visible) {
      window.alert("اختيار المكان عبر الخريطة متاح على تطبيق الموبايل. يمكنكِ كتابة العنوان يدوياً هنا على الويب.");
      onClose?.();
    }
  }, [visible]);

  return null;
}