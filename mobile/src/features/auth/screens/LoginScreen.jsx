import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { StatusBar } from "expo-status-bar";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getApiBaseUrl } from "../../../shared/api/apiConfig.js";
import { COLORS, FONTS } from "../../../shared/constants/theme.js";
import { fetchLoginSchoolsRequest } from "../api/authApi.js";
import { useAuth } from "../context/AuthContext.jsx";

const LOGO_SOURCE = require("../../../../assets/athletics-kids-cup-logo.png");

export default function LoginScreen() {
  const { login } = useAuth();
  const insets = useSafeAreaInsets();
  const [selectedSchool, setSelectedSchool] = useState(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [schoolSearch, setSchoolSearch] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(true);
  const [focusedField, setFocusedField] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const schoolsQuery = useQuery({
    queryKey: ["auth", "login-schools"],
    queryFn: fetchLoginSchoolsRequest
  });

  const filteredSchools = useMemo(() => {
    const list = schoolsQuery.data || [];
    const q = schoolSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (sc) =>
        sc.name.toLowerCase().includes(q) ||
        (sc.area || "").toLowerCase().includes(q) ||
        sc.code.toLowerCase().includes(q)
    );
  }, [schoolsQuery.data, schoolSearch]);

  function handleSelectSchool(school) {
    setSelectedSchool(school);
    setPassword(school.code || "");
    setShowPassword(true);
    setErrorMessage("");
    setSchoolSearch("");
    setDropdownOpen(false);
  }

  async function handleSubmit() {
    if (!selectedSchool) {
      setErrorMessage("Please select your school name from the dropdown.");
      return;
    }
    if (!password.trim()) {
      setErrorMessage("School ID password is required.");
      return;
    }

    setErrorMessage("");
    setIsSubmitting(true);

    try {
      await login({ schoolId: selectedSchool.id, password: password.trim() });
    } catch (err) {
      const apiMsg = err.response?.data?.error?.message;
      const status = err.response?.status;
      if (apiMsg) {
        setErrorMessage(apiMsg);
      } else if (!status || status >= 500) {
        console.warn("Login connection failed:", getApiBaseUrl(), err?.message || err);
        setErrorMessage("Can't connect right now. Check your internet and try again.");
      } else {
        setErrorMessage("Invalid school or School ID.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  const passwordFocused = focusedField === "password";

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        style={styles.keyboardWrap}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: Math.max(20, insets.top + 12),
              paddingBottom: Math.max(28, insets.bottom + 16)
            }
          ]}
          keyboardShouldPersistTaps="handled"
          bounces={false}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.centerWrap}>
            <View style={styles.logoBox}>
              <Image source={LOGO_SOURCE} style={styles.logoImage} resizeMode="contain" />
            </View>

            <View style={styles.formCard}>
            <View style={styles.sheetHeader}>
              <Text style={styles.heading}>Teacher Sign in</Text>
              <Text style={styles.helperText}>
                Select your school name to view its School ID and sign in.
              </Text>
            </View>

            {errorMessage ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>User Name</Text>
              <View style={[styles.focusRing, dropdownOpen && styles.focusRingActive]}>
                <Pressable
                  style={[styles.inputRow, dropdownOpen && styles.inputRowFocused]}
                  onPress={() => setDropdownOpen(true)}
                >
                  <Ionicons
                    name="school-outline"
                    size={20}
                    color={selectedSchool ? COLORS.primary : COLORS.textMuted}
                  />
                  <Text
                    style={[
                      styles.dropdownText,
                      !selectedSchool && styles.dropdownPlaceholder
                    ]}
                    numberOfLines={1}
                  >
                    {selectedSchool ? selectedSchool.name : "Select your school name"}
                  </Text>
                  <Ionicons name="chevron-down" size={20} color={COLORS.textMuted} />
                </Pressable>
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Password (School ID)</Text>
              <View style={[styles.focusRing, passwordFocused && styles.focusRingActive]}>
                <View style={[styles.inputRow, passwordFocused && styles.inputRowFocused]}>
                  <Ionicons name="lock-closed-outline" size={20} color={COLORS.textMuted} />
                  <TextInput
                    style={styles.input}
                    placeholder="School ID will appear here"
                    placeholderTextColor={COLORS.textMuted}
                    secureTextEntry={!showPassword}
                    autoCapitalize="characters"
                    value={password}
                    onChangeText={setPassword}
                    onFocus={() => setFocusedField("password")}
                    onBlur={() =>
                      setFocusedField((prev) => (prev === "password" ? null : prev))
                    }
                  />
                  <Pressable
                    style={styles.eyeBtn}
                    onPress={() => setShowPassword((prev) => !prev)}
                    accessibilityLabel={showPassword ? "Hide password" : "Show password"}
                  >
                    <Ionicons
                      name={showPassword ? "eye-off-outline" : "eye-outline"}
                      size={20}
                      color={COLORS.textMuted}
                    />
                  </Pressable>
                </View>
              </View>
            </View>

            <Pressable
              style={[styles.submitBtn, isSubmitting && styles.submitBtnDisabled]}
              onPress={handleSubmit}
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <ActivityIndicator color={COLORS.surface} />
              ) : (
                <Text style={styles.submitText}>Sign in</Text>
              )}
            </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={dropdownOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setDropdownOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Your School</Text>
              <Pressable onPress={() => setDropdownOpen(false)} style={styles.modalCloseBtn}>
                <Ionicons name="close" size={20} color={COLORS.textSecondary} />
              </Pressable>
            </View>

            <View style={styles.modalSearchRow}>
              <Ionicons name="search" size={16} color={COLORS.textMuted} />
              <TextInput
                style={styles.modalSearchInput}
                value={schoolSearch}
                onChangeText={setSchoolSearch}
                placeholder="Search school name..."
                placeholderTextColor={COLORS.textMuted}
                autoFocus={Platform.OS === "web"}
              />
              {schoolSearch ? (
                <Pressable onPress={() => setSchoolSearch("")}>
                  <Ionicons name="close-circle" size={16} color={COLORS.textMuted} />
                </Pressable>
              ) : null}
            </View>

            {schoolsQuery.isLoading ? (
              <View style={styles.modalStateBox}>
                <ActivityIndicator color={COLORS.primary} />
                <Text style={styles.modalStateText}>Loading schools...</Text>
              </View>
            ) : schoolsQuery.isError ? (
              <View style={styles.modalStateBox}>
                <Text style={styles.modalErrorText}>
                  {schoolsQuery.error?.response?.status === 404
                    ? "Backend server needs a restart to load /api/auth/schools."
                    : schoolsQuery.error?.response?.data?.error?.message ||
                      "Could not load schools. Check your connection."}
                </Text>
                <Pressable style={styles.retryBtn} onPress={() => schoolsQuery.refetch()}>
                  <Text style={styles.retryBtnText}>Retry</Text>
                </Pressable>
              </View>
            ) : (
              <FlatList
                data={filteredSchools}
                keyExtractor={(item) => item.id}
                keyboardShouldPersistTaps="handled"
                style={styles.modalList}
                contentContainerStyle={styles.modalListContent}
                ItemSeparatorComponent={() => <View style={{ height: 6 }} />}
                renderItem={({ item }) => {
                  const isSelected = selectedSchool?.id === item.id;
                  return (
                    <Pressable
                      style={[
                        styles.schoolOption,
                        isSelected && styles.schoolOptionActive
                      ]}
                      onPress={() => handleSelectSchool(item)}
                    >
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text
                          style={[
                            styles.schoolOptionName,
                            isSelected && styles.schoolOptionNameActive
                          ]}
                        >
                          {item.name}
                        </Text>
                        <Text style={styles.schoolOptionMeta}>
                          {item.area || "Pune"}
                        </Text>
                      </View>
                      {isSelected ? (
                        <Ionicons
                          name="checkmark-circle"
                          size={20}
                          color={COLORS.primary}
                        />
                      ) : null}
                    </Pressable>
                  );
                }}
                ListEmptyComponent={
                  <View style={styles.modalStateBox}>
                    <Text style={styles.modalStateText}>No matching schools found.</Text>
                  </View>
                }
              />
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.surface
  },
  keyboardWrap: {
    flex: 1
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 18,
    gap: 16
  },
  logoBox: {
    width: 240,
    height: 58,
    alignSelf: "center",
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center"
  },
  logoImage: {
    width: "100%",
    height: "100%"
  },
  centerWrap: {
    flex: 1,
    justifyContent: "center",
    gap: 12
  },
  formCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
    gap: 18,
    shadowColor: COLORS.text,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 6,
    elevation: 2
  },
  sheetHeader: {
    gap: 6
  },
  heading: {
    fontSize: 22,
    fontFamily: FONTS.bold,
    color: COLORS.text
  },
  helperText: {
    fontSize: 15,
    fontFamily: FONTS.regular,
    color: COLORS.textMuted
  },
  errorBanner: {
    borderRadius: 12,
    backgroundColor: COLORS.dangerSoft,
    paddingVertical: 12,
    paddingHorizontal: 14
  },
  errorText: {
    fontSize: 14,
    fontFamily: FONTS.semibold,
    color: COLORS.dangerDark
  },
  fieldGroup: {
    gap: 6
  },
  label: {
    fontSize: 13,
    fontFamily: FONTS.semibold,
    color: COLORS.textSecondary
  },
  focusRing: {
    margin: -4,
    padding: 4,
    borderRadius: 16,
    backgroundColor: "transparent"
  },
  focusRingActive: {
    backgroundColor: COLORS.primarySoft
  },
  inputRow: {
    height: 52,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  inputRowFocused: {
    borderColor: COLORS.primary
  },
  dropdownText: {
    flex: 1,
    fontSize: 15,
    fontFamily: FONTS.medium,
    color: COLORS.text
  },
  dropdownPlaceholder: {
    fontFamily: FONTS.regular,
    color: COLORS.textMuted
  },
  input: {
    flex: 1,
    fontSize: 16,
    fontFamily: FONTS.regular,
    color: COLORS.text
  },
  eyeBtn: {
    width: 44,
    height: 44,
    marginRight: -10,
    alignItems: "center",
    justifyContent: "center"
  },
  submitBtn: {
    height: 54,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center"
  },
  submitBtnDisabled: {
    opacity: 0.65
  },
  submitText: {
    fontSize: 16,
    fontFamily: FONTS.bold,
    color: COLORS.surface
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    justifyContent: "center",
    alignItems: "center",
    padding: 18
  },
  modalCard: {
    width: "100%",
    maxWidth: 400,
    maxHeight: "78%",
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden"
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  modalTitle: {
    fontSize: 16,
    fontFamily: FONTS.bold,
    color: COLORS.text
  },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: "center",
    justifyContent: "center"
  },
  modalSearchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    margin: 12,
    marginBottom: 8,
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.bg
  },
  modalSearchInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: FONTS.regular,
    color: COLORS.text
  },
  modalList: {
    flexGrow: 0
  },
  modalListContent: {
    padding: 12,
    paddingTop: 4
  },
  schoolOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface
  },
  schoolOptionActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft
  },
  schoolOptionName: {
    fontSize: 14,
    fontFamily: FONTS.semibold,
    color: COLORS.text
  },
  schoolOptionNameActive: {
    color: COLORS.primaryDark
  },
  schoolOptionMeta: {
    fontSize: 12,
    fontFamily: FONTS.regular,
    color: COLORS.textMuted
  },
  modalStateBox: {
    padding: 28,
    alignItems: "center",
    gap: 10
  },
  modalStateText: {
    fontSize: 14,
    fontFamily: FONTS.medium,
    color: COLORS.textMuted
  },
  modalErrorText: {
    fontSize: 14,
    fontFamily: FONTS.medium,
    color: COLORS.dangerDark,
    textAlign: "center"
  },
  retryBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: COLORS.primary
  },
  retryBtnText: {
    fontSize: 13,
    fontFamily: FONTS.bold,
    color: COLORS.surface
  }
});
