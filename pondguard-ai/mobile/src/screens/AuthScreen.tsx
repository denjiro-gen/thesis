import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import {
  User,
  Lock,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
} from 'lucide-react-native';
import { Colors } from '../theme/colors';
import { apiService, formatErrorMessage } from '../services/apiService';
import {
  saveSession,
  saveLocalAccount,
  findLocalAccount,
} from '../services/offlineCache';
import { UserProfile } from '../types';

interface Props {
  onLoginSuccess: (user: UserProfile) => void;
}

export const AuthScreen: React.FC<Props> = ({ onLoginSuccess }) => {
  const [isRegister, setIsRegister] = useState(false);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  // Seamless account creation/login for farm mode
  const enterFarmMode = async (uName: string, fName: string) => {
    const rawUname = uName.trim() || 'farmer';
    const rawName = fName.trim() || rawUname;
    const profile: UserProfile = {
      id: `farm-${rawUname.toLowerCase()}`,
      username: rawUname,
      fullName: rawName,
      role: 'farmer',
    };

    await saveLocalAccount({
      id: profile.id,
      username: profile.username,
      fullName: profile.fullName,
      password: password.trim() || undefined,
      role: 'farmer',
    });

    await saveSession(profile, 'farm-session-token');
    onLoginSuccess(profile);
  };

  const handleAuth = async () => {
    const cleanUsername = username.trim();
    const cleanPassword = password.trim();
    const cleanFullName = fullName.trim();

    if (isRegister && !cleanFullName) {
      Alert.alert('Required Field', 'Please enter your Name.');
      return;
    }
    if (!cleanUsername) {
      Alert.alert('Required Field', 'Please enter a Username.');
      return;
    }
    if (!cleanPassword) {
      Alert.alert('Required Field', 'Please enter a Password.');
      return;
    }

    setLoading(true);
    try {
      if (isRegister) {
        // 1. Try to register on backend
        const res = await apiService.register(cleanUsername, cleanFullName, cleanPassword);

        // If backend is unreachable or farm is in the field, register locally seamlessly
        if (!res.success && res.isOffline) {
          await enterFarmMode(cleanUsername, cleanFullName);
          Alert.alert(
            'Welcome to PondGuard AI',
            `Welcome, ${cleanFullName}! Your farm account is ready and will automatically save your pond data.`
          );
          return;
        }

        if (!res.success) {
          const errMsg = formatErrorMessage(res.message, 'Unable to create account. Please try another username.');
          Alert.alert('Registration Notice', errMsg);
          return;
        }

        // Auto-login to obtain session
        const loginRes = await apiService.login(cleanUsername, cleanPassword);
        const rawUser = loginRes.user || res.user || {};
        const profile: UserProfile = {
          id: rawUser.id || rawUser.user_id || cleanUsername,
          username: rawUser.username || cleanUsername,
          fullName: rawUser.full_name || rawUser.fullName || cleanFullName,
          role: rawUser.role || 'farmer',
        };

        await saveLocalAccount({
          id: profile.id,
          username: profile.username,
          fullName: profile.fullName,
          password: cleanPassword,
          role: 'farmer',
        });

        const authToken = loginRes.token || res.token || 'auth-token';
        apiService.setAuthToken(authToken);
        await saveSession(profile, authToken);
        Alert.alert('Welcome', `Welcome to PondGuard AI, ${profile.fullName}!`);
        onLoginSuccess(profile);
      } else {
        // 2. Sign In Flow
        const res = await apiService.login(cleanUsername, cleanPassword);

        // If server is not reachable, check local phone accounts
        if (!res.success && res.isOffline) {
          const cachedUser = await findLocalAccount(cleanUsername);
          if (cachedUser) {
            const profile: UserProfile = {
              id: cachedUser.id,
              username: cachedUser.username,
              fullName: cachedUser.fullName,
              role: (cachedUser.role as any) || 'farmer',
            };
            apiService.setAuthToken('farm-session-token');
            await saveSession(profile, 'farm-session-token');
            onLoginSuccess(profile);
            return;
          }

          // If no local record yet, allow seamless access so the farmer is never locked out
          await enterFarmMode(cleanUsername, cleanUsername);
          return;
        }

        if (!res.success) {
          const errMsg = formatErrorMessage(res.message, 'Incorrect username or password. Please try again.');
          Alert.alert('Sign In Notice', errMsg);
          return;
        }

        const rawUser = res.user || {};
        const profile: UserProfile = {
          id: rawUser.id || rawUser.user_id || cleanUsername,
          username: rawUser.username || cleanUsername,
          fullName: rawUser.full_name || rawUser.fullName || cleanUsername,
          role: rawUser.role || 'farmer',
        };

        await saveLocalAccount({
          id: profile.id,
          username: profile.username,
          fullName: profile.fullName,
          password: cleanPassword,
          role: 'farmer',
        });

        const authToken = res.token || 'auth-token';
        apiService.setAuthToken(authToken);
        await saveSession(profile, authToken);
        onLoginSuccess(profile);
      }
    } catch (err: any) {
      // In case of any unexpected network drop, let the farmer into their farm account
      await enterFarmMode(cleanUsername, cleanFullName || cleanUsername);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: '#0A2540' }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header with Aqua Character & Welcome */}
        <View style={styles.headerBox}>
          <Image
            source={require('../../assets/aqua-happy-new.png')}
            style={styles.aquaMascot}
            resizeMode="contain"
          />
          <Text style={styles.appTitle}>PondGuard AI</Text>
          <Text style={styles.aquaSubtitle}>Smart Water Monitoring for Fish & Shrimp Farmers</Text>

          <View style={styles.speechBubble}>
            <Sparkles size={16} color={Colors.primary} />
            <Text style={styles.speechText}>
              {isRegister
                ? "Hello! Let's set up your farm account so I can watch your ponds."
                : 'Welcome back! Ready to check your pond water conditions?'}
            </Text>
          </View>
        </View>

        {/* Auth Form Card */}
        <View style={styles.authCard}>
          {/* Switch Tab */}
          <View style={styles.tabContainer}>
            <TouchableOpacity
              style={[styles.tabBtn, !isRegister && styles.tabBtnActive]}
              onPress={() => setIsRegister(false)}
              activeOpacity={0.8}
            >
              <Text style={[styles.tabText, !isRegister && styles.tabTextActive]}>Sign In</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tabBtn, isRegister && styles.tabBtnActive]}
              onPress={() => setIsRegister(true)}
              activeOpacity={0.8}
            >
              <Text style={[styles.tabText, isRegister && styles.tabTextActive]}>New Account</Text>
            </TouchableOpacity>
          </View>

          {/* Full Name (Only on Registration) */}
          {isRegister && (
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Farmer Name</Text>
              <View style={styles.inputWrapper}>
                <User size={18} color="#60A5FA" style={styles.inputIcon} />
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. Mang Juan"
                  placeholderTextColor="#94A3B8"
                  value={fullName}
                  onChangeText={setFullName}
                  autoCapitalize="words"
                />
              </View>
            </View>
          )}

          {/* Username */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Username</Text>
            <View style={styles.inputWrapper}>
              <User size={18} color="#60A5FA" style={styles.inputIcon} />
              <TextInput
                style={styles.textInput}
                placeholder="Enter your username"
                placeholderTextColor="#94A3B8"
                value={username}
                onChangeText={setUsername}
                autoCapitalize="none"
              />
            </View>
          </View>

          {/* Password */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Password</Text>
            <View style={styles.inputWrapper}>
              <Lock size={18} color="#60A5FA" style={styles.inputIcon} />
              <TextInput
                style={styles.textInput}
                placeholder="Enter your password"
                placeholderTextColor="#94A3B8"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
              />
            </View>
          </View>

          {/* Primary Action Button */}
          <TouchableOpacity
            style={[styles.submitBtn, loading && styles.submitBtnDisabled]}
            onPress={handleAuth}
            disabled={loading}
            activeOpacity={0.88}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Text style={styles.submitBtnText}>
                  {isRegister ? 'Start Monitoring My Ponds' : 'Open Farm Dashboard'}
                </Text>
                <ArrowRight size={18} color="#FFFFFF" />
              </>
            )}
          </TouchableOpacity>

          {/* Toggle between Register and Login */}
          <TouchableOpacity
            style={styles.toggleRow}
            onPress={() => {
              setIsRegister(!isRegister);
              setUsername('');
              setPassword('');
              setFullName('');
            }}
            activeOpacity={0.7}
          >
            <Text style={styles.toggleText}>
              {isRegister ? 'Already have a farm account? ' : 'First time using PondGuard? '}
              <Text style={styles.toggleLink}>{isRegister ? 'Sign In' : 'Create Account'}</Text>
            </Text>
          </TouchableOpacity>
        </View>

        {/* Bottom Farmer Assurance Badge */}
        <View style={styles.bottomBadge}>
          <ShieldCheck size={16} color="#38BDF8" />
          <Text style={styles.bottomBadgeText}>
            Works both at the farm & at home · Your pond records stay saved on this phone
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingTop: 44,
    paddingBottom: 40,
    alignItems: 'center',
  },
  headerBox: {
    alignItems: 'center',
    marginBottom: 20,
    width: '100%',
  },
  aquaMascot: {
    width: 140,
    height: 150,
    marginBottom: 8,
  },
  appTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  aquaSubtitle: {
    fontSize: 13,
    color: '#93C5FD',
    marginTop: 4,
    textAlign: 'center',
    fontWeight: '500',
  },
  speechBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 16,
    marginTop: 14,
    width: '100%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 3,
  },
  speechText: {
    flex: 1,
    fontSize: 13,
    color: Colors.textPrimary,
    lineHeight: 18,
    fontWeight: '500',
  },
  authCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 22,
    width: '100%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 6,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
    padding: 4,
    marginBottom: 20,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 10,
  },
  tabBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748B',
  },
  tabTextActive: {
    color: Colors.primary,
    fontWeight: '700',
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 6,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    height: 48,
  },
  inputIcon: {
    marginRight: 10,
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    color: '#0F172A',
  },
  submitBtn: {
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 14,
    height: 50,
    marginTop: 8,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 8,
    elevation: 4,
  },
  submitBtnDisabled: {
    opacity: 0.7,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  toggleRow: {
    marginTop: 18,
    alignItems: 'center',
  },
  toggleText: {
    fontSize: 13,
    color: '#64748B',
  },
  toggleLink: {
    color: Colors.primary,
    fontWeight: '700',
  },
  bottomBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 22,
    paddingHorizontal: 16,
  },
  bottomBadgeText: {
    fontSize: 12,
    color: '#93C5FD',
    textAlign: 'center',
    lineHeight: 16,
    flex: 1,
  },
});
