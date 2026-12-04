import { sendPinEmail, isValidEmailPin } from '@/lib/emailPin';
import { normalizePhone } from '@/lib/phone';
import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import createContextHook from '@nkzw/create-context-hook';
import { createClient, type Session, type User } from '@supabase/supabase-js';
import { AppState, Linking, Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import { extractSupabaseSessionFromUrl, getSupabaseEmailRedirectUrl, supabase, supabaseAnonKey, supabaseUrl } from '@/lib/supabase';

const FAVORITES_TABLE_CANDIDATES = ['favorites', 'saved_vehicles', 'saved_listings', 'wishlist', 'bookmarks', 'user_favorites'];
const IMAGE_BUCKET_FALLBACKS = ['vehicle-images', 'listing-media', 'listing-images', 'media'];
const VIDEO_BUCKET_FALLBACKS = ['vehicle-videos', 'listing-media', 'listing-videos', 'media'];
const DEALER_DOCUMENT_BUCKET = 'dealer-documents';
const LOCAL_KEYS_TO_CLEAR = [
  'naija_auto_favorites',
  'naija_auto_my_listings',
  'naija_auto_reviews',
  'bstokunbo_terms_accepted_v1',
  'bstokunbo_blocked_users_v1',
  'bstokunbo_hidden_listings_v1',
];

type ProfileRow = {
  id: string;
  full_name: string;
  avatar_url?: string | null;
  phone?: string | null;
  bio?: string | null;
  state?: string | null;
  city?: string | null;
};

export type AuthProfile = {
  id: string;
  fullName: string;
  avatarUrl?: string | null;
  phone?: string | null;
  bio?: string | null;
  state?: string | null;
  city?: string | null;
};

type SignUpPayload = {
  fullName: string;
  email: string;
  password: string;
  phoneNumber?: string;
  accountType?: 'individual' | 'dealer';
  dealerRegistration?: DealerRegistrationPayload;
};

export type DealerType = 'individual_dealer' | 'registered_company';
export type Gender = 'male' | 'female' | 'other';
export type DealerIdentityDocumentType = 'nin' | 'bvn' | 'drivers_license' | 'passport';

export type DealerRegistrationPayload = {
  fullLegalName: string;
  phoneNumber: string;
  emailAddress: string;
  businessName: string;
  dealerType: DealerType;
  identityDocumentType: DealerIdentityDocumentType;
  identityNumber: string;
  dateOfBirth: string;
  gender: Gender;
  address: string;
  state: string;
  city: string;
  selfieImageUri: string;
  cacRegistrationNumber?: string;
  businessAddressProofUri: string;
  carLotPhotoUri: string;
  utilityBillUri: string;
  bankAccountName: string;
  bankAccountNumber: string;
};

type AuthResult = {
  success: boolean;
  message?: string;
  requiresEmailConfirmation?: boolean;
  requiresPasswordReset?: boolean;
  email?: string;
};

type AccountDeletionResult = {
  success: boolean;
  message?: string;
};

type ListingMediaRow = {
  image_urls?: string[] | null;
  video_urls?: string[] | null;
};

function base64ToArrayBuffer(base64: string) {
  if (typeof globalThis.atob !== 'function') {
    throw new Error('Base64 decoder unavailable in runtime.');
  }

  const binaryString = globalThis.atob(base64);
  const length = binaryString.length;
  const bytes = new Uint8Array(length);

  for (let i = 0; i < length; i += 1) {
    bytes[i] = binaryString.charCodeAt(i);
  }

  return bytes.buffer;
}

function buildConfirmationMessage(email: string) {
  return `Account created. We sent a verification PIN to ${email}. Enter that PIN to confirm your email, then sign in with your password.`;
}

function buildRateLimitMessage(email: string) {
  return `A confirmation email was already requested for ${email}. Wait about a minute before requesting another one, then use Resend Email if needed.`;
}

async function triggerWelcomeEmail(accessToken: string) {
  try {
    const response = await fetch(`${supabaseUrl}/functions/v1/send-welcome-email`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
    });

    return response.ok;
  } catch {
    // Welcome email is best-effort and should not block sign-in.
    return false;
  }
}


