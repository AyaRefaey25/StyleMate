import axiosInstance from "../liv/axios";

export const getGovernorates = async () => {
  const response = await axiosInstance.get("/locations/governorates");
  return response.data;
};

export const getCitiesByGovernorate = async (governorate) => {
  const response = await axiosInstance.get(
    `/locations/governorates/${encodeURIComponent(governorate)}/cities`
  );
  return response.data;
};
