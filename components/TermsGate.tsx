import { useMemo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Colors from '@/constants/colors';
import { useModeration } from '@/contexts/ModerationContext';

export default function TermsGate() {
  const router = useRouter();
  const { isHydrating, hasAcceptedTerms, acceptTerms } = useModeration();

  const visible = useMemo(() => !isHydrating && !hasAcceptedTerms, [hasAcceptedTerms, isHydrating]);

  return (
    <Modal visible={visible} animationType="fade" transparent>
      <SafeAreaView style={styles.overlay}>
        <View style={styles.card}>
          <Text style={styles.eyebrow}>Terms of Use Required</Text>
          <Text style={styles.title}>You must agree before viewing listings</Text>
          <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
            <Text style={styles.body}>
              This app contains user-generated vehicle listings and dealer reviews. By continuing, you agree to our EULA and community rules.
            </Text>
            <Text style={styles.sectionTitle}>Zero tolerance policy</Text>
            <Text style={styles.body}>
              Objectionable content, fraud, threats, harassment, hate, sexual content, impersonation, and abusive behavior are not allowed. Reported content may be removed and offending users may be blocked or ejected.
            </Text>
            <Text style={styles.sectionTitle}>Moderation and safety</Text>
            <Text style={styles.body}>
              You can hide listings, report objectionable content, and block abusive users from listing cards. Blocking removes that seller&apos;s listings from your feed immediately and sends a moderation signal for review.
            </Text>
            <Text style={styles.sectionTitle}>Enforcement</Text>
            <Text style={styles.body}>
              Reported content is queued for developer review. Objectionable content should be removed and abusive users ejected within 24 hours of review.
            </Text>
          </ScrollView>
          <Pressable style={styles.secondaryButton} onPress={() => router.push('/settings/terms')}>
            <Text style={styles.secondaryButtonText}>Read Full Terms</Text>
          </Pressable>
          <Pressable style={styles.primaryButton} onPress={acceptTerms}>
            <Text style={styles.primaryButtonText}>I Agree to the EULA and Community Rules</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: Colors.overlay,
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    maxHeight: '88%',
  },
  eyebrow: {
    color: Colors.accent,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  title: {
    color: Colors.text,
    fontSize: 24,
    fontWeight: '800',
    marginBottom: 16,
  },
  scroll: {
    marginBottom: 16,
  },
  sectionTitle: {
    color: Colors.text,
    fontSize: 15,
    fontWeight: '700',
    marginTop: 8,
    marginBottom: 6,
  },
  body: {
    color: Colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
  },
  secondaryButton: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 10,
    backgroundColor: Colors.secondary,
  },
  secondaryButtonText: {
    color: Colors.text,
    fontWeight: '700',
    fontSize: 14,
  },
  primaryButton: {
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    backgroundColor: Colors.accent,
  },
  primaryButtonText: {
    color: Colors.primary,
    fontWeight: '800',
    fontSize: 14,
    textAlign: 'center',
    paddingHorizontal: 8,
  },
});
