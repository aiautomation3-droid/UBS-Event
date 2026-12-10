import { Ionicons } from "@expo/vector-icons";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { StatusBar } from "expo-status-bar";
import { Pressable, StyleSheet, Text } from "react-native";
import { useAdminLiveSync } from "../features/admin-portal/hooks/useAdminLiveSync.js";
import AdminDirectoryScreen from "../features/admin-portal/screens/AdminDirectoryScreen.jsx";
import { useAuth } from "../features/auth/context/AuthContext.jsx";
import HeaderBrandLogo from "../shared/components/HeaderBrandTitle.jsx";
import { COLORS, FONTS } from "../shared/constants/theme.js";

const Stack = createNativeStackNavigator();

export default function AdminNavigator() {
  const { logout } = useAuth();
  useAdminLiveSync();

  return (
    <>
      <StatusBar style="dark" />
      <Stack.Navigator
        screenOptions={{
          headerStyle: {
            backgroundColor: COLORS.surface,
            borderBottomWidth: 1,
            borderBottomColor: COLORS.border
          },
          headerTintColor: COLORS.text,
          headerTitleAlign: "center",
          headerTitleStyle: { fontFamily: FONTS.extrabold, fontSize: 16, color: COLORS.text },
          headerLeft: () => <HeaderBrandLogo />,
          headerRight: () => (
            <Pressable style={styles.logoutBtn} onPress={logout}>
              <Ionicons name="log-out-outline" size={16} color={COLORS.danger} />
              <Text style={styles.logoutText}>Sign Out</Text>
            </Pressable>
          )
        }}
      >
        <Stack.Screen
          name="AdminDirectory"
          component={AdminDirectoryScreen}
          options={{ title: "Admin • Athletes" }}
        />
      </Stack.Navigator>
    </>
  );
}

const styles = StyleSheet.create({
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.dangerSoft
  },
  logoutText: {
    fontSize: 12,
    fontFamily: FONTS.bold,
    color: COLORS.dangerDark
  }
});
