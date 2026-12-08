
import { router, Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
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

const C = {
  teal: '#0F625D',
  beige: '#F3EDE0',
  sage: '#D5E5DF',
  dark: '#244541',
  muted: '#71857A',
};

function FloatingBackground() {
  const coral = useRef(new Animated.Value(0)).current;
  const blue = useRef(new Animated.Value(0)).current;
  const ring = useRef(new Animated.Value(0)).current;
  const smallRing = useRef(new Animated.Value(0)).current;
  const dna = useRef(new Animated.Value(0)).current;
  const heart = useRef(new Animated.Value(0)).current;
  const care = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const createFloat = (value: Animated.Value, duration: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(value, {
            toValue: 1, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: true,
          }),
          Animated.timing(value, {
            toValue: 0, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: true,
          }),
        ]),
      );

    const animations = [
      createFloat(coral, 5000), createFloat(blue, 6500),
      createFloat(ring, 7500), createFloat(smallRing, 6000),
      createFloat(dna, 3900), createFloat(heart, 4700), createFloat(care, 3500),
    ];

    animations.forEach(a => a.start());
    return () => animations.forEach(a => a.stop());
  }, []);

  const move = (value: Animated.Value, distance: number) =>
    value.interpolate({ inputRange: [0, 1], outputRange: [0, distance] });

  return (
    <View pointerEvents="none" style={styles.backgroundLayer}>
      <View style={styles.glowTop} />
      <Animated.View style={[styles.glowTeal, { transform: [{ translateY: move(coral, -58) }, { translateX: move(coral, 34) }] }]} />
      <Animated.View style={[styles.glowSage, { transform: [{ translateY: move(blue, 52) }, { translateX: move(blue, -32) }] }]} />
      <Animated.View style={[styles.orbitLarge, { transform: [{ translateY: move(ring, -32) }] }]} />
      <Animated.View style={[styles.orbitSmall, { transform: [{ translateY: move(smallRing, 38) }] }]} />

      <Animated.View style={[styles.bubble, styles.dnaBubble, { transform: [{ translateY: move(dna, -55) }, { translateX: move(dna, 25) }] }]}>
        <View style={styles.ecg}>
          <View style={[styles.ecgLine, { width: 12, left: 0, top: 27 }]} />
          <View style={[styles.ecgLine, { width: 15, left: 10, top: 23, transform: [{ rotate: '-55deg' }] }]} />
          <View style={[styles.ecgLine, { width: 32, left: 19, top: 25, transform: [{ rotate: '72deg' }] }]} />
          <View style={[styles.ecgLine, { width: 25, left: 38, top: 17, transform: [{ rotate: '-68deg' }] }]} />
          <View style={[styles.ecgLine, { width: 20, left: 53, top: 18, transform: [{ rotate: '55deg' }] }]} />
          <View style={[styles.ecgLine, { width: 13, left: 64, top: 27 }]} />
        </View>
      </Animated.View>

      <Animated.View style={[styles.bubble, styles.heartBubble, { transform: [{ translateY: move(heart, 50) }, { translateX: move(heart, -28) }] }]}>
        <Text style={styles.healthIcon}>♡</Text>
      </Animated.View>

      <Animated.View style={[styles.bubble, styles.careBubble, { transform: [{ translateY: move(care, -45) }, { translateX: move(care, 22) }] }]}>
        <Text style={styles.healthIcon}>🩺</Text>
      </Animated.View>

      <Animated.View style={[styles.decorativeRing, { transform: [{ translateY: move(coral, -38) }, { translateX: move(coral, 22) }] }]} />
      <Animated.View style={[styles.decorativeRingInner, { transform: [{ translateY: move(blue, 30) }, { translateX: move(blue, -17) }] }]} />
      <View style={styles.dotOne} />
      <View style={styles.dotTwo} />
      <View style={styles.dotThree} />
    </View>
  );
}

