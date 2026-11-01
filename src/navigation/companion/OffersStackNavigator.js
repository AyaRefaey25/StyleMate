import { createNativeStackNavigator }
from "@react-navigation/native-stack";

import OffersScreen from "../../screens/companion/offers/OffersScreen";

import OfferDetailsScreen from "../../screens/companion/offers/OfferDetailsScreen";
import SendOfferScreen from "../../screens/companion/offers/SendOfferScreen";
const Stack =
  createNativeStackNavigator();

export default function OffersStackNavigator() {

  return (

    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >

         <Stack.Screen
        name="Offers"
        component={OffersScreen}
      />

      <Stack.Screen
      name="OfferDetails"
      component={OfferDetailsScreen}
      />
      <Stack.Screen name="SendOffer" component={SendOfferScreen} />

    </Stack.Navigator>


  );
}