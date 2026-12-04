import { View, Text, StyleSheet, SafeAreaView, ScrollView, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import AntDesign from '@expo/vector-icons/AntDesign';
import Colors from '@/constants/colors';

export default function TermsScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <AntDesign name="left" size={24} color={Colors.accent} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>EULA & Community Rules</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>1. Acceptance of Terms</Text>
          <Text style={styles.text}>
            By accessing and using this application, you accept and agree to be bound by this End User License
            Agreement and our community rules for user-generated content. If you do not agree, do not access listings,
            reviews, dealer pages, or other user-generated content in the app.
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>2. Zero Tolerance for Abuse</Text>
          <Text style={styles.text}>
            We do not tolerate objectionable content or abusive users. The following are prohibited and may lead to
            content removal, account suspension, or account ejection:
          </Text>
          <View style={styles.bulletList}>
            <Text style={styles.bulletPoint}>• Harassment, threats, hate speech, or discriminatory abuse</Text>
            <Text style={styles.bulletPoint}>• Fraud, scams, impersonation, or misleading listings</Text>
            <Text style={styles.bulletPoint}>• Sexual or explicit content, violent content, or illegal content</Text>
            <Text style={styles.bulletPoint}>• Spam, repeated deceptive listings, or other manipulative behavior</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>3. Use License</Text>
          <Text style={styles.text}>
            Permission is granted to temporarily download one copy of the materials (information or software) on this
            application for personal, non-commercial transitory viewing only. This is the grant of a license, not a
            transfer of title, and under this license you may not:
          </Text>
          <View style={styles.bulletList}>
            <Text style={styles.bulletPoint}>• Modifying or copying the materials</Text>
            <Text style={styles.bulletPoint}>• Using the materials for any commercial purpose or for any public display</Text>
            <Text style={styles.bulletPoint}>• Attempting to decompile, reverse engineer, disassemble or circumvent any technological measures</Text>
            <Text style={styles.bulletPoint}>• Removing any copyright or proprietary notations from the materials</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>4. User Responsibilities</Text>
          <Text style={styles.text}>
            Users are responsible for all activity under their account. You agree to:
          </Text>
          <View style={styles.bulletList}>
            <Text style={styles.bulletPoint}>• Provide accurate and complete information during registration</Text>
            <Text style={styles.bulletPoint}>• Maintain the confidentiality of passwords and account information</Text>
            <Text style={styles.bulletPoint}>• Not create listings for illegal items</Text>
            <Text style={styles.bulletPoint}>• Not harass, abuse, or threaten other users</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>5. Listing Content</Text>
          <Text style={styles.text}>
            When creating listings, you are responsible for the accuracy of the information provided. We reserve the
            right to remove any listings that:
          </Text>
          <View style={styles.bulletList}>
            <Text style={styles.bulletPoint}>• Contain false or misleading information</Text>
            <Text style={styles.bulletPoint}>• Violate our community standards</Text>
            <Text style={styles.bulletPoint}>• Contain inappropriate images or language</Text>
            <Text style={styles.bulletPoint}>• Are for prohibited items</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>6. Reporting, Blocking, and Moderation</Text>
          <Text style={styles.text}>
            Users can report listings and block abusive users directly in the app. Blocking removes the blocked user&apos;s
            listings from the reporting user&apos;s feed immediately and sends a moderation signal for review.
          </Text>
          <Text style={styles.text}>
            We aim to review objectionable-content reports within 24 hours and will remove offending content and eject
            abusive users when warranted.
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>7. Payment & Transactions</Text>
          <Text style={styles.text}>
            This platform is for listing vehicles only. Users engage in transactions at their own risk. We are not
            responsible for any disputes between buyers and sellers. Payment processing is handled by third-party
            providers and is subject to their terms and conditions.
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>8. Limitation of Liability</Text>
          <Text style={styles.text}>
            In no event shall our company, its vendors, suppliers, or affiliates be liable to you for any damages,
            losses, or costs arising out of or connected with your use of this application.
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>9. Modifications</Text>
          <Text style={styles.text}>
            We may revise these terms of service from time to time. By using this application, you are agreeing to be
            bound by the then current version of these terms of service.
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>10. Governing Law</Text>
          <Text style={styles.text}>
            These terms and conditions are governed by and construed in accordance with the laws of the jurisdiction
            where the company is located, and you irrevocably submit to the exclusive jurisdiction of the courts in
            that location.
          </Text>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Last Updated: 17 April 2026</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: Colors.primary,
    borderBottomWidth: 1,
    borderBottomColor: Colors.cardBorder,
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: Colors.text,
    flex: 1,
    textAlign: 'center',
  },
  content: {
    flex: 1,
    padding: 16,
  },
  section: {
    marginBottom: 20,
    backgroundColor: Colors.card,
    padding: 16,
    borderRadius: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: 10,
  },
  text: {
    fontSize: 14,
    lineHeight: 20,
    color: Colors.textSecondary,
    marginBottom: 10,
  },
  bulletList: {
    marginTop: 8,
  },
  bulletPoint: {
    fontSize: 14,
    lineHeight: 20,
    color: Colors.textSecondary,
    marginBottom: 8,
    paddingLeft: 8,
  },
  footer: {
    paddingVertical: 24,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 12,
    color: Colors.textMuted,
  },
});
