import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.0';
import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SUPPORTED_DOCUMENT_TYPES = ['nin', 'bvn', 'drivers_license', 'passport'] as const;

type SupportedDocumentType = typeof SUPPORTED_DOCUMENT_TYPES[number];

type VerificationStatus = 'pending' | 'verified' | 'failed' | 'requires_manual_review';

type VerificationRequest = {
  documentType?: string;
  documentNumber?: string;
  fullName?: string;
  businessName?: string;
  cacNumber?: string;
  dateOfBirth?: string;
  gender?: string;
  force?: boolean;
};

type DealerRow = {
  id: string;
  user_id: string;
  full_legal_name: string | null;
  business_name: string | null;
  date_of_birth: string | null;
  gender: string | null;
  bvn_or_nin: string | null;
  verification_status: string | null;
  verification_document_type: string | null;
};

type VerificationInsert = {
  dealer_id: string;
  user_id: string;
  provider: 'dojah';
  verification_mode: 'sandbox' | 'live';
  document_type: SupportedDocumentType;
  identifier_last4: string | null;
  verification_status: VerificationStatus;
  provider_reference: string | null;
  request_payload: Record<string, unknown>;
  provider_response: unknown;
  verified_full_name: string | null;
  verified_date_of_birth: string | null;
  verified_gender: 'male' | 'female' | 'other' | null;
  matched_full_name: boolean;
  matched_date_of_birth: boolean;
  matched_gender: boolean;
  failure_reason: string | null;
  updated_at: string;
};

const DOCUMENT_CONFIG: Record<SupportedDocumentType, { pathEnv: string; defaultPath: string; queryKey: string }> = {
  nin: {
    pathEnv: 'DOJAH_NIN_ENDPOINT',
    defaultPath: '/api/v1/kyc/nin',
    queryKey: 'nin',
  },
  bvn: {
    pathEnv: 'DOJAH_BVN_ENDPOINT',
    defaultPath: '/api/v1/kyc/bvn/basic',
    queryKey: 'bvn',
  },
  drivers_license: {
    pathEnv: 'DOJAH_DRIVERS_LICENSE_ENDPOINT',
    defaultPath: '/api/v1/kyc/dl',
    queryKey: 'license_number',
  },
  passport: {
    pathEnv: 'DOJAH_PASSPORT_ENDPOINT',
    defaultPath: '/api/v1/kyc/passport',
    queryKey: 'passport_number',
  },
};

function jsonResponse(status: number, payload: Record<string, unknown>) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });
}

function normalizeDocumentType(value: string | undefined): SupportedDocumentType | null {
  if (!value) {
    return null;
  }

  const normalized = value.trim().toLowerCase();
  return SUPPORTED_DOCUMENT_TYPES.includes(normalized as SupportedDocumentType)
    ? normalized as SupportedDocumentType
    : null;
}

function normalizeWhitespace(value: string) {
  return value.trim().replace(/\s+/g, ' ');
}

function normalizeName(value: string | null | undefined) {
  if (!value) {
    return '';
  }

  return normalizeWhitespace(value)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '');
}

function buildNameTokens(value: string | null | undefined) {
  return new Set(
    normalizeName(value)
      .split(' ')
      .map((part) => part.trim())
      .filter(Boolean)
  );
}

function namesMatch(left: string | null | undefined, right: string | null | undefined) {
  const leftTokens = buildNameTokens(left);
  const rightTokens = buildNameTokens(right);

  if (leftTokens.size === 0 || rightTokens.size === 0) {
    return false;
  }

  let matches = 0;
  for (const token of leftTokens) {
    if (rightTokens.has(token)) {
      matches += 1;
    }
  }

  return matches === leftTokens.size && matches === rightTokens.size;
}

function normalizeDate(value: string | null | undefined) {
  if (!value) {
    return null;
  }

  const trimmed = value.trim();
  const yyyyMmDd = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (yyyyMmDd) {
    return `${yyyyMmDd[1]}-${yyyyMmDd[2]}-${yyyyMmDd[3]}`;
  }

  const ddMmYyyy = trimmed.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
  if (ddMmYyyy) {
    return `${ddMmYyyy[3]}-${ddMmYyyy[2]}-${ddMmYyyy[1]}`;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return parsed.toISOString().slice(0, 10);
}

function normalizeGender(value: string | null | undefined): 'male' | 'female' | 'other' | null {
  if (!value) {
    return null;
  }

  const normalized = value.trim().toLowerCase();
  if (normalized.startsWith('m')) {
    return 'male';
  }
  if (normalized.startsWith('f')) {
    return 'female';
  }
  if (normalized === 'other') {
    return 'other';
  }

  return null;
}

function maskIdentifier(value: string) {
  const visible = value.slice(-4);
  return visible.padStart(value.length, '*');
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }

  return value as Record<string, unknown>;
}

