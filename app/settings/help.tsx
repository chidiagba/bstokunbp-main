import { View, Text, StyleSheet, SafeAreaView, ScrollView, TouchableOpacity, Linking } from 'react-native';
import { useRouter } from 'expo-router';
import AntDesign from '@expo/vector-icons/AntDesign';
import Colors from '@/constants/colors';

interface FAQ {
  id: string;
  question: string;
  answer: string;
  expanded?: boolean;
}

export default function HelpSupportScreen() {
  const router = useRouter();

  const faqs: FAQ[] = [
    {
      id: '1',
      question: 'How do I create a listing?',
      answer:
        'To create a listing, tap the "Sell +" button in the center of the bottom navigation. Fill in the vehicle details, add photos, set a price, and publish your listing. Your listing will be visible to other users immediately.',
    },
    {
      id: '2',
      question: 'How do I contact a seller?',
      answer:
        'Click on any listing to view the vehicle details. You will see the seller\'s contact information and can message them directly through the app or contact them using the provided phone number.',
    },
    {
      id: '3',
      question: 'How do I save or favorite a car?',
      answer:
        'When viewing a listing, tap the heart icon to add it to your favorites. You can access all your saved vehicles from the Favorites tab.',
    },
    {
      id: '4',
      question: 'Is it safe to buy from this platform?',
      answer:
        'We recommend meeting in public places, verifying vehicle information, and taking the car to a mechanic for inspection before making a purchase. Never send money without seeing the vehicle first.',
    },
    {
      id: '5',
      question: 'How can I delete my listing?',
      answer:
        'Go to My Listings, tap the three-dot menu on the listing you want to delete, and select "Delete". The listing will be removed immediately.',
    },
    {
      id: '6',
      question: 'What should I include in my listing?',
      answer:
        'Include accurate vehicle details (year, make, model, mileage), condition description, price, and high-quality photos from different angles. More information helps attract serious buyers.',
    },
  ];

  const contactOptions = [
    {
      id: '1',
      title: 'Email Support',
      subtitle: 'support@autolist.com',
      icon: 'mail',
      action: () => Linking.openURL('mailto:support@autolist.com'),
    },
    {
      id: '2',
      title: 'Phone Support',
      subtitle: '+1 (555) 123-4567',
      icon: 'phone',
      action: () => Linking.openURL('tel:+15551234567'),
    },
    {
      id: '3',
      title: 'Live Chat',
      subtitle: 'Chat with us in-app',
      icon: 'message1',
      action: () => {},
    },
    {
      id: '4',
      title: 'Social Media',
      subtitle: '@autolist on Instagram',
      icon: 'instagram',
      action: () => Linking.openURL('https://instagram.com/autolist'),
    },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <AntDesign name="left" size={24} color={Colors.accent} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Help & Support</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Quick Contact Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Get in Touch</Text>
          <View style={styles.contactGrid}>
            {contactOptions.map((option) => (
              <TouchableOpacity key={option.id} style={styles.contactCardWrapper} onPress={option.action}>
                <View style={styles.contactCard}>
                  <AntDesign name={option.icon as any} size={28} color={Colors.accent} />
                  <Text style={styles.contactTitle}>{option.title}</Text>
                  <Text style={styles.contactSubtitle}>{option.subtitle}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* FAQ Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Frequently Asked Questions</Text>
          {faqs.map((faq, index) => (
            <View key={faq.id} style={[styles.faqItem, index === faqs.length - 1 && styles.lastFaqItem]}>
              <View style={styles.faqQuestion}>
                <View style={styles.questionContent}>
                  <Text style={styles.questionText}>{faq.question}</Text>
                </View>
                <AntDesign name="down" size={16} color={Colors.accent} />
              </View>
              <Text style={styles.answerText}>{faq.answer}</Text>
            </View>
          ))}
        </View>

        {/* Community Guidelines */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Resources</Text>
          <TouchableOpacity style={styles.resourceItem}>
            <AntDesign name="file-text" size={20} color={Colors.accent} style={styles.resourceIcon} />
            <View style={styles.resourceContent}>
              <Text style={styles.resourceTitle}>Community Guidelines</Text>
              <Text style={styles.resourceSubtitle}>Learn about our platform rules</Text>
            </View>
            <AntDesign name="right" size={16} color="#ccc" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.resourceItem}>
            <AntDesign name="safety-certificate" size={20} color={Colors.accent} style={styles.resourceIcon} />
            <View style={styles.resourceContent}>
              <Text style={styles.resourceTitle}>Safety Tips</Text>
              <Text style={styles.resourceSubtitle}>Stay safe when buying or selling</Text>
            </View>
            <AntDesign name="right" size={16} color="#ccc" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.resourceItem}>
            <AntDesign name="bulb" size={20} color={Colors.accent} style={styles.resourceIcon} />
            <View style={styles.resourceContent}>
              <Text style={styles.resourceTitle}>Tips for Sellers</Text>
              <Text style={styles.resourceSubtitle}>Get the best results for your listings</Text>
            </View>
            <AntDesign name="right" size={16} color="#ccc" />
          </TouchableOpacity>
        </View>

        {/* Feedback Section */}
        <View style={styles.section}>
          <TouchableOpacity style={styles.feedbackButton}>
            <AntDesign name="message" size={18} color="#fff" style={styles.feedbackIcon} />
            <Text style={styles.feedbackText}>Send Us Feedback</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>App Version 1.0.0</Text>
          <Text style={styles.footerText}>© 2026 AutoList. All rights reserved.</Text>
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
    paddingVertical: 16,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textMuted,
    paddingHorizontal: 16,
    marginBottom: 12,
    textTransform: 'uppercase',
  },
  contactGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 8,
  },
  contactCardWrapper: {
    width: '50%',
    paddingHorizontal: 8,
    marginBottom: 12,
  },
  contactCard: {
    backgroundColor: Colors.card,
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  contactTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text,
    marginTop: 8,
    textAlign: 'center',
  },
  contactSubtitle: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 4,
    textAlign: 'center',
  },
  faqItem: {
    backgroundColor: Colors.card,
    marginHorizontal: 16,
    marginBottom: 12,
    borderRadius: 8,
    padding: 16,
  },
  lastFaqItem: {
    marginBottom: 0,
  },
  faqQuestion: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  questionContent: {
    flex: 1,
    marginRight: 12,
  },
  questionText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
  },
  answerText: {
    fontSize: 13,
    lineHeight: 18,
    color: Colors.textSecondary,
  },
  resourceItem: {
    flexDirection: 'row',
    backgroundColor: Colors.card,
    marginHorizontal: 16,
    marginBottom: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  resourceIcon: {
    marginRight: 12,
  },
  resourceContent: {
    flex: 1,
  },
  resourceTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: 2,
  },
  resourceSubtitle: {
    fontSize: 12,
    color: Colors.textMuted,
  },
  feedbackButton: {
    marginHorizontal: 16,
    backgroundColor: Colors.accent,
    borderRadius: 8,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  feedbackIcon: {
    marginRight: 8,
  },
  feedbackText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.primary,
  },
  footer: {
    paddingVertical: 24,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 12,
    color: Colors.textMuted,
    marginBottom: 4,
  },
});