function buildDealerMetadata(registration?: DealerRegistrationPayload) {
  if (!registration) {
    return {};
  }

  return {
    dealer_full_legal_name: registration.fullLegalName,
    dealer_phone_number: registration.phoneNumber,
    dealer_email_address: registration.emailAddress,
    dealer_business_name: registration.businessName,
    dealer_type: registration.dealerType,
    dealer_identity_document_type: registration.identityDocumentType,
    dealer_identity_number: registration.identityNumber,
    dealer_date_of_birth: registration.dateOfBirth || null,
    dealer_gender: registration.gender,
    dealer_address: registration.address,
    dealer_state: registration.state,
    dealer_city: registration.city,
    dealer_cac_registration_number: registration.cacRegistrationNumber ?? null,
    dealer_bank_account_name: registration.bankAccountName,
    dealer_bank_account_number: registration.bankAccountNumber,
  };
}

function dealerRegistrationFromMetadata(user: User): DealerRegistrationPayload | null {
  const metadata = user.user_metadata ?? {};

  if (metadata.account_type !== 'dealer' && metadata.is_dealer !== true) {
    return null;
  }

  const businessName = typeof metadata.dealer_business_name === 'string' ? metadata.dealer_business_name : '';

  if (!businessName) {
    return null;
  }

  return {
    fullLegalName: typeof metadata.dealer_full_legal_name === 'string' ? metadata.dealer_full_legal_name : '',
    phoneNumber: typeof metadata.dealer_phone_number === 'string' ? metadata.dealer_phone_number : '',
    emailAddress: typeof metadata.dealer_email_address === 'string' ? metadata.dealer_email_address : user.email ?? '',
    businessName,
    dealerType: metadata.dealer_type === 'registered_company' ? 'registered_company' : 'individual_dealer',
    identityDocumentType:
      metadata.dealer_identity_document_type === 'bvn'
      || metadata.dealer_identity_document_type === 'drivers_license'
      || metadata.dealer_identity_document_type === 'passport'
        ? metadata.dealer_identity_document_type
        : 'nin',
    identityNumber: typeof metadata.dealer_identity_number === 'string' ? metadata.dealer_identity_number : '',
    dateOfBirth: typeof metadata.dealer_date_of_birth === 'string' ? metadata.dealer_date_of_birth : '',
    gender: metadata.dealer_gender === 'female' || metadata.dealer_gender === 'other' ? metadata.dealer_gender : 'male',
    address: typeof metadata.dealer_address === 'string' ? metadata.dealer_address : '',
    state: typeof metadata.dealer_state === 'string' ? metadata.dealer_state : '',
    city: typeof metadata.dealer_city === 'string' ? metadata.dealer_city : '',
    selfieImageUri: typeof metadata.dealer_selfie_image_url === 'string' ? metadata.dealer_selfie_image_url : '',
    cacRegistrationNumber: typeof metadata.dealer_cac_registration_number === 'string' ? metadata.dealer_cac_registration_number : '',
    businessAddressProofUri: typeof metadata.dealer_business_address_proof_url === 'string' ? metadata.dealer_business_address_proof_url : '',
    carLotPhotoUri: typeof metadata.dealer_car_lot_photo_url === 'string' ? metadata.dealer_car_lot_photo_url : '',
    utilityBillUri: typeof metadata.dealer_utility_bill_url === 'string' ? metadata.dealer_utility_bill_url : '',
    bankAccountName: typeof metadata.dealer_bank_account_name === 'string' ? metadata.dealer_bank_account_name : '',
    bankAccountNumber: typeof metadata.dealer_bank_account_number === 'string' ? metadata.dealer_bank_account_number : '',
  };
}

