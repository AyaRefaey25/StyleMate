import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";
import axiosInstance from "../liv/axios";
import { AuthContext } from "./AuthContext";

const BookingContext = createContext();

export function BookingProvider({ children }) {
  const { user } = useContext(AuthContext);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(false);

  // استخدام المعرف الصافي فقط لتفادي تكرار الإنشاء عند تغير الـ Reference
  const userId = String(user?._id || user?.id || "");
  const userRole = String(user?.role || "").toLowerCase();

  const isFetchingRef = useRef(false);

  const fetchBookings = useCallback(async () => {
    if (!userId) {
      setBookings([]);
      return;
    }
    if (isFetchingRef.current) return;

    isFetchingRef.current = true;
    setLoading(true);

    try {
      const isStylist = userRole === "stylist" || userRole === "companion" || userRole === "helper";
      const endpoint = isStylist ? "/bookings/stylist" : "/bookings/mine";
      const res = await axiosInstance.get(endpoint);
      const payload = res?.data;

      let rawList = [];
      if (Array.isArray(payload)) {
        rawList = payload;
      } else if (Array.isArray(payload?.data)) {
        rawList = payload.data;
      } else if (Array.isArray(payload?.data?.items)) {
        rawList = payload.data.items;
      } else if (Array.isArray(payload?.data?.bookings)) {
        rawList = payload.data.bookings;
      } else if (Array.isArray(payload?.items)) {
        rawList = payload.items;
      } else if (Array.isArray(payload?.bookings)) {
        rawList = payload.bookings;
      }

      const formatted = rawList.map((b) => {
        const dateVal =
          b.scheduledDate ||
          b.scheduledAt ||
          b.date ||
          b.sessionDate ||
          b.startDate ||
          b.request?.date ||
          b.requestId?.date ||
          b.createdAt;

        const dateObj = dateVal ? new Date(dateVal) : new Date();

        let formattedTime = b.time || "14:00";
        if (b.scheduledStartMinute !== undefined && b.scheduledStartMinute !== null) {
          const hours = Math.floor(b.scheduledStartMinute / 60);
          const mins = b.scheduledStartMinute % 60;
          formattedTime = `${hours.toString().padStart(2, "0")}:${mins
            .toString()
            .padStart(2, "0")}`;
        } else if (dateVal) {
          formattedTime = dateObj.toLocaleTimeString("ar-EG", {
            hour: "2-digit",
            minute: "2-digit",
          });
        }

        const clientData = b.clientId || b.client || {};
        const stylistData = b.stylistId || b.stylist || {};

        return {
          id: b.id || b._id,
          raw: b,
          day: dateObj.getDate(),
          month: dateObj.getMonth(),
          year: dateObj.getFullYear(),
          scheduledDate: dateObj,
          startTime: formattedTime,
          durationHours:
            b.durationHours || (b.duration ? Math.round(b.duration / 60) : 2),
          location:
            b.meetingLocation?.address ||
            b.meetingLocation?.city ||
            b.location ||
            "القاهرة",
          price: b.totalPrice || b.price || b.totalAmount || 500,
          status: b.status || "confirmed",
          paymentStatus: b.paymentStatus || b.raw?.paymentStatus || "UNPAID",
          clientName: clientData.name || clientData.user?.name || "العميل",
          clientPhoto: clientData.profileImage || clientData.avatar || null,
          companionName:
            stylistData.name ||
            stylistData.nameAr ||
            stylistData.user?.name ||
            "مرافق المظهر",
          companionPhoto:
            stylistData.profileImage ||
            stylistData.avatar ||
            stylistData.user?.profileImage ||
            null,
        };
      });

      setBookings(formatted);
    } catch (error) {
      console.log(
        "Error fetching bookings in context:",
        error?.response?.data || error.message
      );
      setBookings([]);
    } finally {
      setLoading(false);
      isFetchingRef.current = false;
    }
  }, [userId, userRole]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const getBookingsByDay = (selectedDay) => {
    return bookings.filter((b) => Number(b.day) === Number(selectedDay));
  };

  const updateBookingStatus = (bookingId, newStatus) => {
    setBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? { ...b, status: newStatus } : b))
    );
  };

  const cancelBooking = (bookingId) => updateBookingStatus(bookingId, "cancelled");
  const completeBooking = (bookingId) => updateBookingStatus(bookingId, "completed");

  const value = {
    bookings,
    loading,
    fetchBookings,
    getBookingsByDay,
    cancelBooking,
    completeBooking,
  };

  return (
    <BookingContext.Provider value={value}>
      {children}
    </BookingContext.Provider>
  );
}

export function useBooking() {
  return useContext(BookingContext);
}