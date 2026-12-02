

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../styles/theme';
import { AppColors } from "../styles/colors";

export default function PaymentCard({

title,available

}){
return(
<View style={styles.container}>
 <View style={styles.RightSide}>
      <View style={styles.iconBox}>
    <Ionicons
        name="card-outline"
        size={20}
        color="#ff7a9e"
    />
</View>
        </View>

         <View style={styles.LeftSide}>
        
                  
    <View style={styles.textContainer}>

        <Text>{title}</Text>

       <Text>

{available ? "متاح" : "غير متاح"}

</Text>

    </View>
        
                </View>

</View>
);


}
const styles=  StyleSheet.create({
container:{

backgroundColor:"#fff",

borderRadius:18,

padding:18,

marginTop:15,

flexDirection:"row",

justifyContent:"space-between",

alignItems:"center",

elevation:2,

},
LeftSide:{

flexDirection:"row",

alignItems:"center",

},
textContainer:{

flexDirection:"row",
justifyContent:"space between",
padding:18,
marginTop:15,
gap:170,
padding:10,

},
iconBox:{

width:48,

height:48,

borderRadius:14,

backgroundColor:AppColors.primarySoft,

justifyContent:"center",

alignItems:"center",

marginRight:15,

},



});
