import React, { createContext, useContext, useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

const PlannerContext = createContext();
const STORAGE_KEY = "@murafiq_personal_events";

export function PlannerProvider({ children }) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  // قراءة المواعيد الشخصية المحفوظة عند فتح التطبيق
  useEffect(() => {
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (stored) {
          setEvents(JSON.parse(stored));
        }
      } catch (e) {
        console.log("Error loading personal events:", e);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // إضافة موعد شخصي وحفظه دائماً
  const addEvent = async (newEvent) => {
    try {
      const eventWithId = {
        ...newEvent,
        id: Date.now().toString(),
        completed: false,
        createdAt: new Date().toISOString(),
      };

      const updated = [...events, eventWithId];
      setEvents(updated);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch (e) {
      console.log("Error adding personal event:", e);
    }
  };

  // تبديل حالة الموعد (مكتمل / غير مكتمل)
  const toggleEventComplete = async (eventId) => {
    try {
      const updated = events.map((ev) =>
        ev.id === eventId ? { ...ev, completed: !ev.completed } : ev
      );
      setEvents(updated);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch (e) {
      console.log("Error toggling event complete:", e);
    }
  };

  // حذف موعد شخصي
  const deleteEvent = async (eventId) => {
    try {
      const updated = events.filter((ev) => ev.id !== eventId);
      setEvents(updated);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch (e) {
      console.log("Error deleting personal event:", e);
    }
  };

  // دالة جلب المواعيد ليوم محدد
  const getPersonalEventsByDay = (day) => {
    return events.filter((e) => Number(e.day) === Number(day));
  };

  return (
    <PlannerContext.Provider
      value={{
        events,
        loading,
        addEvent,
        deleteEvent,
        toggleEventComplete,
        getPersonalEventsByDay,
        getEventsByDay: getPersonalEventsByDay, // دعم الاسمين منعاً لأي خطأ استدعاء
      }}
    >
      {children}
    </PlannerContext.Provider>
  );
}

export function usePlanner() {
  return useContext(PlannerContext);
}