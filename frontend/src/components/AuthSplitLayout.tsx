
import { useFocusEffect } from 'expo-router';
import { ReactNode, useCallback } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

// Shared animation value: 0 = Login, 1 = Register
const authProgress = new Animated.Value(0);

let lastAuthMode: 'login' | 'register' | null = null;

type AuthSplitLayoutProps = {
  children: ReactNode;
  mode: 'login' | 'register';
};

export default function AuthSplitLayout({
  children,
  mode,
}: AuthSplitLayoutProps) {
  const { width, height } = useWindowDimensions();

  const compact = width < 760;

  // Animate whenever Login or Register becomes the focused screen.
  useFocusEffect(
    useCallback(() => {
      const targetValue = mode === 'login' ? 0 : 1;

      if (lastAuthMode === null) {
        authProgress.setValue(targetValue);
      } else if (lastAuthMode !== mode) {
        Animated.timing(authProgress, {
          toValue: targetValue,
          duration: 850,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }).start();
      }

      lastAuthMode = mode;
    }, [mode]),
  );

  const formTranslate = authProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, width * 0.45],
  });

  const welcomeTranslate = authProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [width * 0.55, 0],
  });

  const welcome = (
    <View style={styles.welcomeInner}>
      <View style={styles.decorCircle} />

      <View style={styles.welcomeText}>
        <View style={styles.accent} />

        <Text style={styles.kicker}>WELCOME TO DIGIME</Text>

        <Text style={styles.welcomeTitle}>
          {mode === 'login'
            ? 'Welcome Back!'
            : 'Your journey starts here.'}
        </Text>

        <Text style={styles.description}>
          {mode === 'login'
            ? 'Your everyday health journey continues here. Explore your personal health patterns and meaningful insights.'
            : 'Create your account and begin understanding your everyday health patterns with your personal digital twin.'}
        </Text>

        <View style={styles.line} />

        <Text style={styles.footer}>
          YOUR HEALTH. YOUR RHYTHM.
        </Text>
      </View>
    </View>
  );

  // Mobile / compact layout
  if (compact) {
    return (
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
            {welcome}
          </View>

          <View style={styles.mobileForm}>
            <Text style={styles.brand}>DIGIME</Text>
            <Text style={styles.kickerForm}>MEMBER ACCESS</Text>
            {children}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  // Desktop / tablet animated split layout
  const formWidth = width * 0.55;
  const welcomeWidth = width * 0.45;

  return (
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
        {/* BEIGE FORM AREA */}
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
            <View style={styles.formContent}>
              <Text style={styles.brand}>DIGIME</Text>
              <Text style={styles.kickerForm}>MEMBER ACCESS</Text>
              {children}
            </View>
          </ScrollView>
        </Animated.View>

        {/* TEAL WELCOME AREA */}
        <Animated.View
          style={[
            styles.welcomeArea,
            {
              width: welcomeWidth,
              transform: [{ translateX: welcomeTranslate }],
            },
          ]}
        >
          {welcome}

          {/* Diagonal beige edge */}
          <View
            pointerEvents="none"
            style={[
              styles.diagonalEdge,
              mode === 'login'
                ? styles.diagonalLogin
                : styles.diagonalRegister,
            ]}
          />
        </Animated.View>
      </View>
    </KeyboardAvoidingView>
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

  // FORM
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
    paddingVertical: 45,
  },

  formContent: {
    width: '100%',
    maxWidth: 470,
    alignSelf: 'center',
    paddingHorizontal: 48,
  },

  brand: {
    color: '#0F625D',
    fontSize: 25,
    fontWeight: '800',
    letterSpacing: 4,
    marginBottom: 38,
  },

  kickerForm: {
    color: '#0F625D',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 3,
    marginBottom: 12,
  },

  // WELCOME PANEL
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
    paddingHorizontal: '12%',
    overflow: 'hidden',
  },

  welcomeText: {
    maxWidth: 410,
    zIndex: 2,
  },

  accent: {
    width: 52,
    height: 5,
    backgroundColor: '#D5E5DF',
    borderRadius: 5,
    marginBottom: 30,
  },

  kicker: {
    color: '#D5E5DF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 3,
    marginBottom: 20,
  },

  welcomeTitle: {
    color: '#F3EDE0',
    fontSize: 42,
    lineHeight: 50,
    fontWeight: '800',
    marginBottom: 20,
  },

  description: {
    color: '#D5E5DF',
    fontSize: 15,
    lineHeight: 26,
    maxWidth: 370,
  },

  line: {
    height: 1,
    width: 65,
    backgroundColor: '#8DBBB0',
    marginTop: 38,
    marginBottom: 20,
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

  // DIAGONAL EDGE
  diagonalEdge: {
    position: 'absolute',
    top: -100,
    bottom: -100,
    width: 100,
    backgroundColor: '#F3EDE0',
    zIndex: 5,
  },

  diagonalLogin: {
    left: -65,
    transform: [{ rotate: '8deg' }],
  },

  diagonalRegister: {
    right: -65,
    transform: [{ rotate: '8deg' }],
  },

  // MOBILE
  mobileScreen: {
    flex: 1,
    backgroundColor: '#F3EDE0',
  },

  mobileScroll: {
    flexGrow: 1,
  },

  mobileWelcome: {
    minHeight: 300,
    backgroundColor: '#0F625D',
    justifyContent: 'center',
  },

  mobileForm: {
    backgroundColor: '#F3EDE0',
    paddingHorizontal: 28,
    paddingVertical: 40,
  },
});