async function uploadDealerDocument(userId: string, uri: string, field: string) {
  if (!uri || uri.startsWith('http://') || uri.startsWith('https://')) {
    return uri;
  }

  const fileExtMatch = uri.match(/\.([a-zA-Z0-9]+)(?:\?|$)/);
  const extension = fileExtMatch?.[1] ?? 'jpg';
  const mimeType = `image/${extension === 'jpg' ? 'jpeg' : extension}`;
  const fileName = `${userId}/${field}/${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;
  const base64File = await FileSystem.readAsStringAsync(uri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  const fileBuffer = base64ToArrayBuffer(base64File);

  const { error } = await supabase.storage
    .from(DEALER_DOCUMENT_BUCKET)
    .upload(fileName, fileBuffer, {
      contentType: mimeType,
      upsert: false,
    });

  if (error) {
    throw new Error(`Dealer document upload failed: ${error.message}`);
  }

  return `${DEALER_DOCUMENT_BUCKET}/${fileName}`;
}

async function upsertDealerRegistration(user: User, registration: DealerRegistrationPayload) {
  const [
    selfieImageUrl,
    businessAddressProofUrl,
    carLotPhotoUrl,
    utilityBillUrl,
  ] = await Promise.all([
    uploadDealerDocument(user.id, registration.selfieImageUri, 'selfie'),
    uploadDealerDocument(user.id, registration.businessAddressProofUri, 'business-address-proof'),
    uploadDealerDocument(user.id, registration.carLotPhotoUri, 'car-lot-photo'),
    uploadDealerDocument(user.id, registration.utilityBillUri, 'utility-bill'),
  ]);

  await supabase
    .from('profiles')
    .upsert(
      {
        id: user.id,
        full_name: registration.fullLegalName,
        phone: normalizePhone(registration.phoneNumber) || null,
        state: registration.state,
        city: registration.city,
      },
      { onConflict: 'id' }
    );

  const { error } = await supabase
    .from('dealers')
    .upsert(
      {
        user_id: user.id,
        business_name: registration.businessName,
        phone: normalizePhone(registration.phoneNumber) || null,
        full_legal_name: registration.fullLegalName,
        email: registration.emailAddress,
        dealer_type: registration.dealerType,
        bvn_or_nin: registration.identityNumber,
        verification_document_type: registration.identityDocumentType,
        date_of_birth: registration.dateOfBirth || null,
        gender: registration.gender,
        address: registration.address,
        state: registration.state,
        city: registration.city,
        selfie_image_url: selfieImageUrl || null,
        cac_registration_number: registration.cacRegistrationNumber || null,
        business_address_proof_url: businessAddressProofUrl || null,
        car_lot_photo_url: carLotPhotoUrl || null,
        utility_bill_url: utilityBillUrl || null,
        bank_account_name: registration.bankAccountName,
        bank_account_number: registration.bankAccountNumber,
      },
      { onConflict: 'user_id' }
    );

  if (error) {
    throw new Error(error.message);
  }
}

function normalizeProfile(row: ProfileRow): AuthProfile {
  return {
    id: row.id,
    fullName: row.full_name,
    avatarUrl: row.avatar_url ?? null,
    phone: row.phone ?? null,
    bio: row.bio ?? null,
    state: row.state ?? null,
    city: row.city ?? null,
  };
}

function fallbackProfile(user: User): AuthProfile {
  const derivedName = typeof user.user_metadata?.full_name === 'string' && user.user_metadata.full_name.trim().length > 0
    ? user.user_metadata.full_name.trim()
    : user.email?.split('@')[0] ?? 'User';

  return {
    id: user.id,
    fullName: derivedName,
    avatarUrl: typeof user.user_metadata?.avatar_url === 'string' ? user.user_metadata.avatar_url : null,
    phone: normalizePhone(user.phone || (typeof user.user_metadata?.phone_number === 'string' ? user.user_metadata.phone_number : '')) || null,
    bio: null,
    state: null,
    city: null,
  };
}

function extractStoragePath(publicUrl: string, bucket: string) {
  const marker = `/storage/v1/object/public/${bucket}/`;
  const markerIndex = publicUrl.indexOf(marker);

  if (markerIndex < 0) {
    return null;
  }

  return publicUrl.slice(markerIndex + marker.length).split('?')[0] || null;
}

async function detectFavoritesTable() {
  for (const table of FAVORITES_TABLE_CANDIDATES) {
    const checkListing = await supabase.from(table).select('listing_id').limit(1);

    if (!checkListing.error) {
      return table;
    }

    if ((checkListing.error.message || '').includes('Could not find the table')) {
      continue;
    }

    const checkVehicle = await supabase.from(table).select('vehicle_id').limit(1);
    if (!checkVehicle.error) {
      return table;
    }
  }

  return null;
}

async function removeStoredMedia(rows: ListingMediaRow[]) {
  const groupedPaths = new Map<string, Set<string>>();

  for (const row of rows) {
    for (const url of row.image_urls ?? []) {
      for (const bucket of IMAGE_BUCKET_FALLBACKS) {
        const path = extractStoragePath(url, bucket);

        if (!path) {
          continue;
        }

        if (!groupedPaths.has(bucket)) {
          groupedPaths.set(bucket, new Set<string>());
        }

        groupedPaths.get(bucket)?.add(path);
      }
    }

    for (const url of row.video_urls ?? []) {
      for (const bucket of VIDEO_BUCKET_FALLBACKS) {
        const path = extractStoragePath(url, bucket);

        if (!path) {
          continue;
        }

        if (!groupedPaths.has(bucket)) {
          groupedPaths.set(bucket, new Set<string>());
        }

        groupedPaths.get(bucket)?.add(path);
      }
    }
  }

  await Promise.all(
    Array.from(groupedPaths.entries()).map(async ([bucket, paths]) => {
      try {
        await supabase.storage.from(bucket).remove(Array.from(paths));
      } catch {
        // Storage cleanup is best-effort.
      }
    })
  );
}

async function tryDeleteAuthUser() {
  const { data: sessionResult } = await supabase.auth.getSession();
  const accessToken = sessionResult.session?.access_token;

  if (accessToken) {
    try {
      const response = await fetch(`${supabaseUrl}/functions/v1/delete-account`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        return true;
      }
    } catch {
      // Fall through to RPC attempts.
    }
  }

  for (const rpcName of ['delete_user_account', 'delete_my_account']) {
    try {
      const { error } = await supabase.rpc(rpcName);
      if (!error) {
        return true;
      }
    } catch {
      // Try the next backend path.
    }
  }

  return false;
}

async function deleteAccountData(userId: string) {
  const [{ data: listingRows }, favoritesTable] = await Promise.all([
    supabase
      .from('listings')
      .select('image_urls, video_urls')
      .eq('user_id', userId),
    detectFavoritesTable(),
  ]);

  await removeStoredMedia((listingRows ?? []) as ListingMediaRow[]);

  const tableDeletes: PromiseLike<unknown>[] = [
    supabase.from('reviews').delete().eq('reviewer_id', userId),
    supabase.from('listings').delete().eq('user_id', userId),
    supabase.from('dealers').delete().eq('user_id', userId),
    supabase.from('profiles').delete().eq('id', userId),
    supabase.from('blocked_users').delete().eq('user_id', userId),
    supabase.from('blocked_users').delete().eq('blocked_user_id', userId),
    supabase.from('content_reports').delete().eq('reporter_user_id', userId),
    supabase.from('content_reports').delete().eq('reported_user_id', userId),
    supabase.from('terms_acceptances').delete().eq('user_id', userId),
  ];

  if (favoritesTable) {
    tableDeletes.push(supabase.from(favoritesTable).delete().eq('user_id', userId));
  }

  await Promise.allSettled(tableDeletes);
  await AsyncStorage.multiRemove(LOCAL_KEYS_TO_CLEAR);
}

export const [AuthProvider, useAuth] = createContextHook(() => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<AuthProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') supabase.auth.startAutoRefresh();
      else supabase.auth.stopAutoRefresh();
    });
    supabase.auth.startAutoRefresh();
    return () => {
      subscription.remove();
      supabase.auth.stopAutoRefresh();
    };
  }, []);

  const maybeTriggerWelcomeEmail = useCallback(async (activeSession: Session | null) => {
    if (
      !activeSession?.access_token
      || !activeSession.user
      || !activeSession.user.email_confirmed_at
      || activeSession.user.app_metadata?.welcome_email_sent === true
    ) {
      return;
    }

    await triggerWelcomeEmail(activeSession.access_token);
  }, []);

  const syncProfile = useCallback(async (activeUser: User | null) => {
    if (!activeUser) {
      setProfile(null);
      return null;
    }

    const fallback = fallbackProfile(activeUser);
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', activeUser.id)
      .maybeSingle();

    if (!error && data) {
      const normalized = normalizeProfile(data as ProfileRow);
      // Signup creates the profile before email confirmation. Fill its mobile
      // number from registration metadata once the user has a session.
      if (!normalized.phone && fallback.phone) {
        const { data: updated, error: phoneError } = await supabase
          .from('profiles')
          .update({ phone: fallback.phone })
          .eq('id', activeUser.id)
          .is('phone', null)
          .select('phone')
          .maybeSingle();
        if (!phoneError && updated) normalized.phone = updated.phone;
      }
      setProfile(normalized);
      const dealerRegistration = dealerRegistrationFromMetadata(activeUser);
      if (dealerRegistration) {
        try {
          const existing = await supabase.from('dealers').select('id').eq('user_id', activeUser.id).maybeSingle();
          if (!existing.error && !existing.data) await upsertDealerRegistration(activeUser, dealerRegistration);
        } catch {
          // Dealer registration sync is retried after PIN verification when document files are available.
        }
      }
      return normalized;
    }

    const { data: upserted, error: upsertError } = await supabase
      .from('profiles')
      .upsert(
        {
          id: activeUser.id,
          full_name: fallback.fullName,
          avatar_url: fallback.avatarUrl,
          phone: fallback.phone,
          bio: fallback.bio,
          state: fallback.state,
          city: fallback.city,
        },
        { onConflict: 'id' }
      )
      .select('*')
      .single();

    if (!upsertError && upserted) {
      const normalized = normalizeProfile(upserted as ProfileRow);
      setProfile(normalized);
      const dealerRegistration = dealerRegistrationFromMetadata(activeUser);
      if (dealerRegistration) {
        try {
          const existing = await supabase.from('dealers').select('id').eq('user_id', activeUser.id).maybeSingle();
          if (!existing.error && !existing.data) await upsertDealerRegistration(activeUser, dealerRegistration);
        } catch {
          // Dealer registration sync is retried after PIN verification when document files are available.
        }
      }
      return normalized;
    }

    setProfile(fallback);
    return fallback;
  }, []);

  useEffect(() => {
    let isMounted = true;

    const hydrateAuth = async (nextSession: Session | null) => {
      if (!isMounted) {
        return;
      }

      setSession(nextSession);
      setUser(nextSession?.user ?? null);

      try {
        await syncProfile(nextSession?.user ?? null);
        await maybeTriggerWelcomeEmail(nextSession);
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    supabase.auth.getSession().then(({ data }) => {
      void hydrateAuth(data.session);
    });

    const { data: authSubscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setIsLoading(true);
      void hydrateAuth(nextSession);
    });

    return () => {
      isMounted = false;
      authSubscription.subscription.unsubscribe();
    };
  }, [maybeTriggerWelcomeEmail, syncProfile]);

  useEffect(() => {
    if (Platform.OS === 'web') {
      return;
    }

    let isMounted = true;

    const hydrateSessionFromUrl = async (url: string | null) => {
      if (!url) {
        return;
      }

      const sessionTokens = extractSupabaseSessionFromUrl(url);

      if (!sessionTokens) {
        return;
      }

      setIsLoading(true);

      const { error } = await supabase.auth.setSession({
        access_token: sessionTokens.accessToken,
        refresh_token: sessionTokens.refreshToken,
      });

      if (error && isMounted) {
        setIsLoading(false);
      }
    };

    void Linking.getInitialURL().then((url) => {
      void hydrateSessionFromUrl(url);
    });

    const subscription = Linking.addEventListener('url', ({ url }) => {
      void hydrateSessionFromUrl(url);
    });

    return () => {
      isMounted = false;
      subscription.remove();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    const normalizedEmail = email.trim().toLowerCase();
    const { data, error } = await supabase.auth.signInWithPassword({ email: normalizedEmail, password });

    if (error) {
      if (/email not confirmed/i.test(error.message)) {
        return {
          success: false,
          message: `Confirm ${normalizedEmail} from the email we sent, then sign in again.`,
          requiresEmailConfirmation: true,
          email: normalizedEmail,
        };
      }

      return { success: false, message: error.message };
    }

    setSession(data.session ?? null);
    setUser(data.user ?? null);
    await syncProfile(data.user ?? null);
    await maybeTriggerWelcomeEmail(data.session ?? null);

    return { success: true };
  }, [maybeTriggerWelcomeEmail, syncProfile]);

  const signUp = useCallback(async ({ fullName, email, password, phoneNumber = '', accountType = 'individual', dealerRegistration }: SignUpPayload): Promise<AuthResult> => {
    const normalizedPhone = normalizePhone(phoneNumber);
    if (accountType === 'individual' && !normalizedPhone) {
      return {
        success: false,
        message: phoneNumber.trim() ? 'Enter a valid mobile number, for example 08012345678.' : 'Mobile number is required to register.',
      };
    }
    const normalizedEmail = email.trim().toLowerCase();
    const emailRedirectTo = getSupabaseEmailRedirectUrl();
    const { data, error } = await supabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: {
        ...(emailRedirectTo ? { emailRedirectTo } : {}),
        data: {
          full_name: fullName,
          account_type: accountType,
          is_dealer: accountType === 'dealer',
          ...(accountType === 'individual' ? { phone_number: normalizedPhone } : {}),
          ...buildDealerMetadata(dealerRegistration),
        },
      },
    });

    if (error) {
      if (/rate limit/i.test(error.message)) {
        // Only retry delivery for an existing unconfirmed account. A fresh
        // signup may have been rejected before its password/metadata were saved.
        const confirmationClient = createClient(supabaseUrl, supabaseAnonKey, {
          auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        });
        const { error: signInError } = await confirmationClient.auth.signInWithPassword({ email: normalizedEmail, password });
        const pinResult = signInError?.code === 'email_not_confirmed'
          ? await sendPinEmail(normalizedEmail, 'signup', fullName.trim(), false)
          : { ok: false as const };
        return {
          success: pinResult.ok,
          message: pinResult.ok ? buildConfirmationMessage(normalizedEmail) : buildRateLimitMessage(normalizedEmail),
          requiresEmailConfirmation: true,
          email: normalizedEmail,
        };
      }

      return { success: false, message: error.message };
    }

    if (data.session && data.user) {
      setSession(data.session);
      setUser(data.user);
      if (accountType === 'dealer' && dealerRegistration) {
        try {
          await upsertDealerRegistration(data.user, dealerRegistration);
        } catch (registrationError) {
          return {
            success: false,
            message: registrationError instanceof Error ? registrationError.message : 'Dealer registration could not be saved.',
          };
        }
      }
      await syncProfile(data.user);
      await maybeTriggerWelcomeEmail(data.session);
      return { success: true };
    }

    // Email confirmation required — send the PIN via SendGrid for reliable delivery.
    const pinResult = await sendPinEmail(normalizedEmail, 'signup', fullName.trim());
    if (!pinResult.ok) {
      return {
        success: false,
        message: pinResult.error,
        requiresEmailConfirmation: true,
        email: normalizedEmail,
      };
    }

    return {
      success: true,
      message: buildConfirmationMessage(normalizedEmail),
      requiresEmailConfirmation: true,
      email: normalizedEmail,
    };
  }, [maybeTriggerWelcomeEmail, syncProfile]);

  const resendConfirmationEmail = useCallback(async (email: string): Promise<AuthResult> => {
    const normalizedEmail = email.trim().toLowerCase();

    // Send via our edge function (SendGrid) for reliable delivery.
    // The edge function calls generateLink with magiclink OTP for signup flow.
    const pinResult = await sendPinEmail(normalizedEmail, 'signup');

    if (!pinResult.ok) {
      return {
        success: false,
        message: pinResult.error,
        requiresEmailConfirmation: true,
        email: normalizedEmail,
      };
    }

    return {
      success: true,
      message: `A new verification PIN was sent to ${normalizedEmail}. Enter it to confirm your email.`,
      requiresEmailConfirmation: true,
      email: normalizedEmail,
    };
  }, []);

  const verifyEmailPin = useCallback(async (email: string, pin: string, dealerRegistration?: DealerRegistrationPayload): Promise<AuthResult> => {
    const normalizedEmail = email.trim().toLowerCase();
    const sanitizedPin = pin.trim();

    if (!isValidEmailPin(sanitizedPin)) {
      return {
        success: false,
        message: 'Enter the 6- to 8-digit PIN from your email.',
        requiresEmailConfirmation: true,
        email: normalizedEmail,
      };
    }

    // Email accepts both signup and magic-link OTPs, including native resend codes.
    const { data, error } = await supabase.auth.verifyOtp({
      email: normalizedEmail,
      token: sanitizedPin,
      type: 'email',
    });

    if (error) {
      return {
        success: false,
        message: error.message,
        requiresEmailConfirmation: true,
        email: normalizedEmail,
      };
    }

    if (data.session && data.user) {
      setSession(data.session);
      setUser(data.user);
      const metadataRegistration = dealerRegistrationFromMetadata(data.user);
      if (dealerRegistration || metadataRegistration) {
        try {
          await upsertDealerRegistration(data.user, dealerRegistration ?? metadataRegistration as DealerRegistrationPayload);
        } catch (registrationError) {
          return {
            success: false,
            message: registrationError instanceof Error ? registrationError.message : 'Dealer registration could not be saved.',
            email: normalizedEmail,
          };
        }
      }
      await syncProfile(data.user);
      await maybeTriggerWelcomeEmail(data.session);
      return { success: true };
    }

    return {
      success: false,
      message: 'PIN was verified but no active session was returned. Please sign in.',
      email: normalizedEmail,
    };
  }, [maybeTriggerWelcomeEmail, syncProfile]);

  const resetPassword = useCallback(async (email: string): Promise<AuthResult> => {
    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return { success: false, message: 'Enter a valid email address.' };
    }

    // Send the password-reset PIN via SendGrid. Recovery OTP is separate from signup OTP.
    const pinResult = await sendPinEmail(normalizedEmail, 'recovery');

    if (!pinResult.ok) {
      return {
        success: false,
        message: pinResult.error,
        requiresPasswordReset: true,
        email: normalizedEmail,
      };
    }

    // Always return success to avoid leaking whether the email is registered.
    return {
      success: true,
      message: `If ${normalizedEmail} is registered, you will receive a verification PIN to reset your password. Check your inbox.`,
      requiresPasswordReset: true,
      email: normalizedEmail,
    };
  }, []);

  const verifyPasswordResetPin = useCallback(async (email: string, pin: string, newPassword: string): Promise<AuthResult> => {
    const normalizedEmail = email.trim().toLowerCase();
    const sanitizedPin = pin.trim();

    if (!isValidEmailPin(sanitizedPin)) {
      return {
        success: false,
        message: 'Enter the 6- to 8-digit PIN from your email.',
        requiresPasswordReset: true,
        email: normalizedEmail,
      };
    }

    if (!newPassword || newPassword.length < 8) {
      return {
        success: false,
        message: 'New password must be at least 8 characters.',
        requiresPasswordReset: true,
        email: normalizedEmail,
      };
    }

    // Verify the recovery OTP — this creates a temporary session scoped for password update.
    const { data, error } = await supabase.auth.verifyOtp({
      email: normalizedEmail,
      token: sanitizedPin,
      type: 'recovery',
    });

    if (error) {
      return {
        success: false,
        message: error.message,
        requiresPasswordReset: true,
        email: normalizedEmail,
      };
    }

    if (!data.session) {
      return {
        success: false,
        message: 'PIN verified but no session returned. Please try again.',
        requiresPasswordReset: true,
        email: normalizedEmail,
      };
    }

    // Update the password while the recovery session is active.
    const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });

    if (updateError) {
      return {
        success: false,
        message: updateError.message,
        requiresPasswordReset: true,
        email: normalizedEmail,
      };
    }

    setSession(data.session);
    setUser(data.user);
    await syncProfile(data.user ?? null);

    return { success: true, message: 'Password reset successfully. You are now signed in.' };
  }, [syncProfile]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setProfile(null);
  }, []);

  const updateProfile = useCallback(async (updates: {
    fullName?: string;
    phone?: string;
    state?: string;
    city?: string;
    bio?: string;
  }): Promise<AuthResult> => {
    if (!user) {
      return { success: false, message: 'You need to sign in before updating your profile.' };
    }

    const payload: Record<string, unknown> = { id: user.id };
    if (updates.fullName !== undefined) payload.full_name = updates.fullName.trim();
    if (updates.phone !== undefined) {
      const phone = normalizePhone(updates.phone);
      if (updates.phone.trim() && !phone) return { success: false, message: 'Enter a valid phone number, for example 08012345678.' };
      payload.phone = phone || null;
    }
    if (updates.state !== undefined) payload.state = updates.state.trim() || null;
    if (updates.city !== undefined) payload.city = updates.city.trim() || null;
    if (updates.bio !== undefined) payload.bio = updates.bio.trim() || null;

    const { data, error } = await supabase
      .from('profiles')
      .upsert(payload, { onConflict: 'id' })
      .select('*')
      .single();

    if (error) {
      return { success: false, message: error.message };
    }

    setProfile(normalizeProfile(data as ProfileRow));
    return { success: true };
  }, [user]);

  const deleteAccount = useCallback(async (): Promise<AccountDeletionResult> => {
    const { data: authResult } = await supabase.auth.getUser();
    const activeUser = authResult.user;

    if (!activeUser) {
      return { success: false, message: 'You need to sign in before deleting your account.' };
    }

    await deleteAccountData(activeUser.id);
    const deletedFromAuth = await tryDeleteAuthUser();
    await signOut();

    if (!deletedFromAuth) {
      return {
        success: false,
        message: 'Account data was removed, but Supabase Auth user deletion still requires a deployed delete-account edge function or RPC on the backend.',
      };
    }

    return { success: true };
  }, [signOut]);

  return {
    session,
    user,
    profile,
    isLoading,
    signIn,
    signUp,
    resendConfirmationEmail,
    verifyEmailPin,
    resetPassword,
    verifyPasswordResetPin,
    signOut,
    updateProfile,
    deleteAccount,
    isAuthenticated: Boolean(session?.user && !session.user.is_anonymous),
  };
});
