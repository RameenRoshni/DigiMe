
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Colors } from '../constants/colors';
import { useAuth } from '../context/AuthContext';

const healthStats = [
  { icon: '♡', label: 'Heart Rate', value: '72', unit: 'bpm' },
  { icon: '◷', label: 'Sleep', value: '7.5', unit: 'hours' },
  { icon: '↗', label: 'Daily Steps', value: '6,240', unit: 'steps' },
];

const features = [
  {
    icon: '◷',
    title: 'Health Timeline',
    description: 'Explore your health history',
  },
  {
    icon: '▤',
    title: 'Health Diary',
    description: 'Record your daily routine',
  },
  {
    icon: '✧',
    title: 'Personal Insights',
    description: 'Understand your patterns',
  },
  {
    icon: '♡',
    title: 'AI Assistant',
    description: 'Your personal health companion',
  },
];

export default function DashboardScreen() {
  const { user, logout } = useAuth();
  const { width } = useWindowDimensions();

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(18)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 750,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 750,
        useNativeDriver: true,
      }),
    ]).start();
  }, [fadeAnim, slideAnim]);

  // Identify the logged-in user's role
  const role = String(user?.role || 'member').toLowerCase();

  const isPatient = role === 'member' || role === 'patient';
  const isDoctor = role === 'doctor';
  const isSupportStaff = role === 'support_staff';

  const firstName = user?.name?.split(' ')[0] || 'there';

  const roleTitle = isPatient
    ? 'Patient'
    : isDoctor
    ? 'Doctor'
    : isSupportStaff
    ? 'Support Staff'
    : 'Care Circle';

  const welcomeMessage = isPatient
    ? `Welcome, ${firstName}!`
    : isDoctor
    ? `Welcome, Dr. ${firstName}!`
    : isSupportStaff
    ? `Welcome, ${firstName}!`
    : `Welcome, ${firstName}!`;

  const roleDescription = isPatient
    ? "Let's understand your health, one day at a time."
    : isDoctor
    ? 'Your clinical workspace is ready. Stay connected with your patients and their health journeys.'
    : isSupportStaff
    ? 'Your support workspace is ready. Help users stay connected with their health journeys.'
    : 'Stay connected and support your loved ones on their health journey.';

  const handleLogout = () => {
    logout();
    router.replace('/');
  };

  const cardWidth = (width - 56) / 2;

  return (
    <View style={styles.container}>
      <Animated.View
        style={[
          styles.animatedContent,
          {
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }],
          },
        ]}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.brand}>
                <Text style={styles.brandD}>D</Text>igiMe
              </Text>
              <Text style={styles.tagline}>
                YOUR HEALTH. YOUR RHYTHM.
              </Text>
            </View>

            <View style={styles.profileButton}>
              <Text style={styles.profileInitial}>
                {user?.name?.charAt(0)?.toUpperCase() || 'N'}
              </Text>
            </View>
          </View>

          {/* Role-based Welcome */}
          <View style={styles.greetingSection}>
            <View style={styles.roleBadge}>
              <Text style={styles.roleBadgeText}>
                {roleTitle.toUpperCase()}
              </Text>
            </View>

            <Text style={styles.greeting}>
              {welcomeMessage}
            </Text>

            <Text style={styles.subtitle}>
              {roleDescription}
            </Text>
          </View>

          {/* PATIENT DASHBOARD */}
          {isPatient && (
            <>
              {/* Stability Score */}
              <View style={styles.scoreCard}>
                <View style={styles.scoreHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.eyebrow}>
                      YOUR HEALTH OVERVIEW
                    </Text>

                    <Text style={styles.scoreTitle}>
                      Stability Score
                    </Text>

                    <Text style={styles.scoreDescription}>
                      Your routine compared with your personal baseline.
                    </Text>
                  </View>

                  <View style={styles.scoreCircle}>
                    <Text style={styles.scoreNumber}>86</Text>
                    <Text style={styles.scoreOutOf}>OUT OF 100</Text>
                  </View>
                </View>

                <View style={styles.progressBackground}>
                  <View style={styles.progressFill} />
                </View>

                <View style={styles.scoreFooter}>
                  <Text style={styles.scoreStatus}>
                    ● Demo stability status
                  </Text>
                  <Text style={styles.scoreDemo}>SAMPLE</Text>
                </View>
              </View>

              {/* Health Snapshot */}
              <View style={styles.sectionHeader}>
                <View>
                  <Text style={styles.sectionTitle}>
                    Today's Snapshot
                  </Text>
                  <Text style={styles.sectionSubtitle}>
                    Your daily health at a glance
                  </Text>
                </View>
              </View>

              <View style={styles.statsContainer}>
                {healthStats.map((item) => (
                  <View key={item.label} style={styles.statCard}>
                    <Text style={styles.statIcon}>{item.icon}</Text>
                    <Text style={styles.statValue}>{item.value}</Text>
                    <Text style={styles.statUnit}>{item.unit}</Text>
                    <Text style={styles.statLabel}>{item.label}</Text>
                  </View>
                ))}
              </View>

              {/* Personal Baseline */}
              <View style={styles.baselineCard}>
                <View style={styles.baselineIcon}>
                  <Text style={styles.baselineIconText}>◎</Text>
                </View>

                <View style={styles.baselineContent}>
                  <Text style={styles.baselineTitle}>
                    Your Personal Baseline
                  </Text>

                  <Text style={styles.baselineDescription}>
                    DigiMe learns your usual health patterns to help you
                    understand meaningful changes over time.
                  </Text>

                  <Text style={styles.baselineLink}>
                    Explore your baseline →
                  </Text>
                </View>
              </View>

              {/* Patient Features */}
              <View style={styles.sectionHeader}>
                <View>
                  <Text style={styles.sectionTitle}>
                    Explore DigiMe
                  </Text>
                  <Text style={styles.sectionSubtitle}>
                    Your personal health tools
                  </Text>
                </View>
              </View>

              <View style={styles.featuresGrid}>
                {features.map((item) => (
                  <View
                    key={item.title}
                    style={[styles.featureCard, { width: cardWidth }]}
                  >
                    <View style={styles.featureIconContainer}>
                      <Text style={styles.featureIcon}>
                        {item.icon}
                      </Text>
                    </View>

                    <Text style={styles.featureTitle}>
                      {item.title}
                    </Text>

                    <Text style={styles.featureDescription}>
                      {item.description}
                    </Text>

                    <Text style={styles.comingSoon}>
                      COMING SOON
                    </Text>
                  </View>
                ))}
              </View>
            </>
          )}

          {/* DOCTOR DASHBOARD */}
          {isDoctor && (
            <View style={styles.roleWelcomeCard}>
              <View style={styles.roleIconCircle}>
                <Text style={styles.roleIcon}>✚</Text>
              </View>

              <Text style={styles.roleCardTitle}>
                Your Doctor Workspace
              </Text>

              <Text style={styles.roleCardDescription}>
                Welcome to DigiMe's clinical workspace. Your patient
                monitoring and health overview tools will be available here.
              </Text>

              <View style={styles.roleDivider} />

              <Text style={styles.roleComingSoon}>
                PATIENT MANAGEMENT
              </Text>

              <Text style={styles.roleSmallText}>
                Patient records, health trends and monitoring tools
                will appear here after backend integration.
              </Text>
            </View>
          )}

          {/* SUPPORT STAFF DASHBOARD */}
          {isSupportStaff && (
            <View style={styles.roleWelcomeCard}>
              <View style={styles.roleIconCircle}>
                <Text style={styles.roleIcon}>✧</Text>
              </View>

              <Text style={styles.roleCardTitle}>
                Support Workspace
              </Text>

              <Text style={styles.roleCardDescription}>
                Manage support activities and help DigiMe users with
                their health monitoring experience.
              </Text>
            </View>
          )}

          {/* CARE CIRCLE DASHBOARD */}
          {!isPatient && !isDoctor && !isSupportStaff && (
            <View style={styles.roleWelcomeCard}>
              <View style={styles.roleIconCircle}>
                <Text style={styles.roleIcon}>♡</Text>
              </View>

              <Text style={styles.roleCardTitle}>
                Your Care Circle
              </Text>

              <Text style={styles.roleCardDescription}>
                Stay connected with your loved ones and support
                their health journey through DigiMe.
              </Text>
            </View>
          )}

          {/* Footer */}
          <View style={styles.footerCard}>
            <Text style={styles.footerHeading}>
              Your health. Your journey.
            </Text>

            <Text style={styles.footerDescription}>
              Small patterns can tell meaningful stories. Let DigiMe
              help you understand yours.
            </Text>
          </View>

          <Text style={styles.disclaimer}>
            Demo dashboard · All health values are sample data.
          </Text>

          {/* Logout */}
          <Pressable
            style={({ pressed }) => [
              styles.logoutButton,
              pressed && styles.pressedButton,
            ]}
            onPress={handleLogout}
          >
            <Text style={styles.logoutText}>Log Out</Text>
          </Pressable>
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },

  animatedContent: {
    flex: 1,
  },

  content: {
    paddingHorizontal: 22,
    paddingTop: 55,
    paddingBottom: 35,
  },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  brand: {
    color: Colors.primary,
    fontSize: 27,
    fontWeight: '800',
    letterSpacing: -1,
  },

  brandD: {
    fontSize: 34,
    fontWeight: '900',
  },

  tagline: {
    color: Colors.textSecondary,
    fontSize: 8,
    letterSpacing: 2,
    marginTop: 2,
  },

  profileButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: Colors.border,
  },

  profileInitial: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },

  greetingSection: {
    marginTop: 38,
    marginBottom: 24,
  },

  roleBadge: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginBottom: 13,
  },

  roleBadgeText: {
    color: Colors.primary,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.3,
  },

  greeting: {
    color: Colors.text,
    fontSize: 25,
    fontWeight: '700',
  },

  subtitle: {
    color: Colors.textSecondary,
    fontSize: 13,
    marginTop: 8,
    lineHeight: 20,
  },

  scoreCard: {
    backgroundColor: Colors.primary,
    borderRadius: 23,
    padding: 21,
    marginBottom: 31,
  },

  scoreHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },

  eyebrow: {
    color: '#DCECE7',
    fontSize: 9,
    letterSpacing: 1.5,
    fontWeight: '700',
  },

  scoreTitle: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '700',
    marginTop: 10,
  },

  scoreDescription: {
    color: '#DCECE7',
    fontSize: 11,
    lineHeight: 17,
    marginTop: 7,
    maxWidth: 185,
  },

  scoreCircle: {
    width: 83,
    height: 83,
    borderRadius: 42,
    backgroundColor: '#FFFFFF',
    borderWidth: 5,
    borderColor: '#B9D8CC',
    alignItems: 'center',
    justifyContent: 'center',
  },

  scoreNumber: {
    color: Colors.primary,
    fontSize: 28,
    fontWeight: '800',
  },

  scoreOutOf: {
    color: Colors.textSecondary,
    fontSize: 7,
    letterSpacing: 0.8,
    marginTop: -2,
  },

  progressBackground: {
    height: 6,
    backgroundColor: '#548078',
    borderRadius: 5,
    marginTop: 22,
    overflow: 'hidden',
  },

  progressFill: {
    width: '86%',
    height: '100%',
    backgroundColor: '#DCECE7',
    borderRadius: 5,
  },

  scoreFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 13,
  },

  scoreStatus: {
    color: '#E1F0E9',
    fontSize: 10,
  },

  scoreDemo: {
    color: '#DCECE7',
    fontSize: 9,
    letterSpacing: 1,
  },

  sectionHeader: {
    marginBottom: 15,
  },

  sectionTitle: {
    color: Colors.text,
    fontSize: 19,
    fontWeight: '700',
  },

  sectionSubtitle: {
    color: Colors.textSecondary,
    fontSize: 11,
    marginTop: 5,
  },

  statsContainer: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 27,
  },

  statCard: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: 17,
    padding: 13,
    minHeight: 137,
    borderWidth: 1,
    borderColor: Colors.border,
  },

  statIcon: {
    color: Colors.primary,
    fontSize: 23,
    marginBottom: 11,
  },

  statValue: {
    color: Colors.text,
    fontSize: 19,
    fontWeight: '700',
  },

  statUnit: {
    color: Colors.textSecondary,
    fontSize: 9,
    marginTop: 3,
  },

  statLabel: {
    color: Colors.primary,
    fontSize: 10,
    fontWeight: '600',
    marginTop: 10,
  },

  baselineCard: {
    backgroundColor: Colors.surface,
    borderRadius: 19,
    padding: 17,
    flexDirection: 'row',
    gap: 13,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 30,
  },

  baselineIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },

  baselineIconText: {
    color: Colors.primary,
    fontSize: 29,
  },

  baselineContent: {
    flex: 1,
  },

  baselineTitle: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: '700',
  },

  baselineDescription: {
    color: Colors.textSecondary,
    fontSize: 11,
    lineHeight: 18,
    marginTop: 7,
  },

  baselineLink: {
    color: Colors.primary,
    fontSize: 11,
    fontWeight: '700',
    marginTop: 11,
  },

  featuresGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },

  featureCard: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: 15,
    minHeight: 158,
    borderWidth: 1,
    borderColor: Colors.border,
  },

  featureIconContainer: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },

  featureIcon: {
    color: Colors.primary,
    fontSize: 23,
  },

  featureTitle: {
    color: Colors.text,
    fontSize: 13,
    fontWeight: '700',
  },

  featureDescription: {
    color: Colors.textSecondary,
    fontSize: 10,
    lineHeight: 15,
    marginTop: 5,
  },

  comingSoon: {
    color: Colors.primary,
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginTop: 10,
  },

  roleWelcomeCard: {
    backgroundColor: Colors.surface,
    borderRadius: 23,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 25,
    alignItems: 'center',
    marginTop: 5,
    marginBottom: 30,
  },

  roleIconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },

  roleIcon: {
    color: Colors.primary,
    fontSize: 34,
    fontWeight: '700',
  },

  roleCardTitle: {
    color: Colors.text,
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
  },

  roleCardDescription: {
    color: Colors.textSecondary,
    fontSize: 12,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 12,
  },

  roleDivider: {
    height: 1,
    backgroundColor: Colors.border,
    width: '100%',
    marginVertical: 22,
  },

  roleComingSoon: {
    color: Colors.primary,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
  },

  roleSmallText: {
    color: Colors.textSecondary,
    fontSize: 11,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 9,
  },

  footerCard: {
    backgroundColor: Colors.primary,
    borderRadius: 18,
    padding: 19,
    marginTop: 29,
  },

  footerHeading: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },

  footerDescription: {
    color: '#E1F0E9',
    fontSize: 11,
    lineHeight: 18,
    marginTop: 7,
  },

  disclaimer: {
    color: Colors.textSecondary,
    fontSize: 9,
    textAlign: 'center',
    marginTop: 18,
  },

  logoutButton: {
    borderWidth: 1,
    borderColor: Colors.primary,
    padding: 15,
    borderRadius: 13,
    alignItems: 'center',
    marginTop: 22,
  },

  logoutText: {
    color: Colors.primary,
    fontWeight: '700',
    fontSize: 13,
  },

  pressedButton: {
    opacity: 0.7,
  },
});
