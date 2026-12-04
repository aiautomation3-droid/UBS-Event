import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { useAuth } from "../features/auth/context/AuthContext.jsx";
import AdminLoginScreen from "../features/auth/screens/AdminLoginScreen.jsx";
import LoginScreen from "../features/auth/screens/LoginScreen.jsx";
import { COLORS, FONTS } from "../shared/constants/theme.js";
import AdminNavigator from "./AdminNavigator.jsx";
import TeacherNavigator from "./TeacherNavigator.jsx";

const Stack = createNativeStackNavigator();

const unauthLinking = {
  prefixes: [],
  config: {
    screens: {
      TeacherLogin: "login",
      AdminLogin: "admin"
    }
  },
  getStateFromPath(path) {
    const clean = String(path || "")
      .split("?")[0]
      .replace(/\/+$/, "")
      .toLowerCase();
    if (
      clean === "/admin" ||
      clean === "admin" ||
      clean === "/admin/login" ||
      clean === "admin/login"
    ) {
      return { routes: [{ name: "AdminLogin" }] };
    }
    return { routes: [{ name: "TeacherLogin" }] };
  }
};

export default function RootNavigator() {
  const { user, isAuthenticated, isInitializing } = useAuth();

  if (isInitializing) {
    return (
      <View style={styles.splash}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.splashText}>Loading Event Portal...</Text>
      </View>
    );
  }

  return (
    <NavigationContainer linking={!isAuthenticated ? unauthLinking : undefined}>
      {!isAuthenticated ? (
        <Stack.Navigator
          initialRouteName="TeacherLogin"
          screenOptions={{ headerShown: false }}
        >
          <Stack.Screen name="TeacherLogin" component={LoginScreen} />
          <Stack.Screen name="AdminLogin" component={AdminLoginScreen} />
        </Stack.Navigator>
      ) : user?.role === "admin" ? (
        <AdminNavigator />
      ) : (
        <TeacherNavigator />
      )}
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: "center",
    justifyContent: "center",
    gap: 12
  },
  splashText: {
    fontSize: 14,
    fontFamily: FONTS.bold,
    color: COLORS.textSecondary
  }
});
