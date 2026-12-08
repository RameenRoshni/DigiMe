
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

export default function WelcomeScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isMobile = width < 700;

  const [showSplash, setShowSplash] = useState(true);

  // Entrance animations
  const navY = useRef(new Animated.Value(-45)).current;
  const arcY = useRef(new Animated.Value(-55)).current;
  const heroY = useRef(new Animated.Value(-45)).current;
  const buttonsY = useRef(new Animated.Value(-25)).current;
  const footerY = useRef(new Animated.Value(-20)).current;

  const navOpacity = useRef(new Animated.Value(0)).current;
  const arcOpacity = useRef(new Animated.Value(0)).current;
  const heroOpacity = useRef(new Animated.Value(0)).current;
  const buttonsOpacity = useRef(new Animated.Value(0)).current;
  const footerOpacity = useRef(new Animated.Value(0)).current;

  // Background floating animations
  const coralFloat = useRef(new Animated.Value(0)).current;
  const blueFloat = useRef(new Animated.Value(0)).current;
  const ringFloat = useRef(new Animated.Value(0)).current;
  const smallRingFloat = useRef(new Animated.Value(0)).current;

  // Health bubble floating animations
  const dnaBubbleFloat = useRef(new Animated.Value(0)).current;
  const pulseBubbleFloat = useRef(new Animated.Value(0)).current;
  const careBubbleFloat = useRef(new Animated.Value(0)).current;

  // Splash timer
  useEffect(() => {
    const timer = setTimeout(() => {
      setShowSplash(false);
    }, 2500);

    return () => clearTimeout(timer);
  }, []);

  // Staggered entrance animation
  useEffect(() => {
    if (showSplash) return;

    const animateIn = (
      position: Animated.Value,
      opacity: Animated.Value,
      delay: number,
      duration: number,
    ) =>
      Animated.parallel([
        Animated.timing(position, {
          toValue: 0,
          duration,
          delay,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration,
          delay,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
      ]);

    const entranceAnimation = Animated.parallel([
      animateIn(navY, navOpacity, 0, 750),
      animateIn(arcY, arcOpacity, 100, 950),
      animateIn(heroY, heroOpacity, 350, 850),
      animateIn(buttonsY, buttonsOpacity, 850, 800),
      animateIn(footerY, footerOpacity, 1100, 800),
    ]);

    entranceAnimation.start();

    return () => entranceAnimation.stop();
  }, [showSplash]);

  // Continuous floating animations
  useEffect(() => {
    if (showSplash) return;

    const createFloat = (
      value: Animated.Value,
      duration: number,
      delay: number,
    ) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(value, {
            toValue: 1,
            duration,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
            isInteraction: false,
          }),
          Animated.timing(value, {
            toValue: 0,
            duration,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
            isInteraction: false,
          }),
        ]),
      );

    // Background animations
    const coral = createFloat(coralFloat, 3000, 0);
    const blue = createFloat(blueFloat, 3600, 500);
    const ring = createFloat(ringFloat, 4200, 200);
    const smallRing = createFloat(smallRingFloat, 3400, 700);

    // More visible health bubble animations
    const dnaBubble = createFloat(dnaBubbleFloat, 2300, 0);
    const pulseBubble = createFloat(pulseBubbleFloat, 2800, 450);
    const careBubble = createFloat(careBubbleFloat, 2500, 900);

    coral.start();
    blue.start();
    ring.start();
    smallRing.start();

    dnaBubble.start();
    pulseBubble.start();
    careBubble.start();

    return () => {
      coral.stop();
      blue.stop();
      ring.stop();
      smallRing.stop();

      dnaBubble.stop();
      pulseBubble.stop();
      careBubble.stop();
    };
  }, [showSplash]);

  // Splash screen
  if (showSplash) {
    return (
      <View style={styles.splash}>
        <View style={styles.splashLogo}>
          <Text style={styles.splashLogoText}>D</Text>
        </View>

        <Text style={styles.splashBrand}>DigiMe</Text>

        <Text style={styles.splashTagline}>
          Your health. Your rhythm.
        </Text>

        <View style={styles.loadingTrack}>
          <View style={styles.loadingProgress} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* NAVIGATION HEADER */}
        <Animated.View
          style={[
            styles.navbar,
            {
              opacity: navOpacity,
              transform: [{ translateY: navY }],
            },
          ]}
        >
          <Pressable
            style={styles.brandContainer}
            onPress={() => router.replace('/')}
          >
            <View style={styles.logo}>
              <Text style={styles.logoText}>D</Text>
            </View>

            <Text style={styles.brandName}>DigiMe</Text>
          </Pressable>

          {!isMobile && (
            <View style={styles.navLinks}>
              <Pressable style={styles.navItem}>
                <Text style={styles.navActive}>Home</Text>
              </Pressable>

              <Pressable style={styles.navItem}>
                <Text style={styles.navText}>About</Text>
              </Pressable>

              <Pressable style={styles.navItem}>
                <Text style={styles.navText}>Insights</Text>
              </Pressable>
            </View>
          )}

          <Pressable
            style={({ pressed }) => [
              styles.navAction,
              pressed && styles.buttonPressed,
            ]}
            onPress={() => router.push('/login')}
          >
            <Text style={styles.navActionText}>Log in</Text>
            <Text style={styles.navActionArrow}>↗</Text>
          </Pressable>
        </Animated.View>

        {/* MAIN HERO PANEL */}
        <View style={styles.heroWrapper}>
          <View
            style={[
              styles.heroPanel,
              isMobile && styles.heroPanelMobile,
            ]}
          >
            {/* DECORATIVE BACKGROUND */}
            <Animated.View
              pointerEvents="none"
              style={[
                styles.decorativeLayer,
                {
                  opacity: arcOpacity,
                  transform: [{ translateY: arcY }],
                },
              ]}
            >
              <View style={styles.glowTop} />

              {/* TEAL GLOW */}
              <Animated.View
                style={[
                  styles.glowCoral,
                  {
                    transform: [
                      {
                        translateY: coralFloat.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0, -85],
                        }),
                      },
                      {
                        translateX: coralFloat.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0, 45],
                        }),
                      },
                    ],
                  },
                ]}
              />

              {/* SAGE GLOW */}
              <Animated.View
                style={[
                  styles.glowBlue,
                  {
                    transform: [
                      {
                        translateY: blueFloat.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0, 75],
                        }),
                      },
                      {
                        translateX: blueFloat.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0, -45],
                        }),
                      },
                    ],
                  },
                ]}
              />

              {/* LARGE FLOATING ORBIT */}
              <Animated.View
                style={[
                  styles.orbitLarge,
                  {
                    transform: [
                      {
                        translateY: ringFloat.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0, -45],
                        }),
                      },
                    ],
                  },
                ]}
              />

              {/* SMALL FLOATING ORBIT */}
              <Animated.View
                style={[
                  styles.orbitSmall,
                  {
                    transform: [
                      {
                        translateY: smallRingFloat.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0, 48],
                        }),
                      },
                    ],
                  },
                ]}
              />

              {/* ECG HEARTBEAT FLOATING BUBBLE */}
              <Animated.View
                style={[
                  styles.healthBubble,
                  styles.dnaBubble,
                  isMobile && styles.healthBubbleMobile,
                  {
                    transform: [
                      {
                        translateY: dnaBubbleFloat.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0, -75],
                        }),
                      },
                      {
                        translateX: dnaBubbleFloat.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0, 30],
                        }),
                      },
                      {
                        scale: dnaBubbleFloat.interpolate({
                          inputRange: [0, 0.5, 1],
                          outputRange: [1, 1.07, 1],
                        }),
                      },
                    ],
                  },
                ]}
              >
                <View style={styles.ecgWave}>
                  <View style={[styles.ecgLine, styles.ecgLineOne]} />
                  <View style={[styles.ecgLine, styles.ecgLineTwo]} />
                  <View style={[styles.ecgLine, styles.ecgLineThree]} />
                  <View style={[styles.ecgLine, styles.ecgLineFour]} />
                  <View style={[styles.ecgLine, styles.ecgLineFive]} />
                  <View style={[styles.ecgLine, styles.ecgLineSix]} />
                  <View style={[styles.ecgLine, styles.ecgLineSeven]} />
                  <View style={[styles.ecgLine, styles.ecgLineEight]} />
                </View>
              </Animated.View>

              {/* HEART FLOATING BUBBLE */}
              <Animated.View
                style={[
                  styles.healthBubble,
                  styles.pulseBubble,
                  isMobile && styles.healthBubbleMobile,
                  {
                    transform: [
                      {
                        translateY: pulseBubbleFloat.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0, 75],
                        }),
                      },
                      {
                        translateX: pulseBubbleFloat.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0, -35],
                        }),
                      },
                      {
                        scale: pulseBubbleFloat.interpolate({
                          inputRange: [0, 0.5, 1],
                          outputRange: [1, 1.08, 1],
                        }),
                      },
                    ],
                  },
                ]}
              >
                <Text
                  style={[
                    styles.healthIcon,
                    isMobile && styles.healthIconMobile,
                  ]}
                >
                  ♡
                </Text>
              </Animated.View>

              {/* STETHOSCOPE FLOATING BUBBLE */}
              <Animated.View
                style={[
                  styles.healthBubble,
                  styles.careBubble,
                  isMobile && styles.healthBubbleMobile,
                  {
                    transform: [
                      {
                        translateY: careBubbleFloat.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0, -65],
                        }),
                      },
                      {
                        translateX: careBubbleFloat.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0, 28],
                        }),
                      },
                      {
                        scale: careBubbleFloat.interpolate({
                          inputRange: [0, 0.5, 1],
                          outputRange: [1, 1.06, 1],
                        }),
                      },
                    ],
                  },
                ]}
              >
                <Text
                  style={[
                    styles.healthIcon,
                    isMobile && styles.healthIconMobile,
                  ]}
                >
                  🩺
                </Text>
              </Animated.View>

              {/* DECORATIVE RINGS */}
              <Animated.View
                style={[
                  styles.decorativeRing,
                  {
                    transform: [
                      {
                        translateY: coralFloat.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0, -45],
                        }),
                      },
                      {
                        translateX: coralFloat.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0, 28],
                        }),
                      },
                    ],
                  },
                ]}
              />

              <Animated.View
                style={[
                  styles.decorativeRingInner,
                  {
                    transform: [
                      {
                        translateY: blueFloat.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0, 38],
                        }),
                      },
                      {
                        translateX: blueFloat.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0, -22],
                        }),
                      },
                    ],
                  },
                ]}
              />

              <View style={styles.lightDotOne} />
              <View style={styles.lightDotTwo} />
              <View style={styles.lightDotThree} />
            </Animated.View>

            {/* HERO HEADING */}
            <Animated.View
              style={[
                styles.heroContent,
                {
                  opacity: heroOpacity,
                  transform: [{ translateY: heroY }],
                },
              ]}
            >
              <Text
                style={[
                  styles.heroTitle,
                  isMobile && styles.heroTitleMobile,
                ]}
              >
                Your health
                {'\n'}
                Your <Text style={styles.tealText}>rhythm</Text>
              </Text>

              <View style={styles.titleAccentLine} />
            </Animated.View>

            {/* CTA BUTTONS */}
            <Animated.View
              style={[
                styles.buttonContainer,
                isMobile && styles.buttonContainerMobile,
                {
                  opacity: buttonsOpacity,
                  transform: [{ translateY: buttonsY }],
                },
              ]}
            >
              <Pressable
                style={({ pressed }) => [
                  styles.primaryButton,
                  pressed && styles.buttonPressed,
                ]}
                onPress={() => router.push('/register')}
              >
                <Text style={styles.primaryButtonText}>
                  Get Started
                </Text>

                <Text style={styles.primaryArrow}>↗</Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.secondaryButton,
                  pressed && styles.buttonPressed,
                ]}
                onPress={() => router.push('/login')}
              >
                <Text style={styles.secondaryButtonText}>
                  Log In
                </Text>
              </Pressable>
            </Animated.View>

            {/* HERO BOTTOM TEXT */}
            <Animated.View
              style={[
                styles.heroBottom,
                {
                  opacity: footerOpacity,
                  transform: [{ translateY: footerY }],
                },
              ]}
            >
              <View style={styles.bottomLine} />

              <Text style={styles.heroBottomText}>
                A TELEHEALTH PLATFORM POWERED BY A HUMAN-CENTRIC DIGITAL TWIN
              </Text>

              <View style={styles.bottomLine} />
            </Animated.View>
          </View>
        </View>

        {/* FOOTER */}
        <Animated.View
          style={[
            styles.footer,
            {
              opacity: footerOpacity,
              transform: [{ translateY: footerY }],
            },
          ]}
        >
          <Text style={styles.footerText}>
            MADE FOR YOUR EVERYDAY WELLBEING
          </Text>

          <View style={styles.footerDot} />

          <Text style={styles.footerBrand}>
            DIGIME © 2026
          </Text>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  // COLOUR PALETTE
  // Deep Teal: #0F625D
  // Warm Beige: #F3EDE0
  // Soft Sage: #D5E5DF
  // Dark Green: #244541

  // SPLASH SCREEN

  splash: {
    flex: 1,
    backgroundColor: '#F3EDE0',
    alignItems: 'center',
    justifyContent: 'center',
  },

  splashLogo: {
    width: 82,
    height: 82,
    borderRadius: 24,
    backgroundColor: '#0F625D',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F625D',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 18,
    elevation: 7,
  },

  splashLogoText: {
    color: '#F3EDE0',
    fontSize: 48,
    fontWeight: '800',
  },

  splashBrand: {
    color: '#0F625D',
    fontSize: 35,
    fontWeight: '800',
    letterSpacing: -1.5,
    marginTop: 18,
  },

  splashTagline: {
    color: '#71857A',
    fontSize: 13,
    marginTop: 8,
    letterSpacing: 0.5,
  },

  loadingTrack: {
    width: 105,
    height: 4,
    backgroundColor: '#D5E5DF',
    borderRadius: 5,
    overflow: 'hidden',
    marginTop: 35,
  },

  loadingProgress: {
    width: '65%',
    height: 4,
    borderRadius: 5,
    backgroundColor: '#0F625D',
  },

  // MAIN PAGE

  container: {
    flex: 1,
    backgroundColor: '#F3EDE0',
  },

  scrollContent: {
    flexGrow: 1,
    paddingBottom: 0,
    backgroundColor: '#F3EDE0',
  },

  // HEADER

  navbar: {
    width: '100%',
    maxWidth: '100%',
    alignSelf: 'center',
    minHeight: 95,
    paddingHorizontal: 35,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F3EDE0',
    zIndex: 5,
  },

  brandContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },

  logo: {
    width: 43,
    height: 43,
    borderRadius: 13,
    backgroundColor: '#0F625D',
    alignItems: 'center',
    justifyContent: 'center',
  },

  logoText: {
    color: '#F3EDE0',
    fontSize: 27,
    fontWeight: '800',
  },

  brandName: {
    color: '#0F625D',
    fontSize: 23,
    fontWeight: '800',
    letterSpacing: -0.8,
  },

  navLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 35,
  },

  navItem: {
    paddingVertical: 12,
  },

  navActive: {
    color: '#0F625D',
    fontSize: 13,
    fontWeight: '800',
  },

  navText: {
    color: '#526B65',
    fontSize: 13,
    fontWeight: '500',
  },

  navAction: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#0F625D',
    borderRadius: 30,
    paddingHorizontal: 22,
    paddingVertical: 12,
    backgroundColor: '#0F625D',
    shadowColor: '#0F625D',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 6,
  },

  navActionText: {
    color: '#F3EDE0',
    fontSize: 12,
    fontWeight: '800',
  },

  navActionArrow: {
    color: '#F3EDE0',
    fontSize: 16,
    fontWeight: '800',
  },

  // HERO PANEL

  heroWrapper: {
    width: '100%',
    maxWidth: '100%',
    alignSelf: 'center',
    paddingHorizontal: 0,
    flex: 1,
  },

  heroPanel: {
    flex: 1,
    minHeight: 630,
    backgroundColor: '#F3EDE0',
    borderRadius: 0,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 30,
    paddingTop: 65,
    paddingBottom: 50,
    position: 'relative',
  },

  heroPanelMobile: {
    minHeight: 660,
    paddingHorizontal: 18,
    borderRadius: 0,
  },

  // DECORATIVE BACKGROUND

  decorativeLayer: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
  },

  glowTop: {
    position: 'absolute',
    width: 600,
    height: 400,
    borderRadius: 300,
    top: -280,
    left: '50%',
    marginLeft: -300,
    backgroundColor: '#D5E5DF',
    opacity: 0.8,
  },

  glowCoral: {
    position: 'absolute',
    width: 280,
    height: 280,
    borderRadius: 200,
    backgroundColor: '#0F625D',
    opacity: 0.10,
    top: 20,
    right: -130,
  },

  glowBlue: {
    position: 'absolute',
    width: 300,
    height: 300,
    borderRadius: 200,
    backgroundColor: '#A8C9BE',
    opacity: 0.28,
    bottom: -140,
    left: -100,
  },

  orbitLarge: {
    position: 'absolute',
    width: 560,
    height: 560,
    borderRadius: 300,
    borderWidth: 1,
    borderColor: 'rgba(15,98,93,0.12)',
    top: -260,
    left: '50%',
    marginLeft: -280,
  },

  orbitSmall: {
    position: 'absolute',
    width: 410,
    height: 410,
    borderRadius: 250,
    borderWidth: 1,
    borderColor: 'rgba(15,98,93,0.10)',
    top: -185,
    left: '50%',
    marginLeft: -205,
  },

  // FLOATING HEALTH BUBBLES

  healthBubble: {
    position: 'absolute',
    width: 115,
    height: 115,
    borderRadius: 60,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(15,98,93,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(15,98,93,0.30)',
    shadowColor: '#0F625D',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 20,
    elevation: 7,
    zIndex: 1,
  },

  healthBubbleMobile: {
    width: 78,
    height: 78,
    borderRadius: 42,
    opacity: 0.95,
  },

  dnaBubble: {
    top: '16%',
    left: '9%',
  },

  pulseBubble: {
    top: '34%',
    right: '9%',
    width: 130,
    height: 130,
    borderRadius: 70,
  },

  careBubble: {
    bottom: '12%',
    left: '17%',
    width: 95,
    height: 95,
    borderRadius: 50,
  },

  healthIcon: {
    fontSize: 36,
    color: '#0F625D',
  },

  healthIconMobile: {
    fontSize: 27,
  },

  // ECG HEARTBEAT WAVEFORM

  ecgWave: {
    width: 82,
    height: 55,
    position: 'relative',
  },

  ecgLine: {
    position: 'absolute',
    height: 3,
    backgroundColor: '#0F625D',
    borderRadius: 3,
  },

  ecgLineOne: {
    width: 12,
    left: 0,
    top: 27,
  },

  ecgLineTwo: {
    width: 15,
    left: 10,
    top: 23,
    transform: [{ rotate: '-55deg' }],
  },

  ecgLineThree: {
    width: 32,
    left: 19,
    top: 25,
    transform: [{ rotate: '72deg' }],
  },

  ecgLineFour: {
    width: 25,
    left: 38,
    top: 17,
    transform: [{ rotate: '-68deg' }],
  },

  ecgLineFive: {
    width: 20,
    left: 53,
    top: 18,
    transform: [{ rotate: '55deg' }],
  },

  ecgLineSix: {
    width: 13,
    left: 64,
    top: 27,
  },

  ecgLineSeven: {
    width: 8,
    left: 72,
    top: 27,
  },

  ecgLineEight: {
    width: 8,
    left: 76,
    top: 27,
  },

  // DECORATIVE RINGS

  decorativeRing: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 110,
    borderWidth: 1,
    borderColor: 'rgba(15,98,93,0.20)',
    top: 60,
    right: -80,
  },

  decorativeRingInner: {
    position: 'absolute',
    width: 125,
    height: 125,
    borderRadius: 80,
    borderWidth: 1,
    borderColor: 'rgba(15,98,93,0.13)',
    top: 95,
    right: -40,
  },

  lightDotOne: {
    position: 'absolute',
    width: 9,
    height: 9,
    borderRadius: 10,
    backgroundColor: '#0F625D',
    top: 115,
    left: '18%',
  },

  lightDotTwo: {
    position: 'absolute',
    width: 6,
    height: 6,
    borderRadius: 10,
    backgroundColor: '#0F625D',
    top: 205,
    right: '17%',
    opacity: 0.45,
  },

  lightDotThree: {
    position: 'absolute',
    width: 7,
    height: 7,
    borderRadius: 10,
    backgroundColor: '#0F625D',
    bottom: 110,
    left: '25%',
    opacity: 0.65,
  },

  // HERO CONTENT

  heroContent: {
    alignItems: 'center',
    zIndex: 2,
  },

  heroTitle: {
    color: '#244541',
    fontSize: 76,
    lineHeight: 86,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: -3.5,
  },

  heroTitleMobile: {
    fontSize: 48,
    lineHeight: 59,
    letterSpacing: -2,
  },

  tealText: {
    color: '#0F625D',
  },

  titleAccentLine: {
    width: 52,
    height: 4,
    backgroundColor: '#0F625D',
    borderRadius: 5,
    marginTop: 25,
  },

  // BUTTONS

  buttonContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 15,
    marginTop: 37,
    zIndex: 2,
  },

  buttonContainerMobile: {
    flexWrap: 'wrap',
  },

  primaryButton: {
    minWidth: 165,
    height: 55,
    paddingHorizontal: 24,
    borderRadius: 30,
    backgroundColor: '#0F625D',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 15,
    shadowColor: '#0F625D',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 15,
    elevation: 5,
  },

  primaryButtonText: {
    color: '#F3EDE0',
    fontSize: 14,
    fontWeight: '800',
  },

  primaryArrow: {
    color: '#F3EDE0',
    fontSize: 19,
    fontWeight: '800',
  },

  secondaryButton: {
    minWidth: 135,
    height: 55,
    paddingHorizontal: 25,
    borderRadius: 30,
    borderWidth: 1,
    borderColor: 'rgba(15,98,93,0.35)',
    backgroundColor: 'rgba(15,98,93,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  secondaryButtonText: {
    color: '#0F625D',
    fontSize: 14,
    fontWeight: '700',
  },

  buttonPressed: {
    opacity: 0.78,
    transform: [{ scale: 0.97 }],
  },

  // HERO BOTTOM TEXT

  heroBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginTop: 60,
    zIndex: 2,
    paddingHorizontal: 5,
  },

  bottomLine: {
    width: 28,
    height: 1,
    backgroundColor: 'rgba(15,98,93,0.3)',
  },

  heroBottomText: {
    color: '#526B65',
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 1.2,
    textAlign: 'center',
  },

  // FOOTER

  footer: {
    width: '100%',
    maxWidth: '100%',
    alignSelf: 'center',
    minHeight: 65,
    paddingHorizontal: 25,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 13,
    backgroundColor: '#F3EDE0',
  },

  footerText: {
    color: '#526B65',
    fontSize: 9,
    fontWeight: '600',
    letterSpacing: 1.2,
    textAlign: 'center',
  },

  footerDot: {
    width: 4,
    height: 4,
    borderRadius: 5,
    backgroundColor: '#0F625D',
  },

  footerBrand: {
    color: '#0F625D',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
});
