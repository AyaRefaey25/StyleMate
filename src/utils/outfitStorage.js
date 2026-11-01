import AsyncStorage from '@react-native-async-storage/async-storage';

const OUTFITS_KEY = '@murafiq_saved_outfits';
const PLANNER_KEY = '@murafiq_planner_events';

// ذاكرة احتياطية في حال حظر المتصفح لـ AsyncStorage
let inMemoryOutfits = [];
let inMemoryPlanner = [];

// --- إدارة الإطلالات ---
export const saveOutfitLocal = async (outfitData) => {
  const newOutfit = {
    id: Date.now().toString(),
    ...outfitData,
    createdAt: new Date().toISOString(),
  };

  inMemoryOutfits = [newOutfit, ...inMemoryOutfits];

  try {
    const raw = await AsyncStorage.getItem(OUTFITS_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const updated = [newOutfit, ...list];
    await AsyncStorage.setItem(OUTFITS_KEY, JSON.stringify(updated));
    return newOutfit;
  } catch (err) {
    console.warn('Storage blocked, using in-memory store for outfits');
    return newOutfit;
  }
};

export const getOutfitsLocal = async () => {
  try {
    const raw = await AsyncStorage.getItem(OUTFITS_KEY);
    if (raw) {
      const list = JSON.parse(raw);
      inMemoryOutfits = list;
      return list;
    }
    return inMemoryOutfits;
  } catch (err) {
    return inMemoryOutfits;
  }
};

// --- إدارة البلانر (مخطط المظهر) ---
export const scheduleOutfitPlannerLocal = async (plannerData) => {
  const newEvent = {
    id: Date.now().toString(),
    ...plannerData,
    createdAt: new Date().toISOString(),
  };

  inMemoryPlanner = [newEvent, ...inMemoryPlanner];

  try {
    const raw = await AsyncStorage.getItem(PLANNER_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const updated = [newEvent, ...list];
    await AsyncStorage.setItem(PLANNER_KEY, JSON.stringify(updated));
    return newEvent;
  } catch (err) {
    console.warn('Storage blocked, using in-memory store for planner');
    return newEvent;
  }
};

export const getPlannerEventsLocal = async () => {
  try {
    const raw = await AsyncStorage.getItem(PLANNER_KEY);
    if (raw) {
      const list = JSON.parse(raw);
      inMemoryPlanner = list;
      return list;
    }
    return inMemoryPlanner;
  } catch (err) {
    return inMemoryPlanner;
  }
};