function pickNestedRecord(payload: unknown): Record<string, unknown> {
  const root = asRecord(payload);
  if (!root) {
    return {};
  }

  for (const key of ['entity', 'data', 'result', 'response']) {
    const nested = asRecord(root[key]);
    if (nested) {
      return nested;
    }
  }

  return root;
}

function pickFirstString(record: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' && value.trim()) {
      return value.trim();
    }
  }

  return null;
}

function buildVerifiedFullName(record: Record<string, unknown>) {
  const direct = pickFirstString(record, ['full_name', 'fullname', 'name']);
  if (direct) {
    return direct;
  }

  const firstName = pickFirstString(record, ['first_name', 'firstname', 'firstName']);
  const middleName = pickFirstString(record, ['middle_name', 'middlename', 'middleName']);
  const lastName = pickFirstString(record, ['last_name', 'lastname', 'lastName', 'surname']);
  const parts = [firstName, middleName, lastName].filter(Boolean);

  return parts.length > 0 ? parts.join(' ') : null;
}

function pickProviderReference(payload: unknown, record: Record<string, unknown>) {
  const root = asRecord(payload);

  return pickFirstString(record, ['reference_id', 'referenceId', 'transaction_reference', 'transaction_reference_id'])
    ?? (root ? pickFirstString(root, ['reference_id', 'referenceId', 'transaction_reference', 'transaction_reference_id']) : null);
}

function pickFailureReason(payload: unknown, responseStatus: number) {
  const root = asRecord(payload);
  if (!root) {
    return responseStatus >= 400 ? 'Verification provider returned an unreadable response.' : null;
  }

  const message = pickFirstString(root, ['message', 'error', 'detail', 'description'])
    ?? pickFirstString(pickNestedRecord(payload), ['message', 'error', 'detail', 'description']);

  if (message) {
    return message;
  }

  return responseStatus >= 400 ? 'Verification provider request failed.' : null;
}

