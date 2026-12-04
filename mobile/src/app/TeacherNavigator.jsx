import { Ionicons } from "@expo/vector-icons";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { StatusBar } from "expo-status-bar";
import { Pressable, StyleSheet, Text } from "react-native";
import { useAuth } from "../features/auth/context/AuthContext.jsx";
import TeacherCategoriesScreen from "../features/teacher-portal/screens/TeacherCategoriesScreen.jsx";
import TeacherRosterScreen from "../features/teacher-portal/screens/TeacherRosterScreen.jsx";
import TeacherSchoolSelectScreen from "../features/teacher-portal/screens/TeacherSchoolSelectScreen.jsx";
import HeaderBrandLogo from "../shared/components/HeaderBrandTitle.jsx";
import { COLORS, FONTS } from "../shared/constants/theme.js";

const Stack = createNativeStackNavigator();

export default function TeacherNavigator() {
  const { user, logout } = useAuth();
  const isSchoolLocked = Boolean(user?.school);

  return (
    <>
      <StatusBar style="dark" />
      <Stack.Navigator
        initialRouteName="TeacherSelectSchool"
        screenOptions={{
          headerStyle: {
            backgroundColor: COLORS.surface,
            borderBottomWidth: 1,
            borderBottomColor: COLORS.border
          },
          headerTintColor: COLORS.text,
          headerTitleAlign: "center",
          headerTitleStyle: { fontFamily: FONTS.extrabold, fontSize: 16, color: COLORS.text },
          headerRight: () => (
            <Pressable style={styles.logoutBtn} onPress={logout}>
              <Ionicons name="log-out-outline" size={16} color={COLORS.danger} />
              <Text style={styles.logoutText}>Sign Out</Text>
            </Pressable>
          )
        }}
      >
        <Stack.Screen
          name="TeacherSelectSchool"
          component={TeacherSchoolSelectScreen}
          options={{
            title: isSchoolLocked ? "My School" : "Select School",
            headerLeft: () => <HeaderBrandLogo />
          }}
        />
        <Stack.Screen
          name="TeacherCategories"
          component={TeacherCategoriesScreen}
          options={{ title: "Select Category" }}
        />
        <Stack.Screen
          name="TeacherRoster"
          component={TeacherRosterScreen}
          options={({ route }) => ({
            title: route.params?.categoryCode
              ? `${route.params.categoryCode} • Athletes`
              : "Athletes"
          })}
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
