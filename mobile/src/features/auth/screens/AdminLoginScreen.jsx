import { Ionicons } from "@expo/vector-icons";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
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
import { useAuth } from "../context/AuthContext.jsx";

const LOGO_SOURCE = require("../../../../assets/athletics-kids-cup-logo.png");

export default function AdminLoginScreen() {
  const { login, logout } = useAuth();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit() {
    if (!email.trim() || !password) {
      setErrorMessage("Please enter your admin email and password.");
      return;
    }

    setErrorMessage("");
    setIsSubmitting(true);

    try {
      const signedInUser = await login({ email: email.trim(), password });
      if (signedInUser?.role !== "admin") {
        await logout();
        setErrorMessage("Admin account required. Use Teacher Login for school accounts.");
      }
    } catch (err) {
      const apiMsg = err.response?.data?.error?.message;
      const status = err.response?.status;
      if (apiMsg) {
        setErrorMessage(apiMsg);
      } else if (!status || status >= 500) {
        console.warn("Admin login connection failed:", getApiBaseUrl(), err?.message || err);
        setErrorMessage("Can't connect right now. Check your internet and try again.");
      } else {
        setErrorMessage("Invalid admin email or password.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  const emailFocused = focusedField === "email";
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
                <Text style={styles.heading}>Admin Sign in</Text>
                <Text style={styles.helperText}>
                  Sign in with your event administrator credentials.
                </Text>
              </View>

              {errorMessage ? (
                <View style={styles.errorBanner}>
                  <Text style={styles.errorText}>{errorMessage}</Text>
                </View>
              ) : null}

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Admin Email</Text>
                <View style={[styles.focusRing, emailFocused && styles.focusRingActive]}>
                  <View style={[styles.inputRow, emailFocused && styles.inputRowFocused]}>
                    <Ionicons name="mail-outline" size={20} color={COLORS.textMuted} />
                    <TextInput
                      style={styles.input}
                      placeholder="admin@eventportal.in"
                      placeholderTextColor={COLORS.textMuted}
                      autoCapitalize="none"
                      keyboardType="email-address"
                      value={email}
                      onChangeText={setEmail}
                      onFocus={() => setFocusedField("email")}
                      onBlur={() => setFocusedField((prev) => (prev === "email" ? null : prev))}
                    />
                  </View>
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Password</Text>
                <View style={[styles.focusRing, passwordFocused && styles.focusRingActive]}>
                  <View style={[styles.inputRow, passwordFocused && styles.inputRowFocused]}>
                    <Ionicons name="lock-closed-outline" size={20} color={COLORS.textMuted} />
                    <TextInput
                      style={styles.input}
                      placeholder="Enter admin password"
                      placeholderTextColor={COLORS.textMuted}
                      secureTextEntry={!showPassword}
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
  centerWrap: {
    flex: 1,
    justifyContent: "center",
    gap: 12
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
  }
});