function payloadSignalsSuccess(payload: unknown, responseStatus: number) {
  if (responseStatus < 200 || responseStatus >= 300) {
    return false;
  }

  const root = asRecord(payload);
  if (!root) {
    return false;
  }

  const explicitError = root.error;
  if (explicitError === true) {
    return false;
  }

  const statusText = pickFirstString(root, ['status', 'verification_status']);
  if (statusText && /fail|error|invalid/i.test(statusText)) {
    return false;
  }

  return true;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed' });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const dojahApiKey = Deno.env.get('DOJAH_API_KEY') ?? '';
  const dojahAppId = Deno.env.get('DOJAH_APP_ID') ?? '';
  const dojahBaseUrl = Deno.env.get('DOJAH_BASE_URL') ?? 'https://api.dojah.io';
  const dojahMode = (Deno.env.get('DOJAH_MODE') ?? 'sandbox').trim().toLowerCase() === 'live' ? 'live' : 'sandbox';

  if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceRoleKey || !dojahApiKey || !dojahAppId) {
    return jsonResponse(500, { error: 'Missing required function secrets.' });
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return jsonResponse(401, { error: 'Missing Authorization header.' });
  }

  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: {
      headers: {
        Authorization: authHeader,
      },
    },
  });

  const {
    data: { user },
    error: authError,
  } = await userClient.auth.getUser();

  if (authError || !user) {
    return jsonResponse(401, { error: 'Invalid auth token.' });
  }

  let body: VerificationRequest;

  try {
    body = await req.json();
  } catch {
    return jsonResponse(400, { error: 'Request body must be valid JSON.' });
  }

  const documentType = normalizeDocumentType(body.documentType);
  if (documentType !== 'nin') {
    return jsonResponse(400, { error: 'NIN is required for dealer verification.' });
  }

  const documentNumber = body.documentNumber?.trim();
  if (!documentNumber || !/^\d{11}$/.test(documentNumber)) {
    return jsonResponse(400, { error: 'NIN must be exactly 11 digits.' });
  }

  const adminClient = createClient(supabaseUrl, supabaseServiceRoleKey);
  const { data: dealer, error: dealerError } = await adminClient
    .from('dealers')
    .select('id, user_id, full_legal_name, business_name, date_of_birth, gender, bvn_or_nin, verification_status, verification_document_type')
    .eq('user_id', user.id)
    .maybeSingle();

  if (dealerError) {
    return jsonResponse(500, { error: dealerError.message });
  }

  if (!dealer) {
    return jsonResponse(404, { error: 'Dealer registration was not found for this account.' });
  }

  const dealerRow = dealer as DealerRow;
  const fullName = body.fullName?.trim()
    || dealerRow.full_legal_name
    || (typeof user.user_metadata?.full_name === 'string' ? user.user_metadata.full_name.trim() : '');
  const businessName = body.businessName?.trim() || dealerRow.business_name?.trim();
  if (!fullName || !businessName) return jsonResponse(400, { error: 'Name and business name are required.' });
  const dateOfBirth = normalizeDate(body.dateOfBirth?.trim() || dealerRow.date_of_birth || '');
  const gender = normalizeGender(body.gender?.trim() || dealerRow.gender || '');
  const documentConfig = DOCUMENT_CONFIG[documentType];
  const endpointPath = Deno.env.get(documentConfig.pathEnv) ?? documentConfig.defaultPath;
  const endpointUrl = new URL(endpointPath, dojahBaseUrl);
  endpointUrl.searchParams.set(documentConfig.queryKey, documentNumber);

  const providerResponse = await fetch(endpointUrl.toString(), {
    method: 'GET',
    headers: {
      Authorization: dojahApiKey,
      AppId: dojahAppId,
      'Content-Type': 'application/json',
    },
  });

  const providerText = await providerResponse.text();
  let providerPayload: unknown = null;

  try {
    providerPayload = providerText ? JSON.parse(providerText) : null;
  } catch {
    providerPayload = { raw: providerText };
  }

  const providerRecord = pickNestedRecord(providerPayload);
  const providerFullName = buildVerifiedFullName(providerRecord);
  const providerDateOfBirth = normalizeDate(
    pickFirstString(providerRecord, ['date_of_birth', 'dob', 'birth_date', 'dateOfBirth'])
  );
  const providerGender = normalizeGender(
    pickFirstString(providerRecord, ['gender', 'sex'])
  );
  const matchedFullName = namesMatch(fullName, providerFullName);
  const matchedDateOfBirth = Boolean(dateOfBirth && providerDateOfBirth && dateOfBirth === providerDateOfBirth);
  const matchedGender = Boolean(gender && providerGender && gender === providerGender);
  const providerReference = pickProviderReference(providerPayload, providerRecord);
  const providerSucceeded = payloadSignalsSuccess(providerPayload, providerResponse.status);

  let verificationStatus: VerificationStatus = 'failed';
  let failureReason = pickFailureReason(providerPayload, providerResponse.status);

  if (providerSucceeded && matchedFullName && (!dateOfBirth || matchedDateOfBirth)) {
    verificationStatus = dojahMode === 'live' ? 'verified' : 'requires_manual_review';
    failureReason = dojahMode === 'live' ? null : 'Sandbox checks cannot verify a real dealer. Repeat verification in live mode.';
  } else if (providerSucceeded && (providerFullName || providerDateOfBirth || providerGender)) {
    verificationStatus = 'requires_manual_review';
    failureReason = failureReason ?? 'Provider returned identity data but it did not fully match the dealer registration.';
  }

  const now = new Date().toISOString();
  const verificationRecord: VerificationInsert = {
    dealer_id: dealerRow.id,
    user_id: dealerRow.user_id,
    provider: 'dojah',
    verification_mode: dojahMode,
    document_type: documentType,
    identifier_last4: documentNumber.length >= 4 ? documentNumber.slice(-4) : documentNumber,
    verification_status: verificationStatus,
    provider_reference: providerReference,
    request_payload: {
      documentType,
      identifierMask: maskIdentifier(documentNumber),
      claimedFullName: fullName,
      claimedDateOfBirth: dateOfBirth,
      claimedGender: gender,
    },
    provider_response: providerPayload,
    verified_full_name: providerFullName,
    verified_date_of_birth: providerDateOfBirth,
    verified_gender: providerGender,
    matched_full_name: matchedFullName,
    matched_date_of_birth: matchedDateOfBirth,
    matched_gender: matchedGender,
    failure_reason: failureReason,
    updated_at: now,
  };

  const { data: insertedVerification, error: insertError } = await adminClient
    .from('dealer_verifications')
    .insert(verificationRecord)
    .select('id')
    .single();

  if (insertError) {
    return jsonResponse(500, { error: insertError.message });
  }

  const { error: dealerUpdateError } = await adminClient
    .from('dealers')
    .update({
      full_legal_name: fullName,
      business_name: businessName,
      ...(body.cacNumber !== undefined ? { cac_registration_number: body.cacNumber.trim() || null } : {}),
      bvn_or_nin: documentNumber,
      verification_status: verificationStatus,
      verification_document_type: documentType,
      verification_mode: dojahMode,
      verification_reference_id: providerReference ?? insertedVerification.id,
      verification_last_checked_at: now,
      verification_verified_at: verificationStatus === 'verified' ? now : null,
      verification_failure_reason: failureReason,
    })
    .eq('id', dealerRow.id);

  if (dealerUpdateError) {
    return jsonResponse(500, { error: dealerUpdateError.message });
  }

  return jsonResponse(200, {
    success: verificationStatus === 'verified',
    verification: {
      status: verificationStatus,
      mode: dojahMode,
      documentType,
      providerReference,
      matchedFullName,
      matchedDateOfBirth,
      matchedGender,
      verifiedFullName: providerFullName,
      verifiedDateOfBirth: providerDateOfBirth,
      verifiedGender: providerGender,
      failureReason,
      checkedAt: now,
    },
  });
});