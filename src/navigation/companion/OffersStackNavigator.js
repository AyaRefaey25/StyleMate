import { createNativeStackNavigator }
from "@react-navigation/native-stack";

import OffersScreen from "../../screens/companion/offers/OffersScreen";

import OfferDetailsScreen from "../../screens/companion/offers/OfferDetailsScreen";
import SendOfferScreen from "../../screens/companion/offers/SendOfferScreen";
import VerificationScreen from "../../screens/auth/VerificationScreen";
import VerificationPendingScreen from "../../screens/auth/companion/VerificationPendingScreen";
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
      {/* تنبيه التوثيق في تقديم العرض بيودّي هنا */}
      <Stack.Screen name="Verification" component={VerificationScreen} />
      <Stack.Screen name="VerificationPending" component={VerificationPendingScreen} />

    </Stack.Navigator>


  );
}