
import companionsData from "../data/companions.json";

const CompanionService = {

  getAll() {
    return companionsData.companions;
  },

  getById(id) {
    return companionsData.companions.find(
      (item) => item.id === id
    );
  },

};

export default CompanionService;