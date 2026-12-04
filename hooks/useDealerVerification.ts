import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { DealerIdentityDocumentType } from '@/contexts/AuthContext';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';

type DealerVerificationStatus = 'pending' | 'verified' | 'failed' | 'requires_manual_review';

type DealerRow = {
  id: string;
  full_legal_name: string | null;
  business_name: string | null;
  cac_registration_number: string | null;
  bvn_or_nin: string | null;
  date_of_birth: string | null;
  gender: string | null;
  verification_status: DealerVerificationStatus | null;
  verification_document_type: DealerIdentityDocumentType | null;
  verification_mode: 'sandbox' | 'live' | null;
  verification_last_checked_at: string | null;
  verification_verified_at: string | null;
  verification_failure_reason: string | null;
};

type VerificationRow = {
  id: string;
  document_type: DealerIdentityDocumentType;
  verification_status: DealerVerificationStatus;
  verification_mode: 'sandbox' | 'live';
  provider_reference: string | null;
  verified_full_name: string | null;
  verified_date_of_birth: string | null;
  verified_gender: string | null;
  matched_full_name: boolean;
  matched_date_of_birth: boolean;
  matched_gender: boolean;
  failure_reason: string | null;
  created_at: string;
};

export type DealerVerificationSnapshot = {
  dealer: {
    id: string;
    fullLegalName: string;
    businessName: string;
    cacNumber: string;
    documentNumber: string;
    dateOfBirth: string;
    gender: string;
    verificationStatus: DealerVerificationStatus | null;
    verificationDocumentType: DealerIdentityDocumentType | null;
    verificationMode: 'sandbox' | 'live' | null;
    verificationLastCheckedAt: string | null;
    verificationVerifiedAt: string | null;
    verificationFailureReason: string | null;
  } | null;
  latestVerification: {
    id: string;
    documentType: DealerIdentityDocumentType;
    status: DealerVerificationStatus;
    mode: 'sandbox' | 'live';
    providerReference: string | null;
    verifiedFullName: string | null;
    verifiedDateOfBirth: string | null;
    verifiedGender: string | null;
    matchedFullName: boolean;
    matchedDateOfBirth: boolean;
    matchedGender: boolean;
    failureReason: string | null;
    createdAt: string;
  } | null;
};

type VerifyDealerIdentityInput = {
  documentType: DealerIdentityDocumentType;
  documentNumber: string;
  fullName?: string;
  businessName?: string;
  cacNumber?: string;
  dateOfBirth?: string;
  gender?: string;
  force?: boolean;
};

async function readFunctionError(error: unknown) {
  if (error && typeof error === 'object' && 'context' in error) {
    const context = (error as { context?: Response }).context;
    if (context && typeof context.json === 'function') {
      try {
        const payload = await context.json() as { error?: string };
        if (typeof payload?.error === 'string') {
          return payload.error;
        }
      } catch {
        // Fall back to the generic error message.
      }
    }
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return 'Unable to verify dealer identity right now.';
}

function mapSnapshot(dealer: DealerRow | null, latestVerification: VerificationRow | null): DealerVerificationSnapshot {
  return {
    dealer: dealer
      ? {
          id: dealer.id,
          fullLegalName: dealer.full_legal_name ?? '',
          businessName: dealer.business_name ?? '',
          cacNumber: dealer.cac_registration_number ?? '',
          documentNumber: dealer.bvn_or_nin ?? '',
          dateOfBirth: dealer.date_of_birth ?? '',
          gender: dealer.gender ?? '',
          verificationStatus: dealer.verification_status,
          verificationDocumentType: dealer.verification_document_type,
          verificationMode: dealer.verification_mode,
          verificationLastCheckedAt: dealer.verification_last_checked_at,
          verificationVerifiedAt: dealer.verification_verified_at,
          verificationFailureReason: dealer.verification_failure_reason,
        }
      : null,
    latestVerification: latestVerification
      ? {
          id: latestVerification.id,
          documentType: latestVerification.document_type,
          status: latestVerification.verification_status,
          mode: latestVerification.verification_mode,
          providerReference: latestVerification.provider_reference,
          verifiedFullName: latestVerification.verified_full_name,
          verifiedDateOfBirth: latestVerification.verified_date_of_birth,
          verifiedGender: latestVerification.verified_gender,
          matchedFullName: latestVerification.matched_full_name,
          matchedDateOfBirth: latestVerification.matched_date_of_birth,
          matchedGender: latestVerification.matched_gender,
          failureReason: latestVerification.failure_reason,
          createdAt: latestVerification.created_at,
        }
      : null,
  };
}

export function useDealerVerification() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const snapshotQuery = useQuery({
    queryKey: ['dealer-verification', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async (): Promise<DealerVerificationSnapshot> => {
      if (!user?.id) {
        throw new Error('You need to sign in first.');
      }

      const [{ data: dealer, error: dealerError }, { data: latestVerification, error: verificationError }] = await Promise.all([
        supabase
          .from('dealers')
          .select('id, full_legal_name, business_name, cac_registration_number, bvn_or_nin, date_of_birth, gender, verification_status, verification_document_type, verification_mode, verification_last_checked_at, verification_verified_at, verification_failure_reason')
          .eq('user_id', user.id)
          .maybeSingle(),
        supabase
          .from('dealer_verifications')
          .select('id, document_type, verification_status, verification_mode, provider_reference, verified_full_name, verified_date_of_birth, verified_gender, matched_full_name, matched_date_of_birth, matched_gender, failure_reason, created_at')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);

      if (dealerError) {
        throw new Error(dealerError.message);
      }

      if (verificationError) {
        throw new Error(verificationError.message);
      }

      return mapSnapshot(dealer as DealerRow | null, latestVerification as VerificationRow | null);
    },
  });

  const verifyMutation = useMutation({
    mutationFn: async (input: VerifyDealerIdentityInput) => {
      const { data, error } = await supabase.functions.invoke('verify-dealer-identity', {
        body: {
          documentType: input.documentType,
          documentNumber: input.documentNumber,
          fullName: input.fullName,
          businessName: input.businessName,
          cacNumber: input.cacNumber,
          dateOfBirth: input.dateOfBirth,
          gender: input.gender,
          force: input.force,
        },
      });

      if (error) {
        throw new Error(await readFunctionError(error));
      }

      await queryClient.invalidateQueries({ queryKey: ['dealer-verification', user?.id] });
      await queryClient.invalidateQueries({ queryKey: ['vehicles'] });
      return data as {
        success: boolean;
        verification: {
          status: DealerVerificationStatus;
          mode: 'sandbox' | 'live';
          documentType: DealerIdentityDocumentType;
          failureReason?: string | null;
        };
      };
    },
  });

  return {
    ...snapshotQuery,
    verifyDealerIdentity: verifyMutation.mutateAsync,
    isVerifying: verifyMutation.isPending,
  };
}
