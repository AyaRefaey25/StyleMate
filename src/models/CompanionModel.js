

export const createCompanion = (data = {}) => ({
  id: data.id || Date.now().toString(),

  name: data.name || "",
  email: data.email || "",

  profileImage: data.profileImage || "",
  coverImage: data.coverImage || "",

  bio: data.bio || "",

  city: data.city || "",

  price: data.price || 0,

  specializations: data.specializations || [],

  portfolio: data.portfolio || [],

  rating: data.rating || 0,

  totalSessions: data.totalSessions || 0,

  isVerified: data.isVerified || false,

  idCardImage: data.idCardImage || "",

  criminalRecordImage:
    data.criminalRecordImage || "",

  isAvailable: data.isAvailable ?? true,

  createdAt:
    data.createdAt || new Date().toISOString(),
});