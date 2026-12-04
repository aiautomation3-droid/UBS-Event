import { Image, StyleSheet, View } from "react-native";

const LOGO_SOURCE = require("../../../assets/athletics-kids-cup-logo.png");

export default function HeaderBrandLogo() {
  return (
    <View style={styles.wrap}>
      <Image source={LOGO_SOURCE} style={styles.logoImg} resizeMode="contain" />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginLeft: 12,
    alignItems: "center",
    justifyContent: "center"
  },
  logoImg: {
    width: 100,
    height: 24
  }
});
