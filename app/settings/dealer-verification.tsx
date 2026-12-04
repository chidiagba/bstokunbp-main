import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import AntDesign from '@expo/vector-icons/AntDesign';
import Colors from '@/constants/colors';
import type { DealerIdentityDocumentType } from '@/contexts/AuthContext';
import { useDealerVerification } from '@/hooks/useDealerVerification';

const DOCUMENT_OPTIONS: { value: DealerIdentityDocumentType; label: string }[] = [
  { value: 'nin', label: 'NIN' },
];

function formatStatus(status: string | null | undefined) {
  if (!status) {
    return 'Not Started';
  }

  return status
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function formatDate(value: string | null | undefined) {
  if (!value) {
    return 'Not available';
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return parsed.toLocaleString();
}

function statusColor(status: string | null | undefined) {
  switch (status) {
    case 'verified':
      return Colors.success;
    case 'requires_manual_review':
      return Colors.accent;
    case 'failed':
      return Colors.danger;
    default:
      return Colors.textMuted;
  }
}

export default function DealerVerificationScreen() {
  const router = useRouter();
  const { data, isLoading, error, verifyDealerIdentity, isVerifying } = useDealerVerification();
  const [documentType, setDocumentType] = useState<DealerIdentityDocumentType>('nin');
  const [documentNumber, setDocumentNumber] = useState('');
  const [fullName, setFullName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [cacNumber, setCacNumber] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!data?.dealer) {
      return;
    }

    setDocumentNumber(data.dealer.verificationDocumentType === 'nin' ? data.dealer.documentNumber : '');
    setFullName(data.dealer.fullLegalName);
    setBusinessName(data.dealer.businessName);
    setCacNumber(data.dealer.cacNumber);
    setDocumentType('nin');
  }, [data?.dealer]);

  const identityLabel = useMemo(() => {
    switch (documentType) {
      case 'bvn':
        return 'BVN';
      case 'drivers_license':
        return "Driver's License Number";
      case 'passport':
        return 'Passport Number';
      case 'nin':
      default:
        return 'NIN';
    }
  }, [documentType]);

  const handleVerify = async () => {
    if (!fullName.trim() || !businessName.trim()) { setFeedback('Your name and business name are required.'); return; }
    const trimmedNumber = documentNumber.trim();

    if (!trimmedNumber) {
      setFeedback(`${identityLabel} is required.`);
      return;
    }

    if ((documentType === 'nin' || documentType === 'bvn') && !/^\d{11}$/.test(trimmedNumber)) {
      setFeedback(`${identityLabel} must be exactly 11 digits.`);
      return;
    }

    if (!data?.dealer) {
      setFeedback('Complete dealer registration first before starting identity verification.');
      return;
    }

    setFeedback(null);

    try {
      const result = await verifyDealerIdentity({
        documentType,
        documentNumber: trimmedNumber,
        fullName: fullName.trim(),
        businessName: businessName.trim(),
        cacNumber: cacNumber.trim(),
        dateOfBirth: data.dealer.dateOfBirth,
        gender: data.dealer.gender,
      });

      if (result.verification.status === 'verified') {
        setFeedback('Dealer identity verified successfully.');
        return;
      }

      setFeedback(result.verification.failureReason ?? `Verification completed with status: ${formatStatus(result.verification.status)}.`);
    } catch (mutationError) {
      setFeedback(mutationError instanceof Error ? mutationError.message : 'Unable to verify dealer identity.');
    }
  };

  const latestVerification = data?.latestVerification;
  const dealer = data?.dealer;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <AntDesign name="left" size={24} color={Colors.accent} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Dealer Verification</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.heroCard}>
          <Text style={styles.heroTitle}>Verify your Nigerian dealer identity</Text>
          <Text style={styles.heroText}>
            Provide your name, NIN, and business name to verify your dealer identity. CAC registration and a physical office are optional.
          </Text>
        </View>

        {isLoading ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator color={Colors.accent} />
            <Text style={styles.loadingText}>Loading dealer verification data...</Text>
          </View>
        ) : null}

        {!isLoading && error ? (
          <View style={styles.messageCard}>
            <Text style={styles.errorText}>{error instanceof Error ? error.message : 'Unable to load verification details.'}</Text>
          </View>
        ) : null}

        {!isLoading && !dealer ? (
          <View style={styles.messageCard}>
            <Text style={styles.heroText}>
              This account does not have a dealer registration yet. Register as a dealer first, then return here to verify your identity.
            </Text>
          </View>
        ) : null}

        {dealer ? (
          <>
            <View style={styles.statusCard}>
              <View style={styles.statusHeader}>
                <Text style={styles.sectionTitle}>Current Status</Text>
                <View style={[styles.statusBadge, { borderColor: statusColor(dealer.verificationStatus) }]}>
                  <Text style={[styles.statusBadgeText, { color: statusColor(dealer.verificationStatus) }]}>
                    {formatStatus(dealer.verificationStatus)}
                  </Text>
                </View>
              </View>
              <Text style={styles.metaText}>Mode: {dealer.verificationMode ? dealer.verificationMode.toUpperCase() : 'SANDBOX'}</Text>
              <Text style={styles.metaText}>Last checked: {formatDate(dealer.verificationLastCheckedAt)}</Text>
              <Text style={styles.metaText}>Verified at: {formatDate(dealer.verificationVerifiedAt)}</Text>
              {dealer.verificationFailureReason ? (
                <Text style={styles.warningText}>{dealer.verificationFailureReason}</Text>
              ) : null}
            </View>

            <View style={styles.formCard}>
              <Text style={styles.sectionTitle}>Run Verification</Text>
              <Text style={styles.helperText}>Enter your name exactly as it appears on your NIN.</Text>

              <View style={styles.optionGrid}>
                {DOCUMENT_OPTIONS.map((option) => (
                  <TouchableOpacity
                    key={option.value}
                    style={[styles.optionButton, documentType === option.value && styles.optionButtonActive]}
                    onPress={() => setDocumentType(option.value)}
                  >
                    <Text style={[styles.optionText, documentType === option.value && styles.optionTextActive]}>{option.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.inputLabel}>Full name</Text>
              <TextInput style={styles.input} value={fullName} onChangeText={setFullName} placeholder="Name on your NIN" placeholderTextColor={Colors.textMuted} />
              <Text style={styles.inputLabel}>Business name</Text>
              <TextInput style={styles.input} value={businessName} onChangeText={setBusinessName} placeholder="Business name" placeholderTextColor={Colors.textMuted} />
              <Text style={styles.inputLabel}>CAC number (Optional)</Text>
              <TextInput style={styles.input} value={cacNumber} onChangeText={setCacNumber} placeholder="CAC registration number" placeholderTextColor={Colors.textMuted} />
              <Text style={styles.inputLabel}>{identityLabel}</Text>
              <TextInput
                value={documentNumber}
                onChangeText={setDocumentNumber}
                placeholder={`Enter ${identityLabel.toLowerCase()}`}
                placeholderTextColor={Colors.textMuted}
                style={styles.input}
                keyboardType={documentType === 'passport' || documentType === 'drivers_license' ? 'default' : 'number-pad'}
                autoCapitalize={documentType === 'passport' || documentType === 'drivers_license' ? 'characters' : 'none'}
              />

              <TouchableOpacity style={[styles.verifyButton, isVerifying && styles.verifyButtonDisabled]} onPress={handleVerify} disabled={isVerifying}>
                {isVerifying ? <ActivityIndicator color={Colors.primary} /> : <Text style={styles.verifyButtonText}>Verify Identity</Text>}
              </TouchableOpacity>

              {feedback ? (
                <Text style={[styles.feedbackText, feedback.includes('successfully') ? styles.feedbackSuccess : styles.feedbackWarning]}>{feedback}</Text>
              ) : null}
            </View>

            <View style={styles.historyCard}>
              <Text style={styles.sectionTitle}>Latest Result</Text>
              {latestVerification ? (
                <>
                  <Text style={styles.metaText}>Document: {DOCUMENT_OPTIONS.find((option) => option.value === latestVerification.documentType)?.label ?? latestVerification.documentType}</Text>
                  <Text style={styles.metaText}>Attempted: {formatDate(latestVerification.createdAt)}</Text>
                  <Text style={styles.metaText}>Provider mode: {latestVerification.mode.toUpperCase()}</Text>
                  <Text style={styles.metaText}>Matched full name: {latestVerification.matchedFullName ? 'Yes' : 'No'}</Text>
                  <Text style={styles.metaText}>Matched date of birth: {latestVerification.matchedDateOfBirth ? 'Yes' : 'No'}</Text>
                  <Text style={styles.metaText}>Matched gender: {latestVerification.matchedGender ? 'Yes' : 'No'}</Text>
                  <Text style={styles.metaText}>Provider full name: {latestVerification.verifiedFullName || 'Not returned'}</Text>
                  <Text style={styles.metaText}>Provider date of birth: {latestVerification.verifiedDateOfBirth || 'Not returned'}</Text>
                  <Text style={styles.metaText}>Provider gender: {latestVerification.verifiedGender || 'Not returned'}</Text>
                  {latestVerification.providerReference ? (
                    <Text style={styles.metaText}>Reference: {latestVerification.providerReference}</Text>
                  ) : null}
                  {latestVerification.failureReason ? (
                    <Text style={styles.warningText}>{latestVerification.failureReason}</Text>
                  ) : null}
                </>
              ) : (
                <Text style={styles.helperText}>No verification attempt has been saved yet.</Text>
              )}
            </View>
          </>
        ) : null}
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
    color: Colors.text,
    fontSize: 20,
    fontWeight: '700',
  },
  headerSpacer: {
    width: 24,
  },
  content: {
    padding: 16,
    gap: 14,
  },
  heroCard: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 16,
    padding: 16,
  },
  heroTitle: {
    color: Colors.text,
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 8,
  },
  heroText: {
    color: Colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
  },
  loadingCard: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    color: Colors.textSecondary,
    fontSize: 14,
  },
  messageCard: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 16,
    padding: 16,
  },
  statusCard: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 16,
    padding: 16,
    gap: 8,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  statusBadge: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  formCard: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  historyCard: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 16,
    padding: 16,
    gap: 8,
  },
  sectionTitle: {
    color: Colors.text,
    fontSize: 17,
    fontWeight: '700',
  },
  helperText: {
    color: Colors.textSecondary,
    fontSize: 13,
    lineHeight: 20,
  },
  optionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  optionButton: {
    minWidth: '47%',
    backgroundColor: Colors.secondary,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  optionButtonActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  optionText: {
    color: Colors.text,
    fontWeight: '600',
    fontSize: 14,
  },
  optionTextActive: {
    color: Colors.primary,
  },
  inputLabel: {
    color: Colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  input: {
    backgroundColor: Colors.inputBg,
    color: Colors.text,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 15,
  },
  verifyButton: {
    backgroundColor: Colors.accent,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
  },
  verifyButtonDisabled: {
    opacity: 0.7,
  },
  verifyButtonText: {
    color: Colors.primary,
    fontWeight: '700',
    fontSize: 15,
  },
  feedbackText: {
    fontSize: 13,
    lineHeight: 19,
  },
  feedbackSuccess: {
    color: Colors.success,
  },
  feedbackWarning: {
    color: Colors.accent,
  },
  metaText: {
    color: Colors.textSecondary,
    fontSize: 13,
    lineHeight: 20,
  },
  warningText: {
    color: Colors.accent,
    fontSize: 13,
    lineHeight: 20,
  },
  errorText: {
    color: Colors.danger,
    fontSize: 14,
    lineHeight: 20,
  },
});
