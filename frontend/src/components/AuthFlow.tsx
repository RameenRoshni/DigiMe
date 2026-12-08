
import { Stack, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';

import { useAuth } from '../context/AuthContext';

type Mode = 'login' | 'register';

type AuthFlowProps = {
  initialMode?: Mode;
};

type FormErrors = {
  identifier?: string;
  loginPassword?: string;
  name?: string;
  email?: string;
  phone?: string;
  registerPassword?: string;
  confirmPassword?: string;
  accepted?: string;
};

const roles = [
  { label: 'Member', value: 'member' },
  { label: 'Doctor', value: 'doctor' },
  { label: 'Support Staff', value: 'support_staff' },
  { label: 'Care Circle', value: 'care_circle' },
];

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const passwordRules = [
  {
    label: '12–128 characters',
    test: (value: string) => value.length >= 12 && value.length <= 128,
  },
  {
    label: 'One uppercase letter',
    test: (value: string) => /[A-Z]/.test(value),
  },
  {
    label: 'One lowercase letter',
    test: (value: string) => /[a-z]/.test(value),
  },
  {
    label: 'One number',
    test: (value: string) => /[0-9]/.test(value),
  },
  {
    label: 'One special character',
    test: (value: string) => /[^A-Za-z0-9]/.test(value),
  },
];

export default function AuthFlow({
  initialMode = 'login',
}: AuthFlowProps) {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const { login, register } = useAuth();

  const compact = width < 760;

  const [mode, setMode] = useState<Mode>(initialMode);
  const [animating, setAnimating] = useState(false);

  const progress = useRef(
    new Animated.Value(initialMode === 'login' ? 0 : 1),
  ).current;

  // Login state
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);

  // Register state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [registerPassword, setRegisterPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState('member');
  const [accepted, setAccepted] = useState(false);
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [registerLoading, setRegisterLoading] = useState(false);

  const [errors, setErrors] = useState<FormErrors>({});

  const formWidth = width * 0.55;
  const welcomeWidth = width * 0.45;

  // Panel animations
  const formTranslate = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, width * 0.45],
  });

  const welcomeTranslate = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [width * 0.55, 0],
  });

  // Form visibility
  const loginOpacity = progress.interpolate({
    inputRange: [0, 0.35, 0.65, 1],
    outputRange: [1, 0, 0, 0],
  });

  const registerOpacity = progress.interpolate({
    inputRange: [0, 0.35, 0.65, 1],
    outputRange: [0, 0, 1, 1],
  });

  // Welcome text visibility
  const loginWelcomeOpacity = progress.interpolate({
    inputRange: [0, 0.35, 0.65, 1],
    outputRange: [1, 0, 0, 0],
  });

  const registerWelcomeOpacity = progress.interpolate({
    inputRange: [0, 0.35, 0.65, 1],
    outputRange: [0, 0, 1, 1],
  });

  // Clear an individual field error while typing
  const clearError = (field: keyof FormErrors) => {
    setErrors((previous) => ({
      ...previous,
      [field]: undefined,
    }));
  };

  // Switch between Login and Register
  const changeMode = (nextMode: Mode) => {
    if (animating || mode === nextMode) return;

    setAnimating(true);
    setErrors({});

    const destination = nextMode === 'login' ? 0 : 1;

    const midpointListener = progress.addListener(({ value }) => {
      if (
        (nextMode === 'register' && value >= 0.5 && mode !== 'register') ||
        (nextMode === 'login' && value <= 0.5 && mode !== 'login')
      ) {
        setMode(nextMode);
      }
    });

    Animated.timing(progress, {
      toValue: destination,
      duration: 850,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      progress.removeListener(midpointListener);

      if (finished) {
        setMode(nextMode);
      }

      setAnimating(false);
    });
  };

  // LOGIN VALIDATION
  const validateLogin = () => {
    const newErrors: FormErrors = {};

    const trimmedIdentifier = identifier.trim();

    if (!trimmedIdentifier) {
      newErrors.identifier = 'Please enter your username or email.';
    } else if (
      trimmedIdentifier.includes('@') &&
      !emailPattern.test(trimmedIdentifier)
    ) {
      newErrors.identifier = 'Please enter a valid email address.';
    }

    if (!loginPassword) {
      newErrors.loginPassword = 'Please enter your password.';
    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  };

  // Login handler
  const handleLogin = async () => {
    if (!validateLogin()) return;

    try {
      setLoginLoading(true);

      await login(identifier.trim(), loginPassword);

      router.replace('/dashboard');
    } catch (error) {
      Alert.alert(
        'Login failed',
        error instanceof Error
          ? error.message
          : 'Unable to sign in. Please try again.',
      );
    } finally {
      setLoginLoading(false);
    }
  };

  // GOOGLE SIGN-IN PLACEHOLDER
  const handleGoogleSignIn = () => {
    Alert.alert(
      'Google Sign-In',
      'Google authentication will be connected during backend integration.',
    );
  };

  // REGISTRATION VALIDATION
  const validateRegistration = () => {
    const newErrors: FormErrors = {};

    if (!name.trim()) {
      newErrors.name = 'Please enter your full name.';
    } else if (name.trim().length < 2) {
      newErrors.name = 'Name must contain at least 2 characters.';
    }

    if (!email.trim()) {
      newErrors.email = 'Please enter your email address.';
    } else if (!emailPattern.test(email.trim())) {
      newErrors.email = 'Please enter a valid email address.';
    }

    if (phone.trim()) {
      const digitsOnly = phone.replace(/\D/g, '');

      if (digitsOnly.length < 10 || digitsOnly.length > 15) {
        newErrors.phone = 'Enter a valid phone number (10–15 digits).';
      }
    }

    if (!registerPassword) {
      newErrors.registerPassword = 'Please create a password.';
    } else if (registerPassword.length < 12) {
      newErrors.registerPassword = 'Password must be at least 12 characters.';
    } else if (registerPassword.length > 128) {
      newErrors.registerPassword = 'Password cannot exceed 128 characters.';
    } else if (!/[A-Z]/.test(registerPassword)) {
      newErrors.registerPassword = 'Add at least one uppercase letter.';
    } else if (!/[a-z]/.test(registerPassword)) {
      newErrors.registerPassword = 'Add at least one lowercase letter.';
    } else if (!/[0-9]/.test(registerPassword)) {
      newErrors.registerPassword = 'Add at least one number.';
    } else if (!/[^A-Za-z0-9]/.test(registerPassword)) {
      newErrors.registerPassword = 'Add at least one special character.';
    }

    if (!confirmPassword) {
      newErrors.confirmPassword = 'Please confirm your password.';
    } else if (registerPassword !== confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match.';
    }

    if (!accepted) {
      newErrors.accepted = 'Please accept the terms and conditions.';
    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  };

  // Register handler
  const handleRegister = async () => {
    if (!validateRegistration()) return;

    try {
      setRegisterLoading(true);

      await register(
        name.trim(),
        email.trim(),
        phone.trim(),
        registerPassword,
        role,
      );

      router.push({
        pathname: '/verify-email',
        params: { email: email.trim() },
      });
    } catch (error) {
      Alert.alert(
        'Registration failed',
        error instanceof Error
          ? error.message
          : 'Unable to create your account. Please try again.',
      );
    } finally {
      setRegisterLoading(false);
    }
  };

  // WELCOME PANEL CONTENT
  const welcomeContent = (
    <View style={styles.welcomeInner}>
      <View style={styles.decorCircle} />
      <View style={styles.decorCircleSmall} />

      <Animated.View
        pointerEvents="none"
        style={[
          styles.welcomeText,
          { opacity: loginWelcomeOpacity },
        ]}
      >
        <View style={styles.accent} />
        <Text style={styles.kicker}>WELCOME TO DIGIME</Text>

        <Text style={styles.welcomeTitle}>
          Welcome Back!
        </Text>

        <Text style={styles.description}>
          Your everyday health journey continues here. Explore
          your personal health patterns and meaningful insights.
        </Text>

        <View style={styles.line} />

        <Text style={styles.footer}>
          YOUR HEALTH. YOUR RHYTHM.
        </Text>
      </Animated.View>

      <Animated.View
        pointerEvents="none"
        style={[
          styles.welcomeText,
          { opacity: registerWelcomeOpacity },
        ]}
      >
        <View style={styles.accent} />

        <Text style={styles.kicker}>
          WELCOME TO DIGIME
        </Text>

        <Text style={styles.welcomeTitle}>
          Your journey starts here.
        </Text>

        <Text style={styles.description}>
          Create your account and begin understanding your
          everyday health patterns with your personal digital twin.
        </Text>

        <View style={styles.line} />

        <Text style={styles.footer}>
          YOUR HEALTH. YOUR RHYTHM.
        </Text>
      </Animated.View>
    </View>
  );

  // LOGIN FORM
  const loginForm = (
    <Animated.View
      pointerEvents={mode === 'login' ? 'auto' : 'none'}
      style={[
        styles.formLayer,
        compact && styles.mobileFormLayer,
        { opacity: loginOpacity },
      ]}
    >
      <Text style={styles.brand}>DIGIME</Text>

      <Text style={styles.kickerForm}>
        MEMBER ACCESS
      </Text>

      <Text style={styles.heading}>
        Sign In
      </Text>

      <Text style={styles.subtitle}>
        Enter your details to access your DigiMe account.
      </Text>

      <View style={styles.fieldGroup}>
        <Text style={styles.label}>USERNAME</Text>

        <TextInput
          style={[
            styles.input,
            errors.identifier && styles.inputError,
          ]}
          placeholder="Enter your username or email"
          placeholderTextColor="#91A5A0"
          value={identifier}
          onChangeText={(value) => {
            setIdentifier(value);
            clearError('identifier');
          }}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
        />

        {!!errors.identifier && (
          <Text style={styles.errorText}>{errors.identifier}</Text>
        )}
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.label}>PASSWORD</Text>

        <View
          style={[
            styles.passwordContainer,
            errors.loginPassword && styles.inputError,
          ]}
        >
          <TextInput
            style={styles.passwordInput}
            placeholder="Enter your password"
            placeholderTextColor="#91A5A0"
            value={loginPassword}
            onChangeText={(value) => {
              setLoginPassword(value);
              clearError('loginPassword');
            }}
            secureTextEntry={!showLoginPassword}
            autoCapitalize="none"
          />

          <Pressable
            onPress={() => setShowLoginPassword(!showLoginPassword)}
          >
            <Text style={styles.showText}>
              {showLoginPassword ? 'HIDE' : 'SHOW'}
            </Text>
          </Pressable>
        </View>

        {!!errors.loginPassword && (
          <Text style={styles.errorText}>{errors.loginPassword}</Text>
        )}
      </View>

      <Pressable
        style={styles.forgotButton}
        onPress={() => router.push('/forgot-password')}
      >
        <Text style={styles.forgotText}>
          Forgot Password?
        </Text>
      </Pressable>

      <Pressable
        style={({ pressed }) => [
          styles.primaryButton,
          pressed && styles.buttonPressed,
          loginLoading && styles.buttonDisabled,
        ]}
        onPress={handleLogin}
        disabled={loginLoading}
      >
        <Text style={styles.primaryButtonText}>
          {loginLoading ? 'Signing In...' : 'Sign In'}
        </Text>
      </Pressable>

      <Pressable
        style={({ pressed }) => [
          styles.googleButton,
          pressed && styles.buttonPressed,
        ]}
        onPress={handleGoogleSignIn}
      >
        <View style={styles.googleLogo}>
          <Text style={styles.googleLogoText}>G</Text>
        </View>

        <Text style={styles.googleButtonText}>
          Continue with Google
        </Text>
      </Pressable>

      <View style={styles.switchRow}>
        <Text style={styles.accountText}>
          Don't have an account?{' '}
        </Text>

        <Pressable
          onPress={() => changeMode('register')}
          disabled={animating}
        >
          <Text style={styles.linkText}>
            Sign Up
          </Text>
        </Pressable>
      </View>

      <Text style={styles.bottomTagline}>
        PERSONAL INSIGHTS. MEANINGFUL EVERYDAY CHANGES.
      </Text>
    </Animated.View>
  );

  // REGISTER FORM
  const registerForm = (
    <Animated.View
      pointerEvents={mode === 'register' ? 'auto' : 'none'}
      style={[
        styles.formLayer,
        compact && styles.mobileFormLayer,
        { opacity: registerOpacity },
      ]}
    >
      <Text style={styles.brand}>DIGIME</Text>

      <Text style={styles.kickerForm}>
        MEMBER ACCESS
      </Text>

      <Text style={styles.heading}>
        Sign Up
      </Text>

      <Text style={styles.registerSubtitle}>
        Create your DigiMe account to get started.
      </Text>

      <View style={styles.registerFieldGroup}>
        <Text style={styles.label}>FULL NAME</Text>

        <TextInput
          style={[
            styles.registerInput,
            errors.name && styles.inputError,
          ]}
          placeholder="Enter your full name"
          placeholderTextColor="#91A5A0"
          value={name}
          onChangeText={(value) => {
            setName(value);
            clearError('name');
          }}
          autoCapitalize="words"
        />

        {!!errors.name && (
          <Text style={styles.errorText}>{errors.name}</Text>
        )}
      </View>

      <View style={styles.registerFieldGroup}>
        <Text style={styles.label}>EMAIL ADDRESS</Text>

        <TextInput
          style={[
            styles.registerInput,
            errors.email && styles.inputError,
          ]}
          placeholder="Enter your email"
          placeholderTextColor="#91A5A0"
          value={email}
          onChangeText={(value) => {
            setEmail(value);
            clearError('email');
          }}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
        />

        {!!errors.email && (
          <Text style={styles.errorText}>{errors.email}</Text>
        )}
      </View>

      <View style={styles.registerFieldGroup}>
        <Text style={styles.label}>
          PHONE NUMBER (OPTIONAL)
        </Text>

        <TextInput
          style={[
            styles.registerInput,
            errors.phone && styles.inputError,
          ]}
          placeholder="Enter your phone number"
          placeholderTextColor="#91A5A0"
          value={phone}
          onChangeText={(value) => {
            setPhone(value);
            clearError('phone');
          }}
          keyboardType="phone-pad"
        />

        {!!errors.phone && (
          <Text style={styles.errorText}>{errors.phone}</Text>
        )}
      </View>

      <View style={styles.registerFieldGroup}>
        <Text style={styles.label}>PASSWORD</Text>

        <View
          style={[
            styles.registerPasswordContainer,
            errors.registerPassword && styles.inputError,
          ]}
        >
          <TextInput
            style={styles.passwordInput}
            placeholder="Create a password"
            placeholderTextColor="#91A5A0"
            value={registerPassword}
            onChangeText={(value) => {
              setRegisterPassword(value);
              clearError('registerPassword');

              if (confirmPassword) {
                clearError('confirmPassword');
              }
            }}
            secureTextEntry={!showRegisterPassword}
            autoCapitalize="none"
            maxLength={128}
          />

          <Pressable
            onPress={() =>
              setShowRegisterPassword(!showRegisterPassword)
            }
          >
            <Text style={styles.showText}>
              {showRegisterPassword ? 'HIDE' : 'SHOW'}
            </Text>
          </Pressable>
        </View>

        {!!errors.registerPassword && (
          <Text style={styles.errorText}>
            {errors.registerPassword}
          </Text>
        )}

        <View style={styles.passwordRules}>
          {passwordRules.map((rule) => {
            const passed = rule.test(registerPassword);

            return (
              <View key={rule.label} style={styles.passwordRule}>
                <Text
                  style={[
                    styles.passwordRuleIcon,
                    passed && styles.passwordRulePassed,
                  ]}
                >
                  {passed ? '✓' : '○'}
                </Text>

                <Text
                  style={[
                    styles.passwordRuleText,
                    passed && styles.passwordRulePassed,
                  ]}
                >
                  {rule.label}
                </Text>
              </View>
            );
          })}
        </View>
      </View>

      <View style={styles.registerFieldGroup}>
        <Text style={styles.label}>CONFIRM PASSWORD</Text>

        <View
          style={[
            styles.registerPasswordContainer,
            errors.confirmPassword && styles.inputError,
          ]}
        >
          <TextInput
            style={styles.passwordInput}
            placeholder="Re-enter your password"
            placeholderTextColor="#91A5A0"
            value={confirmPassword}
            onChangeText={(value) => {
              setConfirmPassword(value);
              clearError('confirmPassword');
            }}
            secureTextEntry={!showConfirmPassword}
            autoCapitalize="none"
            maxLength={128}
          />

          <Pressable
            onPress={() =>
              setShowConfirmPassword(!showConfirmPassword)
            }
          >
            <Text style={styles.showText}>
              {showConfirmPassword ? 'HIDE' : 'SHOW'}
            </Text>
          </Pressable>
        </View>

        {!!errors.confirmPassword && (
          <Text style={styles.errorText}>
            {errors.confirmPassword}
          </Text>
        )}
      </View>

      <Text style={styles.label}>
        SELECT YOUR ROLE
      </Text>

      <View style={styles.rolesContainer}>
        {roles.map((item) => {
          const selected = role === item.value;

          return (
            <Pressable
              key={item.value}
              onPress={() => setRole(item.value)}
              style={[
                styles.roleOption,
                selected && styles.roleOptionSelected,
              ]}
            >
              <Text
                style={[
                  styles.roleText,
                  selected && styles.roleTextSelected,
                ]}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Pressable
        style={styles.termsRow}
        onPress={() => {
          setAccepted(!accepted);
          clearError('accepted');
        }}
      >
        <View
          style={[
            styles.checkbox,
            accepted && styles.checkboxSelected,
            errors.accepted && styles.checkboxError,
          ]}
        >
          {accepted && (
            <Text style={styles.checkmark}>✓</Text>
          )}
        </View>

        <Text style={styles.termsText}>
          I agree to the terms and conditions.
        </Text>
      </Pressable>

      {!!errors.accepted && (
        <Text style={styles.errorText}>{errors.accepted}</Text>
      )}

      <Pressable
        style={({ pressed }) => [
          styles.primaryButton,
          styles.registerButton,
          pressed && styles.buttonPressed,
          registerLoading && styles.buttonDisabled,
        ]}
        onPress={handleRegister}
        disabled={registerLoading}
      >
        <Text style={styles.primaryButtonText}>
          {registerLoading ? 'Creating Account...' : 'Create Account'}
        </Text>
      </Pressable>

      <View style={styles.switchRow}>
        <Text style={styles.accountText}>
          Already have an account?{' '}
        </Text>

        <Pressable
          onPress={() => changeMode('login')}
          disabled={animating}
        >
          <Text style={styles.linkText}>
            Sign In
          </Text>
        </Pressable>
      </View>

      <Text style={styles.registerTagline}>
        YOUR HEALTH. YOUR RHYTHM.
      </Text>
    </Animated.View>
  );

  // MOBILE LAYOUT
  if (compact) {
    return (
      <>
        <Stack.Screen options={{ animation: 'none' }} />

        <KeyboardAvoidingView
          style={styles.mobileScreen}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.mobileScroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.mobileWelcome}>
              {welcomeContent}
            </View>

            <View style={styles.mobileForm}>
              {mode === 'login' ? loginForm : registerForm}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </>
    );
  }

  // DESKTOP / TABLET LAYOUT
  return (
    <>
      <Stack.Screen options={{ animation: 'none' }} />

      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View
          style={[
            styles.desktopScreen,
            { minHeight: Math.max(height, 650) },
          ]}
        >
          <Animated.View
            style={[
              styles.formArea,
              {
                width: formWidth,
                transform: [{ translateX: formTranslate }],
              },
            ]}
          >
            <ScrollView
              contentContainerStyle={styles.formScroll}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View
                style={[
                  styles.formContent,
                  { minHeight: Math.max(height - 70, 760) },
                ]}
              >
                {loginForm}
                {registerForm}
              </View>
            </ScrollView>
          </Animated.View>

          <Animated.View
            style={[
              styles.welcomeArea,
              {
                width: welcomeWidth,
                transform: [{ translateX: welcomeTranslate }],
              },
            ]}
          >
            {welcomeContent}
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F3EDE0',
  },

  desktopScreen: {
    flex: 1,
    width: '100%',
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#F3EDE0',
  },

  formArea: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: '#F3EDE0',
    justifyContent: 'center',
    zIndex: 2,
  },

  formScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: 35,
  },

  formContent: {
    width: '100%',
    maxWidth: 470,
    alignSelf: 'center',
    paddingHorizontal: 48,
    position: 'relative',
    justifyContent: 'center',
  },

  formLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
  },

  // MOBILE FIX:
  // On mobile, forms must take their natural height inside ScrollView.
  mobileFormLayer: {
    position: 'relative',
    top: undefined,
    left: undefined,
    right: undefined,
    bottom: undefined,
    width: '100%',
    alignSelf: 'stretch',
    justifyContent: 'flex-start',
  },

  brand: {
    color: '#0F625D',
    fontSize: 25,
    fontWeight: '800',
    letterSpacing: 4,
    marginBottom: 25,
  },

  kickerForm: {
    color: '#0F625D',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 3,
    marginBottom: 12,
  },

  heading: {
    color: '#244541',
    fontSize: 42,
    fontWeight: '800',
    marginBottom: 10,
  },

  subtitle: {
    color: '#71837D',
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 32,
  },

  registerSubtitle: {
    color: '#71837D',
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 20,
  },

  fieldGroup: {
    marginBottom: 20,
  },

  registerFieldGroup: {
    marginBottom: 12,
  },

  label: {
    color: '#244541',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginBottom: 7,
  },

  input: {
    height: 48,
    borderBottomWidth: 1.5,
    borderBottomColor: '#B9CCC3',
    color: '#244541',
    fontSize: 14,
    paddingHorizontal: 2,
  },

  registerInput: {
    height: 38,
    borderBottomWidth: 1.5,
    borderBottomColor: '#B9CCC3',
    color: '#244541',
    fontSize: 13,
    paddingHorizontal: 2,
  },

  passwordContainer: {
    height: 48,
    borderBottomWidth: 1.5,
    borderBottomColor: '#B9CCC3',
    flexDirection: 'row',
    alignItems: 'center',
  },

  registerPasswordContainer: {
    height: 38,
    borderBottomWidth: 1.5,
    borderBottomColor: '#B9CCC3',
    flexDirection: 'row',
    alignItems: 'center',
  },

  passwordInput: {
    flex: 1,
    height: '100%',
    color: '#244541',
    fontSize: 14,
    paddingHorizontal: 2,
  },

  showText: {
    color: '#0F625D',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    padding: 8,
  },

  errorText: {
    color: '#C65B5B',
    fontSize: 10,
    marginTop: 5,
    lineHeight: 14,
  },

  inputError: {
    borderBottomColor: '#C65B5B',
  },

  passwordRules: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 9,
    columnGap: 12,
    rowGap: 5,
  },

  passwordRule: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  passwordRuleIcon: {
    color: '#91A5A0',
    fontSize: 11,
    marginRight: 4,
  },

  passwordRuleText: {
    color: '#91A5A0',
    fontSize: 9,
  },

  passwordRulePassed: {
    color: '#43856B',
  },

  forgotButton: {
    alignSelf: 'flex-end',
    marginTop: -2,
    marginBottom: 23,
  },

  forgotText: {
    color: '#0F625D',
    fontSize: 12,
    fontWeight: '700',
  },

  primaryButton: {
    height: 53,
    backgroundColor: '#0F625D',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 4,
  },

  registerButton: {
    height: 48,
  },

  primaryButtonText: {
    color: '#F3EDE0',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 1,
  },

  googleButton: {
    height: 50,
    borderWidth: 1,
    borderColor: '#B9CCC3',
    borderRadius: 4,
    marginTop: 14,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F3EDE0',
  },

  googleLogo: {
    marginRight: 12,
  },

  googleLogoText: {
    color: '#4285F4',
    fontSize: 21,
    fontWeight: '800',
  },

  googleButtonText: {
    color: '#244541',
    fontSize: 13,
    fontWeight: '700',
  },

  buttonPressed: {
    opacity: 0.82,
  },

  buttonDisabled: {
    opacity: 0.65,
  },

  switchRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 23,
  },

  accountText: {
    color: '#71837D',
    fontSize: 12,
  },

  linkText: {
    color: '#0F625D',
    fontSize: 12,
    fontWeight: '800',
  },

  bottomTagline: {
    color: '#91A5A0',
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 0.8,
    textAlign: 'center',
    marginTop: 35,
  },

  rolesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginTop: 3,
    marginBottom: 12,
  },

  roleOption: {
    paddingVertical: 7,
    paddingHorizontal: 11,
    backgroundColor: '#E5E8DC',
    borderRadius: 20,
  },

  roleOptionSelected: {
    backgroundColor: '#0F625D',
  },

  roleText: {
    color: '#45615A',
    fontSize: 10,
    fontWeight: '700',
  },

  roleTextSelected: {
    color: '#F3EDE0',
  },

  termsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },

  checkbox: {
    width: 17,
    height: 17,
    borderWidth: 1.5,
    borderColor: '#8BA69B',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 9,
  },

  checkboxSelected: {
    backgroundColor: '#0F625D',
    borderColor: '#0F625D',
  },

  checkboxError: {
    borderColor: '#C65B5B',
  },

  checkmark: {
    color: '#F3EDE0',
    fontSize: 11,
    fontWeight: '800',
  },

  termsText: {
    color: '#71837D',
    fontSize: 11,
  },

  registerTagline: {
    color: '#91A5A0',
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 1,
    textAlign: 'center',
    marginTop: 18,
  },

  welcomeArea: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: '#0F625D',
    zIndex: 3,
    justifyContent: 'center',
    overflow: 'hidden',
  },

  welcomeInner: {
    flex: 1,
    justifyContent: 'center',
    overflow: 'hidden',
  },

  welcomeText: {
    position: 'absolute',
    left: '12%',
    right: '8%',
    top: '50%',
    transform: [{ translateY: -115 }],
    maxWidth: 410,
  },

  accent: {
    width: 52,
    height: 5,
    backgroundColor: '#D5E5DF',
    borderRadius: 5,
    marginBottom: 25,
  },

  kicker: {
    color: '#D5E5DF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 3,
    marginBottom: 18,
  },

  welcomeTitle: {
    color: '#F3EDE0',
    fontSize: 38,
    lineHeight: 46,
    fontWeight: '800',
    marginBottom: 18,
  },

  description: {
    color: '#D5E5DF',
    fontSize: 14,
    lineHeight: 24,
    maxWidth: 370,
  },

  line: {
    height: 1,
    width: 65,
    backgroundColor: '#8DBBB0',
    marginTop: 32,
    marginBottom: 18,
  },

  footer: {
    color: '#D5E5DF',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 2,
  },

  decorCircle: {
    position: 'absolute',
    width: 320,
    height: 320,
    borderRadius: 160,
    borderWidth: 1,
    borderColor: 'rgba(213,229,223,0.14)',
    right: -150,
    top: -100,
  },

  decorCircleSmall: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: 95,
    borderWidth: 1,
    borderColor: 'rgba(213,229,223,0.10)',
    left: -110,
    bottom: -75,
  },

  mobileScreen: {
    flex: 1,
    backgroundColor: '#F3EDE0',
  },

  mobileScroll: {
    flexGrow: 1,
  },

  mobileWelcome: {
    minHeight: 280,
    backgroundColor: '#0F625D',
    justifyContent: 'center',
  },

  mobileForm: {
    backgroundColor: '#F3EDE0',
    paddingHorizontal: 28,
    paddingVertical: 35,
  },
});