export default function ForgotPasswordScreen() {
  const { width } = useWindowDimensions();
  const mobile = width < 700;
  const [email, setEmail] = useState('');

  const headerY = useRef(new Animated.Value(-35)).current;
  const headerOpacity = useRef(new Animated.Value(0)).current;
  const cardY = useRef(new Animated.Value(45)).current;
  const cardOpacity = useRef(new Animated.Value(0)).current;
  const footerY = useRef(new Animated.Value(25)).current;
  const footerOpacity = useRef(new Animated.Value(0)).current;
  const buttonScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(headerY, { toValue: 0, duration: 750, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(headerOpacity, { toValue: 1, duration: 750, useNativeDriver: true }),
      Animated.timing(cardY, { toValue: 0, duration: 950, delay: 180, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(cardOpacity, { toValue: 1, duration: 850, delay: 180, useNativeDriver: true }),
      Animated.timing(footerY, { toValue: 0, duration: 800, delay: 400, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(footerOpacity, { toValue: 1, duration: 800, delay: 400, useNativeDriver: true }),
    ]).start();
  }, []);

  const handleSubmit = () => {
    const cleanEmail = email.trim();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!cleanEmail) {
      Alert.alert('Email required', 'Please enter your email address.');
      return;
    }

    if (!emailPattern.test(cleanEmail)) {
      Alert.alert('Invalid email', 'Please enter a valid email address.');
      return;
    }

    Alert.alert(
      'Demo Only',
      'Your email passed frontend validation. Sending a password reset email will be implemented when the backend is connected.',
    );
  };

  const animateButton = (pressed: boolean) => {
    Animated.spring(buttonScale, {
      toValue: pressed ? 0.97 : 1, speed: 25, bounciness: 5, useNativeDriver: true,
    }).start();
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false, animation: 'fade' }} />
      <View style={styles.container}>
        <FloatingBackground />

        <KeyboardAvoidingView
          style={styles.keyboard}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {/* FIXED HEADER */}
          <Animated.View style={[styles.header, { opacity: headerOpacity, transform: [{ translateY: headerY }] }]}>
            <Pressable style={styles.brand} onPress={() => router.replace('/')}>
              <View style={styles.logo}>
                <Text style={styles.logoText}>D</Text>
              </View>
              <Text style={styles.brandName}>DigiMe</Text>
            </Pressable>
          </Animated.View>

          {/* SCROLLABLE CARD AND FOOTER */}
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={[styles.scrollContent, mobile && styles.mobileScroll]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.cardWrapper}>
              <Animated.View style={[styles.card, { opacity: cardOpacity, transform: [{ translateY: cardY }] }]}>
                <Pressable onPress={() => router.replace('/login')} style={styles.backButton}>
                  <Text style={styles.backArrow}>←</Text>
                  <Text style={styles.backText}>BACK TO SIGN IN</Text>
                </Pressable>

                <View style={styles.iconOuter}>
                  <View style={styles.iconInner}>
                    <Text style={styles.mailIcon}>✉</Text>
                  </View>
                </View>

                <Text style={styles.kicker}>ACCOUNT RECOVERY</Text>
                <Text style={styles.heading}>Forgot password?</Text>
                <Text style={styles.description}>
                  Don't worry. It happens. Enter the email address linked to your DigiMe account and we'll help you get back in.
                </Text>

                <Text style={styles.label}>EMAIL ADDRESS</Text>
                <View style={styles.inputContainer}>
                  <Text style={styles.inputIcon}>✉</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Enter your email address"
                    placeholderTextColor="#91A5A0"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    value={email}
                    onChangeText={setEmail}
                    returnKeyType="done"
                    onSubmitEditing={handleSubmit}
                  />
                </View>

                <Animated.View style={{ transform: [{ scale: buttonScale }], marginTop: 25 }}>
                  <Pressable
                    style={styles.button}
                    onPress={handleSubmit}
                    onPressIn={() => animateButton(true)}
                    onPressOut={() => animateButton(false)}
                  >
                    <Text style={styles.buttonText}>Send Reset Instructions</Text>
                    <Text style={styles.buttonArrow}>→</Text>
                  </Pressable>
                </Animated.View>

                <Pressable onPress={() => router.replace('/login')} style={styles.loginLink}>
                  <Text style={styles.loginText}>
                    Remember your password? <Text style={styles.loginHighlight}>Log in</Text>
                  </Text>
                </Pressable>
              </Animated.View>
            </View>

            <Animated.View style={[styles.footer, { opacity: footerOpacity, transform: [{ translateY: footerY }] }]}>
              <View style={styles.footerLine} />
              <Text style={styles.footerText}>YOUR HEALTH. YOUR RHYTHM.</Text>
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.beige },
  keyboard: { flex: 1 },
  backgroundLayer: { ...StyleSheet.absoluteFillObject, overflow: 'hidden' },
  glowTop: { position: 'absolute', width: 600, height: 400, borderRadius: 300, top: -280, left: '50%', marginLeft: -300, backgroundColor: C.sage, opacity: 0.8 },
  glowTeal: { position: 'absolute', width: 280, height: 280, borderRadius: 200, backgroundColor: C.teal, opacity: 0.10, top: 20, right: -130 },
  glowSage: { position: 'absolute', width: 300, height: 300, borderRadius: 200, backgroundColor: '#A8C9BE', opacity: 0.28, bottom: -140, left: -100 },
  orbitLarge: { position: 'absolute', width: 560, height: 560, borderRadius: 300, borderWidth: 1, borderColor: 'rgba(15,98,93,0.12)', top: -260, left: '50%', marginLeft: -280 },
  orbitSmall: { position: 'absolute', width: 410, height: 410, borderRadius: 250, borderWidth: 1, borderColor: 'rgba(15,98,93,0.10)', top: -185, left: '50%', marginLeft: -205 },
  bubble: { position: 'absolute', width: 115, height: 115, borderRadius: 60, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(15,98,93,0.08)', borderWidth: 1, borderColor: 'rgba(15,98,93,0.25)', shadowColor: C.teal, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.16, shadowRadius: 20, elevation: 7 },
  dnaBubble: { top: '16%', left: '9%' },
  heartBubble: { top: '34%', right: '9%', width: 130, height: 130, borderRadius: 70 },
  careBubble: { bottom: '12%', left: '17%', width: 95, height: 95, borderRadius: 50 },
  healthIcon: { fontSize: 36, color: C.teal },
  ecg: { width: 82, height: 55, position: 'relative' },
  ecgLine: { position: 'absolute', height: 3, backgroundColor: C.teal, borderRadius: 3 },
  decorativeRing: { position: 'absolute', width: 200, height: 200, borderRadius: 110, borderWidth: 1, borderColor: 'rgba(15,98,93,0.20)', top: 60, right: -80 },
  decorativeRingInner: { position: 'absolute', width: 125, height: 125, borderRadius: 80, borderWidth: 1, borderColor: 'rgba(15,98,93,0.13)', top: 95, right: -40 },
  dotOne: { position: 'absolute', width: 9, height: 9, borderRadius: 10, backgroundColor: C.teal, top: 115, left: '18%' },
  dotTwo: { position: 'absolute', width: 6, height: 6, borderRadius: 10, backgroundColor: C.teal, top: 205, right: '17%', opacity: 0.45 },
  dotThree: { position: 'absolute', width: 7, height: 7, borderRadius: 10, backgroundColor: C.teal, bottom: 110, left: '25%', opacity: 0.65 },

  header: { minHeight: 85, paddingHorizontal: 35, paddingTop: 25, justifyContent: 'flex-start', zIndex: 5, backgroundColor: C.beige },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  logo: { width: 43, height: 43, borderRadius: 13, backgroundColor: C.teal, alignItems: 'center', justifyContent: 'center' },
  logoText: { color: C.beige, fontSize: 27, fontWeight: '800' },
  brandName: { color: C.teal, fontSize: 23, fontWeight: '800', letterSpacing: -0.8 },

  scrollView: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingHorizontal: 35, paddingBottom: 24, justifyContent: 'space-between' },
  mobileScroll: { paddingHorizontal: 18 },
  cardWrapper: { width: '100%', flexGrow: 1, justifyContent: 'center', paddingVertical: 30 },
  card: { width: '100%', maxWidth: 510, alignSelf: 'center', backgroundColor: C.teal, borderWidth: 1, borderColor: 'rgba(243,237,224,0.25)', borderRadius: 25, paddingHorizontal: 42, paddingVertical: 38, shadowColor: C.dark, shadowOffset: { width: 0, height: 18 }, shadowOpacity: 0.10, shadowRadius: 30, elevation: 8 },
  backButton: { flexDirection: 'row', alignItems: 'center', marginBottom: 27 },
  backArrow: { color: C.beige, fontSize: 23, marginRight: 10 },
  backText: { color: C.sage, fontSize: 10, fontWeight: '800', letterSpacing: 1.5 },
  iconOuter: { width: 68, height: 68, borderRadius: 34, backgroundColor: 'rgba(213,229,223,0.3)', justifyContent: 'center', alignItems: 'center', marginBottom: 23 },
  iconInner: { width: 53, height: 53, borderRadius: 27, backgroundColor: C.beige, justifyContent: 'center', alignItems: 'center' },
  mailIcon: { fontSize: 26, color: C.teal, fontWeight: '800' },
  kicker: { color: C.sage, fontSize: 10, fontWeight: '800', letterSpacing: 2.5, marginBottom: 12 },
  heading: { color: C.beige, fontSize: 35, fontWeight: '800', marginBottom: 13 },
  description: { color: 'rgba(243,237,224,0.78)', fontSize: 13, lineHeight: 23, marginBottom: 25 },
  label: { color: C.beige, fontSize: 10, fontWeight: '800', letterSpacing: 1.5, marginBottom: 10 },
  inputContainer: { height: 53, flexDirection: 'row', alignItems: 'center', backgroundColor: C.beige, borderWidth: 1, borderColor: 'rgba(15,98,93,0.13)', borderRadius: 9, paddingHorizontal: 14 },
  inputIcon: { color: C.teal, fontSize: 15, marginRight: 11 },
  input: { flex: 1, height: '100%', color: C.dark, fontSize: 13 },
  button: { height: 54, backgroundColor: C.beige, borderRadius: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: C.teal, fontSize: 12, fontWeight: '800', letterSpacing: 0.5 },
  buttonArrow: { color: C.teal, fontSize: 20, marginLeft: 12 },
  loginLink: { marginTop: 22, alignItems: 'center' },
  loginText: { color: 'rgba(243,237,224,0.75)', fontSize: 11 },
  loginHighlight: { color: C.beige, fontWeight: '800' },
  footer: { alignItems: 'center', paddingTop: 12, paddingBottom: 5 },
  footerLine: { width: 48, height: 2, backgroundColor: C.teal, marginBottom: 12 },
  footerText: { color: C.muted, fontSize: 9, fontWeight: '800', letterSpacing: 2 },
});
