import { useBooking } from "../context/BookingContext";
import { useNotification } from "../context/NotificationContext";

export function useBookingActions() {
  const {
    createBooking,
    acceptBooking,
    rejectBooking,
  } = useBooking();

  const { addNotification } = useNotification();

  // إنشاء حجز جديد + إشعار "طلب حجز" تلقائيًا
  const createBookingWithNotification = (bookingData) => {
    const newBooking = createBooking(bookingData);
    // ↑ createBooking بترجع الحجز الجديد كامل (بما فيه الـ id)
    //   زي ما جهزناها قبل كده في BookingContext

    addNotification({
      type: "booking_request",
      title: "طلب حجز جديد",
      message: `${newBooking.clientName} طلبت حجز موعد جديد`,
      senderId: newBooking.clientId,
      receiverId: newBooking.companionId,
      actionScreen: "Planner",
      params: { bookingId: newBooking.id },
    });

    return newBooking;
    // ↑ بنرجعها كمان من هنا عشان الشاشة تقدر تستخدمها
    //   (زي التنقل لشاشة تانية بعد الحجز مثلاً)
  };

  // قبول حجز + إشعار "تم القبول" تلقائيًا
  const acceptBookingWithNotification = (booking) => {
    // ↑ لاحظي إننا مستقبلين الحجز كامل (booking) مش الـ id بس
    //   عشان محتاجين بياناته (اسم العميل، إلخ) لبناء رسالة الإشعار
    acceptBooking(booking.id);

    addNotification({
      type: "booking_accepted",
      title: "تم قبول الحجز",
      message: `تم قبول حجزك من ${booking.companionName}`,
      senderId: booking.companionId,
      receiverId: booking.clientId,
      actionScreen: "BookingRequests",
      params: { bookingId: booking.id },
    });
  };

  // رفض حجز + إشعار "تم الرفض" تلقائيًا
  const rejectBookingWithNotification = (booking) => {
    rejectBooking(booking.id);

    addNotification({
      type: "booking_rejected",
      title: "تم رفض الحجز",
      message: `اعتذرت ${booking.companionName} عن الحجز`,
      senderId: booking.companionId,
      receiverId: booking.clientId,
      actionScreen: "Planner",
      params: { bookingId: booking.id },
    });
  };

  return {
    createBookingWithNotification,
    acceptBookingWithNotification,
    rejectBookingWithNotification,
  };
}