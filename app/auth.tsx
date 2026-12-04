import { isValidEmailPin } from '@/lib/emailPin';
import PasswordInput from '@/components/PasswordInput';
import { normalizePhone } from '@/lib/phone';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Building2, Calendar, Camera, Car, Check, ChevronDown, ChevronLeft, ChevronRight, FileText, Hash, Home, Landmark, Lock, Mail, MapPin, Phone, ShieldCheck, User, Users, X } from 'lucide-react-native';
import AppColors from '@/constants/colors';

import { DealerIdentityDocumentType, DealerRegistrationPayload, DealerType, Gender, useAuth } from '@/contexts/AuthContext';
import { nigerianStates } from '@/mocks/states';

// Account forms use a light surface to stay readable in bright environments.
const Colors = {
  ...AppColors,
  background: '#F1F5F9', primary: '#FFFFFF', primaryLight: '#FFFFFF',
  secondary: '#E2E8F0', surface: '#FFFFFF', card: '#F8FAFC',
  cardBorder: '#CBD5E1', inputBg: '#FFFFFF', inputBorder: '#94A3B8',
  text: '#0F172A', textSecondary: '#334155', textMuted: '#475569',
  danger: '#B91C1C', success: '#166534',
};

type SignUpAccountType = 'individual' | 'dealer';
type LocationDropdownType = 'state' | 'city';
const REGISTRATION_DRAFT_KEY = 'bstokunbo_registration_draft_v1';
const OTHER_LOCATION_OPTION = 'Other';
const DOB_YEARS = Array.from({ length: 100 }, (_, index) => new Date().getFullYear() - 18 - index);

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DEALER_IDENTITY_DOCUMENT_OPTIONS: { value: DealerIdentityDocumentType; label: string }[] = [
  { value: 'nin', label: 'NIN' },
  { value: 'bvn', label: 'BVN' },
  { value: 'drivers_license', label: "Driver's License" },
  { value: 'passport', label: 'Passport' },
];

function normalizeDate(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function formatDateValue(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseDateValue(value: string) {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (!match) {
    return null;
  }

  const parsed = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatDateDisplay(value: string) {
  const parsed = parseDateValue(value);

  if (!parsed) {
    return 'Select date of birth';
  }

  return `${MONTH_NAMES[parsed.getMonth()]} ${parsed.getDate()}, ${parsed.getFullYear()}`;
}

function getDefaultDobMonth() {
  const today = new Date();
  return new Date(today.getFullYear() - 30, today.getMonth(), 1);
}

function getCalendarDays(monthDate: Date) {
  const firstDay = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
  const gridStart = new Date(firstDay);
  gridStart.setDate(firstDay.getDate() - firstDay.getDay());
  const today = normalizeDate(new Date());

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + index);

    return {
      key: formatDateValue(date),
      day: date.getDate(),
      date,
      isCurrentMonth: date.getMonth() === monthDate.getMonth(),
      isFuture: normalizeDate(date) > today,
    };
  });
}

export default function AuthScreen() {
  const params = useLocalSearchParams<{ mode?: string; account?: string }>();
  const insets = useSafeAreaInsets();
  const formScrollRef = useRef<ScrollView>(null);
  const fullNameRef = useRef<TextInput>(null);
  const router = useRouter();
  const { signIn, signUp, resendConfirmationEmail, verifyEmailPin, resetPassword, verifyPasswordResetPin, isLoading } = useAuth();
  const [mode, setMode] = useState<'signin' | 'signup'>(params.mode === 'signup' ? 'signup' : 'signin');
  const [forgotPasswordStep, setForgotPasswordStep] = useState<null | 'enter-email' | 'enter-pin'>(null);
  const [forgotPasswordEmail, setForgotPasswordEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [isSendingResetPin, setIsSendingResetPin] = useState(false);
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [signUpAccountType, setSignUpAccountType] = useState<SignUpAccountType>(params.account === 'dealer' ? 'dealer' : 'individual');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [dealerType, setDealerType] = useState<DealerType>('individual_dealer');
  const [identityDocumentType, setIdentityDocumentType] = useState<DealerIdentityDocumentType>('nin');
  const [identityNumber, setIdentityNumber] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [dobPickerVisible, setDobPickerVisible] = useState(false);
  const [dobYearPickerVisible, setDobYearPickerVisible] = useState(false);
  const [dobCalendarMonth, setDobCalendarMonth] = useState(getDefaultDobMonth);
  const [gender, setGender] = useState<Gender>('male');
  const [address, setAddress] = useState('');
  const [state, setState] = useState('');
  const [city, setCity] = useState('');
  const [isOtherState, setIsOtherState] = useState(false);
  const [isOtherCity, setIsOtherCity] = useState(false);
  const [locationDropdownVisible, setLocationDropdownVisible] = useState<LocationDropdownType | null>(null);
  const [selfieImageUri, setSelfieImageUri] = useState('');
  const [cacRegistrationNumber, setCacRegistrationNumber] = useState('');
  const [businessAddressProofUri, setBusinessAddressProofUri] = useState('');
  const [carLotPhotoUri, setCarLotPhotoUri] = useState('');
  const [utilityBillUri, setUtilityBillUri] = useState('');
  const [bankAccountName, setBankAccountName] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [pin, setPin] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [isVerifyingPin, setIsVerifyingPin] = useState(false);
  const [pendingConfirmationEmail, setPendingConfirmationEmail] = useState<string | null>(null);
  const [confirmationCooldown, setConfirmationCooldown] = useState(0);
  const [draftHydrated, setDraftHydrated] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(REGISTRATION_DRAFT_KEY)
      .then((stored) => {
        if (!stored) return;
        const draft = JSON.parse(stored);
        setMode(params.mode === 'signup' || (!params.mode && draft.mode === 'signup') ? 'signup' : 'signin');
        setFullName(draft.fullName ?? '');
        setEmail(draft.email ?? '');
        setSignUpAccountType(params.account === 'dealer' || (!params.account && draft.signUpAccountType === 'dealer') ? 'dealer' : 'individual');
        setPhoneNumber(draft.phoneNumber ?? '');
        setBusinessName(draft.businessName ?? '');
        setDealerType(draft.dealerType === 'registered_company' ? 'registered_company' : 'individual_dealer');
        setIdentityDocumentType('nin');
        setIdentityNumber('');
        setDateOfBirth(draft.dateOfBirth ?? '');
        setGender(draft.gender ?? 'male');
        setAddress(draft.address ?? '');
        setState(draft.state ?? '');
        setCity(draft.city ?? '');
        setIsOtherState(Boolean(draft.isOtherState));
        setIsOtherCity(Boolean(draft.isOtherCity));
        setSelfieImageUri(draft.selfieImageUri ?? '');
        setCacRegistrationNumber(draft.cacRegistrationNumber ?? '');
        setBusinessAddressProofUri(draft.businessAddressProofUri ?? '');
        setCarLotPhotoUri(draft.carLotPhotoUri ?? '');
        setUtilityBillUri(draft.utilityBillUri ?? '');
        setBankAccountName(draft.bankAccountName ?? '');
        setBankAccountNumber(draft.bankAccountNumber ?? '');
        setPendingConfirmationEmail(draft.pendingConfirmationEmail ?? null);
      })
      .catch(() => undefined)
      .finally(() => setDraftHydrated(true));
  }, []);

  useEffect(() => {
    if (!draftHydrated || mode !== 'signup' && !pendingConfirmationEmail) return;
    const timeout = setTimeout(() => {
      void AsyncStorage.setItem(REGISTRATION_DRAFT_KEY, JSON.stringify({
        mode, fullName, email, signUpAccountType, phoneNumber, businessName, dealerType,
        pendingConfirmationEmail,
      }));
    }, 250);
    return () => clearTimeout(timeout);
  }, [draftHydrated, mode, fullName, email, signUpAccountType, phoneNumber, businessName,
    dealerType, identityDocumentType, identityNumber, dateOfBirth, gender, address, state,
    city, isOtherState, isOtherCity, selfieImageUri, cacRegistrationNumber, businessAddressProofUri,
    carLotPhotoUri, utilityBillUri, bankAccountName, bankAccountNumber, pendingConfirmationEmail]);

  useEffect(() => {
    if (confirmationCooldown <= 0) {
      return;
    }

    const timeoutId = setTimeout(() => {
      setConfirmationCooldown((current) => Math.max(current - 1, 0));
    }, 1000);

    return () => clearTimeout(timeoutId);
  }, [confirmationCooldown]);

  useEffect(() => {
    formScrollRef.current?.scrollTo({ y: 0, animated: true });
  }, [pendingConfirmationEmail, forgotPasswordStep, mode]);

  const title = useMemo(() => {
    if (forgotPasswordStep === 'enter-email') return 'Reset Password';
    if (forgotPasswordStep === 'enter-pin') return 'Enter Reset PIN';
    return mode === 'signin' ? 'Sign In' : 'Create Account';
  }, [mode, forgotPasswordStep]);

  const subtitle = useMemo(() => {
    if (forgotPasswordStep === 'enter-email') {
      return 'Enter your email and we will send a 6- to 8-digit PIN to reset your password.';
    }
    if (forgotPasswordStep === 'enter-pin') {
      return `Enter the 6- to 8-digit PIN sent to ${forgotPasswordEmail} along with your new password.`;
    }
    if (pendingConfirmationEmail) {
      return 'Enter the 6- to 8-digit PIN we sent to your email to complete verification.';
    }

    return mode === 'signin'
      ? 'Sign in to your BSTokunbo account.'
      : 'Create a new account and verify your email PIN before you can sign in.';
  }, [mode, forgotPasswordStep, forgotPasswordEmail, pendingConfirmationEmail]);

  const cityOptions = useMemo(() => {
    if (isOtherState) return [OTHER_LOCATION_OPTION];
    const selectedState = nigerianStates.find((item) => item.name === state);
    return selectedState ? [...selectedState.cities, OTHER_LOCATION_OPTION] : [];
  }, [isOtherState, state]);
  const locationDropdownOptions = useMemo(() => {
    return locationDropdownVisible === 'state'
      ? [...nigerianStates.map((item) => item.name), OTHER_LOCATION_OPTION]
      : cityOptions;
  }, [cityOptions, locationDropdownVisible]);
  const locationDropdownTitle = locationDropdownVisible === 'state' ? 'Select State' : 'Select City';
  const selectedLocationValue = locationDropdownVisible === 'state'
    ? (isOtherState ? OTHER_LOCATION_OPTION : state)
    : (isOtherCity ? OTHER_LOCATION_OPTION : city);
  const dateOfBirthDisplay = useMemo(() => formatDateDisplay(dateOfBirth), [dateOfBirth]);
  const dobCalendarDays = useMemo(() => getCalendarDays(dobCalendarMonth), [dobCalendarMonth]);
  const identityNumberLabel = useMemo(() => {
    switch (identityDocumentType) {
      case 'bvn':
        return 'BVN';
      case 'drivers_license':
        return "Driver's License Number";
      case 'passport':
        return 'International Passport Number';
      case 'nin':
      default:
        return 'NIN';
    }
  }, [identityDocumentType]);
  const identityNumberPlaceholder = useMemo(() => {
    switch (identityDocumentType) {
      case 'bvn':
        return 'Enter 11-digit BVN';
      case 'drivers_license':
        return "Enter driver's license number";
      case 'passport':
        return 'Enter passport number';
      case 'nin':
      default:
        return 'Enter 11-digit NIN';
    }
  }, [identityDocumentType]);

  const buildDealerRegistration = (): DealerRegistrationPayload => ({
    fullLegalName: fullName.trim(),
    phoneNumber: normalizePhone(phoneNumber),
    emailAddress: email.trim().toLowerCase(),
    businessName: businessName.trim(),
    dealerType,
    identityDocumentType,
    identityNumber: identityNumber.trim(),
    dateOfBirth: dateOfBirth.trim(),
    gender,
    address: address.trim(),
    state,
    city,
    selfieImageUri,
    cacRegistrationNumber: cacRegistrationNumber.trim(),
    businessAddressProofUri,
    carLotPhotoUri,
    utilityBillUri,
    bankAccountName: bankAccountName.trim(),
    bankAccountNumber: bankAccountNumber.trim(),
  });

  const validateDealerRegistration = () => {
    if (signUpAccountType !== 'dealer') {
      return null;
    }

    const missingFields = [
      [fullName.trim(), 'Full name'],
      [normalizePhone(phoneNumber), 'Valid mobile number'],
      [businessName.trim(), 'Business/dealer name'],
      [identityNumber.trim(), 'NIN'],
    ].filter(([value]) => !value).map(([, label]) => label);

    if (missingFields.length > 0) {
      return `Complete these dealer fields: ${missingFields.join(', ')}.`;
    }

    if (phoneNumber.trim() && !normalizePhone(phoneNumber)) return 'Enter a valid phone number, for example 08012345678.';

    if ((identityDocumentType === 'nin' || identityDocumentType === 'bvn') && !/^\d{11}$/.test(identityNumber.trim())) {
      return `${identityNumberLabel} must be exactly 11 digits.`;
    }

    return null;
  };

  const pickDealerImage = async (setter: (uri: string) => void) => {
    if (Platform.OS === 'ios') {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setFeedback('Photo library permission is required to attach dealer documents.');
        return;
      }
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.85,
      allowsEditing: false,
    });

    if (!result.canceled && result.assets[0]?.uri) {
      setter(result.assets[0].uri);
    }
  };

  const captureSelfieImage = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();

    if (!permission.granted) {
      setFeedback('Camera permission is required to take your selfie/liveness image.');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      cameraType: ImagePicker.CameraType.front,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });

    if (!result.canceled && result.assets[0]?.uri) {
      setSelfieImageUri(result.assets[0].uri);
      setFeedback(null);
    }
  };

  const pickSelfieFromGallery = async () => {
    if (Platform.OS === 'ios') {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setFeedback('Photo library permission is required to choose your selfie/liveness image.');
        return;
      }
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.85,
      allowsEditing: true,
      aspect: [1, 1],
    });

    if (!result.canceled && result.assets[0]?.uri) {
      setSelfieImageUri(result.assets[0].uri);
      setFeedback(null);
    }
  };

  const openDobPicker = () => {
    const selectedDate = parseDateValue(dateOfBirth);
    setDobCalendarMonth(selectedDate ? new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1) : getDefaultDobMonth());
    setDobPickerVisible(true);
  };

  const changeDobMonth = (offset: number) => {
    setDobCalendarMonth((current) => new Date(current.getFullYear(), current.getMonth() + offset, 1));
  };

  const selectDateOfBirth = (date: Date) => {
    setDateOfBirth(formatDateValue(date));
    setDobPickerVisible(false);
  };

  const openLocationDropdown = (type: LocationDropdownType) => {
    if (type === 'city' && cityOptions.length === 0) {
      setFeedback('Select a state before choosing a city.');
      return;
    }

    setLocationDropdownVisible(type);
  };

  const selectLocationOption = (value: string) => {
    if (locationDropdownVisible === 'state') {
      const isOther = value === OTHER_LOCATION_OPTION;
      setIsOtherState(isOther);
      setState(isOther ? '' : value);
      setCity('');
      setIsOtherCity(false);
    } else {
      setIsOtherCity(value === OTHER_LOCATION_OPTION);
      setCity(value === OTHER_LOCATION_OPTION ? '' : value);
    }

    setLocationDropdownVisible(null);
  };

  const startConfirmationCooldown = (seconds = 60) => {
    setConfirmationCooldown((current) => Math.max(current, seconds));
  };

  const resetDealerRegistration = () => {
    setPhoneNumber('');
    setBusinessName('');
    setDealerType('individual_dealer');
    setIdentityDocumentType('nin');
    setIdentityNumber('');
    setDateOfBirth('');
    setGender('male');
    setAddress('');
    setState('');
    setCity('');
    setIsOtherState(false);
    setIsOtherCity(false);
    setSelfieImageUri('');
    setCacRegistrationNumber('');
    setBusinessAddressProofUri('');
    setCarLotPhotoUri('');
    setUtilityBillUri('');
    setBankAccountName('');
    setBankAccountNumber('');
  };

  const handleSubmit = async () => {
    const trimmedEmail = email.trim();
    const trimmedName = fullName.trim();
    const normalizedEmail = trimmedEmail.toLowerCase();

    if (!trimmedEmail || !password.trim()) {
      setFeedback('Email and password are required.');
      return;
    }

    if (mode === 'signup' && signUpAccountType === 'dealer' && !trimmedName) {
      setFeedback('Full name is required to create your profile.');
      formScrollRef.current?.scrollTo({ y: 0, animated: true });
      fullNameRef.current?.focus();
      return;
    }

    if (mode === 'signup') {
      if (signUpAccountType === 'individual' && !normalizePhone(phoneNumber)) {
        setFeedback(phoneNumber.trim()
          ? 'Enter a valid mobile number, for example 08012345678.'
          : 'Mobile number is required to register.');
        return;
      }
      const dealerValidationMessage = validateDealerRegistration();
      if (dealerValidationMessage) {
        setFeedback(dealerValidationMessage);
        return;
      }
    }

    if (mode === 'signup' && pendingConfirmationEmail === normalizedEmail && confirmationCooldown > 0) {
      setMode('signin');
      setPassword('');
      setFeedback(`A PIN was already sent. Wait ${confirmationCooldown}s or enter the PIN from your inbox.`);
      return;
    }

    setSubmitting(true);
    setFeedback(null);

    const result = mode === 'signin'
      ? await signIn(trimmedEmail, password)
      : await signUp({
          fullName: trimmedName,
          email: trimmedEmail,
          password,
          accountType: signUpAccountType,
          phoneNumber,
          dealerRegistration: signUpAccountType === 'dealer' ? buildDealerRegistration() : undefined,
        });

    setSubmitting(false);

    if (!result.success) {
      if (result.requiresEmailConfirmation) {
        setPendingConfirmationEmail(result.email ?? normalizedEmail);
        setMode('signin');
        setPin('');
        setPassword('');
        setConfirmationCooldown(0);
      }
      setFeedback(result.message ?? 'Authentication failed.');
      return;
    }

    if (result.message) {
      if (result.requiresEmailConfirmation) {
        setPendingConfirmationEmail(result.email ?? normalizedEmail);
        setEmail(result.email ?? normalizedEmail);
        setPin('');
        setPassword('');
        setMode('signin');
        startConfirmationCooldown();
      }
      setFeedback(result.message);
      return;
    }

    setPendingConfirmationEmail(null);
    await AsyncStorage.removeItem(REGISTRATION_DRAFT_KEY);
    router.replace('/profile');
  };

  const handleResendConfirmation = async () => {
    const targetEmail = pendingConfirmationEmail ?? email.trim().toLowerCase();

    if (!targetEmail) {
      setFeedback('Enter your email address first so we can resend the confirmation email.');
      return;
    }

    if (confirmationCooldown > 0) {
      setFeedback(`Please wait ${confirmationCooldown}s before requesting another confirmation email.`);
      return;
    }

    setIsResending(true);
    const result = await resendConfirmationEmail(targetEmail);
    setIsResending(false);

    if (result.email) {
      setPendingConfirmationEmail(result.email);
      setEmail(result.email);
    }

    if (result.success && result.requiresEmailConfirmation) {
      startConfirmationCooldown();
    }

    setFeedback(result.message ?? (result.success ? 'Confirmation email sent.' : 'Unable to resend confirmation email.'));
  };

  const handleVerifyPin = async () => {
    const targetEmail = pendingConfirmationEmail ?? email.trim().toLowerCase();

    if (!targetEmail) {
      setFeedback('Enter your email first.');
      return;
    }

    if (!isValidEmailPin(pin.trim())) {
      setFeedback('Enter the 6- to 8-digit PIN from your email.');
      return;
    }

    if (signUpAccountType === 'dealer' && identityNumber.trim()) {
      const dealerValidationMessage = validateDealerRegistration();
      if (dealerValidationMessage) {
        setFeedback(dealerValidationMessage);
        return;
      }
    }

    setIsVerifyingPin(true);
    setFeedback(null);
    // After restart, use the original signup metadata instead of persisting NIN locally.
    const dealerRegistration = signUpAccountType === 'dealer' && identityNumber.trim() ? buildDealerRegistration() : undefined;
    const result = await verifyEmailPin(targetEmail, pin.trim(), dealerRegistration);
    setIsVerifyingPin(false);

    if (!result.success) {
      setPendingConfirmationEmail(result.email ?? targetEmail);
      setFeedback(result.message ?? 'PIN verification failed.');
      return;
    }

    setPendingConfirmationEmail(null);
    setConfirmationCooldown(0);
    setPin('');
    setPassword('');
    setFeedback('Email verified. Welcome to BSTokunbo.');
    await AsyncStorage.removeItem(REGISTRATION_DRAFT_KEY);
    router.replace('/profile');
  };

  const handleUseAnotherEmail = () => {
    setPendingConfirmationEmail(null);
    setConfirmationCooldown(0);
    setFeedback(null);
    setPin('');
    setPassword('');
    setFullName('');
    resetDealerRegistration();
    setMode('signup');
  };

  const handleSendResetPin = async () => {
    const trimmedEmail = forgotPasswordEmail.trim().toLowerCase();

    if (!trimmedEmail) {
      setFeedback('Enter the email address you registered with.');
      return;
    }

    setIsSendingResetPin(true);
    setFeedback(null);
    const result = await resetPassword(trimmedEmail);
    setIsSendingResetPin(false);

    setFeedback(result.message ?? (result.success ? 'PIN sent.' : 'Unable to send reset PIN.'));

    if (result.success) {
      setForgotPasswordStep('enter-pin');
      setPin('');
      setNewPassword('');
      setConfirmNewPassword('');
    }
  };

  const handleResetPassword = async () => {
    const trimmedEmail = forgotPasswordEmail.trim().toLowerCase();

    if (!trimmedEmail) {
      setFeedback('Email address is missing.');
      return;
    }

    if (!isValidEmailPin(pin.trim())) {
      setFeedback('Enter the 6- to 8-digit PIN from your email.');
      return;
    }

    if (!newPassword || newPassword.length < 8) {
      setFeedback('New password must be at least 8 characters.');
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setFeedback('Passwords do not match.');
      return;
    }

    setIsResettingPassword(true);
    setFeedback(null);
    const result = await verifyPasswordResetPin(trimmedEmail, pin.trim(), newPassword);
    setIsResettingPassword(false);

    if (!result.success) {
      setFeedback(result.message ?? 'Password reset failed. Please try again.');
      return;
    }

    setForgotPasswordStep(null);
    setForgotPasswordEmail('');
    setPin('');
    setNewPassword('');
    setConfirmNewPassword('');
    setFeedback(result.message ?? 'Password reset successfully.');
    router.replace('/profile');
  };

  const closeAuth = () => {
    Keyboard.dismiss();
    router.dismissTo('/(tabs)/(home)');
  };

  const goBack = useCallback(() => {
    Keyboard.dismiss();
    if (forgotPasswordStep) {
      setForgotPasswordStep(forgotPasswordStep === 'enter-pin' ? 'enter-email' : null);
      setPin('');
      setNewPassword('');
      setConfirmNewPassword('');
      setFeedback(null);
      return;
    }
    if (pendingConfirmationEmail) {
      setPendingConfirmationEmail(null); setPin(''); setFeedback(null); setMode('signup');
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [forgotPasswordStep, pendingConfirmationEmail, router]);

  useFocusEffect(useCallback(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => { goBack(); return true; });
    return () => listener.remove();
  }, [goBack]));

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.navigationHeader}>
        <Pressable accessibilityRole="button" accessibilityLabel="Go back" style={styles.backButton} onPress={goBack}>
          <ChevronLeft size={20} color={Colors.text} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Cancel and return home" style={styles.backButton} onPress={closeAuth}>
          <Text style={styles.backText}>Cancel</Text>
          <X size={20} color={Colors.text} />
        </Pressable>
      </View>
      <KeyboardAvoidingView
        style={styles.keyboardArea}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView ref={formScrollRef} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" contentContainerStyle={styles.scrollContent}>
          <LinearGradient colors={[Colors.surface, Colors.card]} style={styles.card}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.subtitle}>{subtitle}</Text>

            {!forgotPasswordStep && !pendingConfirmationEmail ? (
              <View style={styles.modeRow}>
                <Pressable
                  style={[styles.modeButton, mode === 'signin' && styles.modeButtonActive]}
                  onPress={() => setMode('signin')}
                >
                  <Text style={[styles.modeButtonText, mode === 'signin' && styles.modeButtonTextActive]}>Sign In</Text>
                </Pressable>
                <Pressable
                  style={[styles.modeButton, mode === 'signup' && styles.modeButtonActive]}
                  onPress={() => {
                    if (pendingConfirmationEmail) {
                      setFeedback('A confirmation email has already been sent. Confirm it first, or choose Use Another Email Address.');
                      return;
                    }

                    setMode('signup');
                  }}
                >
                  <Text style={[styles.modeButtonText, mode === 'signup' && styles.modeButtonTextActive]}>Register</Text>
                </Pressable>
              </View>
            ) : null}

            {pendingConfirmationEmail ? (
              <View style={styles.confirmationCard}>
                <Text style={styles.confirmationTitle}>Confirm Your Email</Text>
                <Text style={styles.confirmationText}>
                  Enter the PIN emailed to {pendingConfirmationEmail} to verify your account. If it has not arrived, check spam or tap Resend PIN.
                </Text>

                <View style={styles.inputGroupTight}>
                  <Text style={styles.label}>Email PIN</Text>
                  <View style={styles.inputShell}>
                    <Lock size={18} color={Colors.textMuted} />
                    <TextInput
                      value={pin}
                      onChangeText={(value) => setPin(value.replace(/[^\d]/g, '').slice(0, 8))}
                      placeholder="Enter 6- to 8-digit PIN"
                      placeholderTextColor={Colors.textSecondary}
                      style={styles.input}
                      keyboardType="number-pad"
                      autoComplete="one-time-code"
                      textContentType="oneTimeCode"
                      maxLength={8}
                      autoCapitalize="none"
                    />
                  </View>
                </View>

                {confirmationCooldown > 0 ? (
                  <Text style={styles.confirmationHint}>
                    You can request another PIN in {confirmationCooldown}s.
                  </Text>
                ) : null}

                <View style={styles.confirmationActions}>
                  <Pressable
                    style={[styles.secondaryButton, (isResending || confirmationCooldown > 0) && styles.secondaryButtonDisabled]}
                    onPress={handleResendConfirmation}
                    disabled={isResending || confirmationCooldown > 0}
                  >
                    {isResending ? (
                      <ActivityIndicator color={Colors.accent} />
                    ) : (
                      <Text style={styles.secondaryButtonText}>Resend PIN</Text>
                    )}
                  </Pressable>

                  <Pressable
                    style={[styles.secondaryButton, isVerifyingPin && styles.secondaryButtonDisabled]}
                    onPress={handleVerifyPin}
                    disabled={isVerifyingPin}
                  >
                    {isVerifyingPin ? (
                      <ActivityIndicator color={Colors.accent} />
                    ) : (
                      <Text style={styles.secondaryButtonText}>Verify PIN</Text>
                    )}
                  </Pressable>
                </View>

                <Pressable style={styles.linkButton} onPress={handleUseAnotherEmail}>
                  <Text style={styles.linkButtonText}>Use Another Email Address</Text>
                </Pressable>
              </View>
            ) : null}

            {/* ── Forgot password: enter email step ── */}
            {forgotPasswordStep === 'enter-email' ? (
              <View style={styles.confirmationCard}>
                <Text style={styles.confirmationTitle}>Forgot Your Password?</Text>
                <Text style={styles.confirmationText}>
                  Enter the email address you registered with and we will send you a 6- to 8-digit PIN to reset your password.
                </Text>

                <View style={styles.inputGroupTight}>
                  <Text style={styles.label}>Email Address</Text>
                  <View style={styles.inputShell}>
                    <Mail size={18} color={Colors.textMuted} />
                    <TextInput
                      value={forgotPasswordEmail}
                      onChangeText={setForgotPasswordEmail}
                      placeholder="Enter your email"
                      placeholderTextColor={Colors.textSecondary}
                      style={styles.input}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoComplete="email"
                    />
                  </View>
                </View>

                {feedback ? <Text style={styles.feedback}>{feedback}</Text> : null}

                <View style={styles.confirmationActions}>
                  <Pressable
                    style={[styles.secondaryButton, isSendingResetPin && styles.secondaryButtonDisabled]}
                    onPress={handleSendResetPin}
                    disabled={isSendingResetPin}
                  >
                    {isSendingResetPin ? (
                      <ActivityIndicator color={Colors.accent} />
                    ) : (
                      <Text style={styles.secondaryButtonText}>Send Reset PIN</Text>
                    )}
                  </Pressable>
                </View>

                <Pressable
                  style={styles.linkButton}
                  onPress={() => {
                    setForgotPasswordStep(null);
                    setForgotPasswordEmail('');
                    setFeedback(null);
                  }}
                >
                  <Text style={styles.linkButtonText}>Back to Sign In</Text>
                </Pressable>
              </View>
            ) : null}

            {/* ── Forgot password: enter PIN + new password step ── */}
            {forgotPasswordStep === 'enter-pin' ? (
              <View style={styles.confirmationCard}>
                <Text style={styles.confirmationTitle}>Reset Your Password</Text>
                <Text style={styles.confirmationText}>
                  Enter the 6- to 8-digit PIN sent to {forgotPasswordEmail} and choose a new password.
                </Text>

                <View style={styles.inputGroupTight}>
                  <Text style={styles.label}>Reset PIN</Text>
                  <View style={styles.inputShell}>
                    <Hash size={18} color={Colors.textMuted} />
                    <TextInput
                      value={pin}
                      onChangeText={(value) => setPin(value.replace(/[^\d]/g, '').slice(0, 8))}
                      placeholder="Enter 6- to 8-digit PIN"
                      placeholderTextColor={Colors.textSecondary}
                      style={styles.input}
                      keyboardType="number-pad"
                      autoComplete="one-time-code"
                      textContentType="oneTimeCode"
                      maxLength={8}
                      autoCapitalize="none"
                    />
                  </View>
                </View>

                <View style={styles.inputGroupTight}>
                  <Text style={styles.label}>New Password</Text>
                  <View style={styles.inputShell}>
                    <Lock size={18} color={Colors.textMuted} />
                    <PasswordInput
                      iconColor={Colors.textSecondary}
                      value={newPassword}
                      onChangeText={setNewPassword}
                      placeholder="At least 8 characters"
                      placeholderTextColor={Colors.textSecondary}
                      style={styles.input}

                      autoCapitalize="none"
                    />
                  </View>
                </View>

                <View style={styles.inputGroupTight}>
                  <Text style={styles.label}>Confirm New Password</Text>
                  <View style={styles.inputShell}>
                    <Lock size={18} color={Colors.textMuted} />
                    <PasswordInput
                      iconColor={Colors.textSecondary}
                      value={confirmNewPassword}
                      onChangeText={setConfirmNewPassword}
                      placeholder="Repeat your new password"
                      placeholderTextColor={Colors.textSecondary}
                      style={styles.input}

                      autoCapitalize="none"
                    />
                  </View>
                </View>

                {feedback ? <Text style={styles.feedback}>{feedback}</Text> : null}

                <View style={styles.confirmationActions}>
                  <Pressable
                    style={[styles.secondaryButton, isSendingResetPin && styles.secondaryButtonDisabled]}
                    onPress={handleSendResetPin}
                    disabled={isSendingResetPin}
                  >
                    {isSendingResetPin ? (
                      <ActivityIndicator color={Colors.accent} />
                    ) : (
                      <Text style={styles.secondaryButtonText}>Resend PIN</Text>
                    )}
                  </Pressable>

                  <Pressable
                    style={[styles.secondaryButton, isResettingPassword && styles.secondaryButtonDisabled]}
                    onPress={handleResetPassword}
                    disabled={isResettingPassword}
                  >
                    {isResettingPassword ? (
                      <ActivityIndicator color={Colors.accent} />
                    ) : (
                      <Text style={styles.secondaryButtonText}>Reset Password</Text>
                    )}
                  </Pressable>
                </View>

                <Pressable
                  style={styles.linkButton}
                  onPress={() => {
                    setForgotPasswordStep('enter-email');
                    setPin('');
                    setNewPassword('');
                    setConfirmNewPassword('');
                    setFeedback(null);
                  }}
                >
                  <Text style={styles.linkButtonText}>Use a Different Email</Text>
                </Pressable>
              </View>
            ) : null}

            {/* ── Normal sign-in / sign-up forms (hidden during forgot-password flow) ── */}
            {!forgotPasswordStep && !pendingConfirmationEmail ? (
              <>
            {mode === 'signup' ? (
              <>
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>{signUpAccountType === 'dealer' ? 'Full Legal Name (Required)' : 'Name (Optional)'}</Text>
                  <View style={styles.inputShell}>
                    <User size={18} color={Colors.textMuted} />
                    <TextInput
                      ref={fullNameRef}
                      value={fullName}
                      onChangeText={setFullName}
                      placeholder="Enter your full name"
                      placeholderTextColor={Colors.textSecondary}
                      style={styles.input}
                      autoCapitalize="words"
                    />
                  </View>
                </View>
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Register As</Text>
                  <View style={styles.accountTypeRow}>
                    <Pressable
                      style={[styles.accountTypeButton, signUpAccountType === 'individual' && styles.accountTypeButtonActive]}
                      onPress={() => setSignUpAccountType('individual')}
                    >
                      <User size={16} color={signUpAccountType === 'individual' ? Colors.primary : Colors.textSecondary} />
                      <Text style={[styles.accountTypeButtonText, signUpAccountType === 'individual' && styles.accountTypeButtonTextActive]}>
                        Individual
                      </Text>
                    </Pressable>
                    <Pressable
                      style={[styles.accountTypeButton, signUpAccountType === 'dealer' && styles.accountTypeButtonActive]}
                      onPress={() => setSignUpAccountType('dealer')}
                    >
                      <Car size={16} color={signUpAccountType === 'dealer' ? Colors.primary : Colors.textSecondary} />
                      <Text style={[styles.accountTypeButtonText, signUpAccountType === 'dealer' && styles.accountTypeButtonTextActive]}>
                        Register as Dealer
                      </Text>
                    </Pressable>
                  </View>
                  <Text style={styles.accountTypeHint}>
                    Dealer accounts help buyers identify professional sellers.
                  </Text>
                </View>

                {signUpAccountType === 'individual' ? (
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Mobile Number (Required)</Text>
                    <View style={styles.inputShell}>
                      <Phone size={18} color={Colors.textMuted} />
                      <TextInput
                        value={phoneNumber}
                        onChangeText={setPhoneNumber}
                        placeholder="08012345678"
                        placeholderTextColor={Colors.textSecondary}
                        style={styles.input}
                        keyboardType="phone-pad"
                        autoComplete="tel"
                        textContentType="telephoneNumber"
                        accessibilityLabel="Mobile number, required"
                      />
                    </View>
                  </View>
                ) : null}

                {signUpAccountType === 'dealer' ? (
                  <View style={styles.dealerSection}>
                    <Text style={styles.sectionTitle}>Dealer Registration</Text>

                    <View style={styles.inputGroup}>
                      <Text style={styles.label}>Phone Number (Required)</Text>
                      <View style={styles.inputShell}>
                        <Phone size={18} color={Colors.textMuted} />
                        <TextInput
                          value={phoneNumber}
                          onChangeText={setPhoneNumber}
                          placeholder="08012345678"
                          placeholderTextColor={Colors.textSecondary}
                          style={styles.input}
                          keyboardType="phone-pad"
                        />
                      </View>
                    </View>

                    <View style={styles.inputGroup}>
                      <Text style={styles.label}>Business/Dealer Name</Text>
                      <View style={styles.inputShell}>
                        <Building2 size={18} color={Colors.textMuted} />
                        <TextInput
                          value={businessName}
                          onChangeText={setBusinessName}
                          placeholder="Enter business name"
                          placeholderTextColor={Colors.textSecondary}
                          style={styles.input}
                          autoCapitalize="words"
                        />
                      </View>
                    </View>

                    <View style={styles.inputGroup}>
                      <Text style={styles.label}>Dealer Type</Text>
                      <View style={styles.accountTypeRow}>
                        <Pressable
                          style={[styles.accountTypeButton, dealerType === 'individual_dealer' && styles.accountTypeButtonActive]}
                          onPress={() => setDealerType('individual_dealer')}
                        >
                          <User size={16} color={dealerType === 'individual_dealer' ? Colors.primary : Colors.textSecondary} />
                          <Text style={[styles.accountTypeButtonText, dealerType === 'individual_dealer' && styles.accountTypeButtonTextActive]}>
                            Individual Dealer
                          </Text>
                        </Pressable>
                        <Pressable
                          style={[styles.accountTypeButton, dealerType === 'registered_company' && styles.accountTypeButtonActive]}
                          onPress={() => setDealerType('registered_company')}
                        >
                          <Building2 size={16} color={dealerType === 'registered_company' ? Colors.primary : Colors.textSecondary} />
                          <Text style={[styles.accountTypeButtonText, dealerType === 'registered_company' && styles.accountTypeButtonTextActive]}>
                            Registered Company
                          </Text>
                        </Pressable>
                      </View>
                    </View>

                    <View style={styles.inputGroup}>
                      <Text style={styles.label}>Government-issued ID Type</Text>
                      <View style={styles.stackedChoiceGroup}>
                        {[DEALER_IDENTITY_DOCUMENT_OPTIONS.filter(option => option.value === 'nin')].map((row, rowIndex) => (
                          <View style={styles.accountTypeRow} key={`identity-row-${rowIndex}`}>
                            {row.map((option) => (
                              <Pressable
                                key={option.value}
                                style={[styles.accountTypeButton, identityDocumentType === option.value && styles.accountTypeButtonActive]}
                                onPress={() => setIdentityDocumentType(option.value)}
                              >
                                <ShieldCheck size={16} color={identityDocumentType === option.value ? Colors.primary : Colors.textSecondary} />
                                <Text style={[styles.accountTypeButtonText, identityDocumentType === option.value && styles.accountTypeButtonTextActive]}>
                                  {option.label}
                                </Text>
                              </Pressable>
                            ))}
                          </View>
                        ))}
                      </View>
                      <Text style={styles.accountTypeHint}>
                        Your NIN will be checked by our identity provider. Entering a number alone does not verify your account.
                      </Text>
                    </View>

                    <View style={styles.inputGroup}>
                      <Text style={styles.label}>{identityNumberLabel}</Text>
                      <View style={styles.inputShell}>
                        <ShieldCheck size={18} color={Colors.textMuted} />
                        <TextInput
                          value={identityNumber}
                          onChangeText={setIdentityNumber}
                          placeholder={identityNumberPlaceholder}
                          placeholderTextColor={Colors.textSecondary}
                          style={styles.input}
                          keyboardType={identityDocumentType === 'passport' || identityDocumentType === 'drivers_license' ? 'default' : 'number-pad'}
                          autoCapitalize={identityDocumentType === 'passport' || identityDocumentType === 'drivers_license' ? 'characters' : 'none'}
                        />
                      </View>
                    </View>

                  </View>
                ) : null}
              </>
            ) : null}

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Email</Text>
              <View style={styles.inputShell}>
                <Mail size={18} color={Colors.textMuted} />
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="you@example.com"
                  placeholderTextColor={Colors.textSecondary}
                  style={styles.input}
                  autoCapitalize="none"
                  keyboardType="email-address"
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Password</Text>
              <View style={styles.inputShell}>
                <Lock size={18} color={Colors.textMuted} />
                <PasswordInput
                      iconColor={Colors.textSecondary}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Enter your password"
                  placeholderTextColor={Colors.textSecondary}
                  style={styles.input}

                  autoCapitalize="none"
                />
              </View>
            </View>

            {feedback ? <Text style={styles.feedback}>{feedback}</Text> : null}

            <Pressable
              style={[styles.submitButton, (submitting || isLoading) && styles.submitButtonDisabled]}
              onPress={handleSubmit}
              disabled={submitting || isLoading}
            >
              {submitting || isLoading ? (
                <ActivityIndicator color={Colors.primary} />
              ) : (
                <Text style={styles.submitButtonText}>{mode === 'signin' ? 'Sign In Now' : 'Send Email PIN'}</Text>
              )}
            </Pressable>

            <Pressable style={styles.linkButton} onPress={() => router.push('/phone-auth')}><Text style={styles.linkButtonText}>Use phone verification instead</Text></Pressable>
            {mode === 'signin' && !pendingConfirmationEmail ? (
              <Pressable
                style={styles.linkButton}
                onPress={() => {
                  setForgotPasswordStep('enter-email');
                  setForgotPasswordEmail(email.trim().toLowerCase());
                  setFeedback(null);
                }}
              >
                <Text style={styles.linkButtonText}>Forgot Password?</Text>
              </Pressable>
            ) : null}
              </>
            ) : null}
          </LinearGradient>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        transparent
        visible={dobPickerVisible}
        animationType="fade"
        onRequestClose={() => setDobPickerVisible(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setDobPickerVisible(false)}>
          <Pressable style={styles.calendarPanel} onPress={(event) => event.stopPropagation()}>
            <View style={styles.calendarHeader}>
              <View>
                <Text style={styles.calendarEyebrow}>Date of Birth (Optional)</Text>
                <Pressable onPress={() => setDobYearPickerVisible(true)}>
                <Text style={styles.calendarTitle}>
                  {MONTH_NAMES[dobCalendarMonth.getMonth()]} {dobCalendarMonth.getFullYear()}
                </Text>
                <Text style={styles.yearPickerHint}>Tap to select year</Text>
                </Pressable>
              </View>
              <Pressable style={styles.calendarCloseButton} onPress={() => setDobPickerVisible(false)}>
                <X size={18} color={Colors.textSecondary} />
              </Pressable>
            </View>

            <View style={styles.calendarNav}>
              <Pressable style={styles.calendarNavButton} onPress={() => changeDobMonth(-1)}>
                <ChevronLeft size={18} color={Colors.accent} />
              </Pressable>
              <Pressable style={styles.todayButton} onPress={() => setDobCalendarMonth(getDefaultDobMonth())}>
                <Text style={styles.todayButtonText}>Reset</Text>
              </Pressable>
              <Pressable style={styles.calendarNavButton} onPress={() => changeDobMonth(1)}>
                <ChevronRight size={18} color={Colors.accent} />
              </Pressable>
            </View>

            <View style={styles.weekdayGrid}>
              {WEEKDAY_LABELS.map((day) => (
                <Text key={day} style={styles.weekdayText}>{day}</Text>
              ))}
            </View>

            <View style={styles.dateGrid}>
              {dobCalendarDays.map((item) => {
                const isSelected = dateOfBirth === item.key;
                return (
                  <Pressable
                    key={item.key}
                    disabled={item.isFuture}
                    style={[
                      styles.dateCell,
                      !item.isCurrentMonth && styles.dateCellMuted,
                      item.isFuture && styles.dateCellDisabled,
                      isSelected && styles.dateCellSelected,
                    ]}
                    onPress={() => selectDateOfBirth(item.date)}
                  >
                    <Text
                      style={[
                        styles.dateCellText,
                        !item.isCurrentMonth && styles.dateCellTextMuted,
                        item.isFuture && styles.dateCellTextDisabled,
                        isSelected && styles.dateCellTextSelected,
                      ]}
                    >
                      {item.day}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {dateOfBirth ? (
              <Text style={styles.selectedDateText}>Selected: {dateOfBirthDisplay}</Text>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>

      <Modal transparent visible={dobYearPickerVisible} animationType="fade" onRequestClose={() => setDobYearPickerVisible(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setDobYearPickerVisible(false)}>
          <Pressable style={styles.dropdownPanel} onPress={(event) => event.stopPropagation()}>
            <View style={styles.dropdownHeader}>
              <Text style={styles.dropdownTitle}>Select Birth Year</Text>
              <Pressable style={styles.calendarCloseButton} onPress={() => setDobYearPickerVisible(false)}><X size={18} color={Colors.textSecondary} /></Pressable>
            </View>
            <ScrollView style={styles.dropdownList}>
              {DOB_YEARS.map((year) => (
                <Pressable key={year} style={styles.dropdownOption} onPress={() => {
                  setDobCalendarMonth((current) => new Date(year, current.getMonth(), 1));
                  setDobYearPickerVisible(false);
                }}>
                  <Text style={styles.dropdownOptionText}>{year}</Text>
                  {dobCalendarMonth.getFullYear() === year ? <Check size={18} color={Colors.primary} /> : null}
                </Pressable>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        transparent
        visible={Boolean(locationDropdownVisible)}
        animationType="fade"
        onRequestClose={() => setLocationDropdownVisible(null)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setLocationDropdownVisible(null)}>
          <Pressable style={styles.dropdownPanel} onPress={(event) => event.stopPropagation()}>
            <View style={styles.dropdownHeader}>
              <View>
                <Text style={styles.calendarEyebrow}>Dealer Location</Text>
                <Text style={styles.dropdownTitle}>{locationDropdownTitle}</Text>
              </View>
              <Pressable style={styles.calendarCloseButton} onPress={() => setLocationDropdownVisible(null)}>
                <X size={18} color={Colors.textSecondary} />
              </Pressable>
            </View>

            <ScrollView style={styles.dropdownList} showsVerticalScrollIndicator={false}>
              {locationDropdownOptions.map((option) => {
                const isSelected = selectedLocationValue === option;
                return (
                  <Pressable
                    key={option}
                    style={[styles.dropdownOption, isSelected && styles.dropdownOptionSelected]}
                    onPress={() => selectLocationOption(option)}
                  >
                    <Text style={[styles.dropdownOptionText, isSelected && styles.dropdownOptionTextSelected]}>
                      {option}
                    </Text>
                    {isSelected ? <Check size={18} color={Colors.primary} /> : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  keyboardArea: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
    flexGrow: 1,
  },
  navigationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 6,
    backgroundColor: Colors.background,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.cardBorder,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 4,
  },
  backText: {
    color: Colors.text,
    fontSize: 15,
    fontWeight: '600' as const,
  },
  card: {
    borderRadius: 24,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    padding: 20,
    marginTop: 12,
  },
  title: {
    color: Colors.text,
    fontSize: 30,
    fontWeight: '800' as const,
    marginTop: 10,
  },
  subtitle: {
    color: Colors.text,
    fontSize: 15,
    lineHeight: 22,
    marginTop: 8,
    fontWeight: '600' as const,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 20,
    marginBottom: 18,
  },
  modeButton: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    backgroundColor: Colors.inputBg,
    paddingVertical: 12,
    alignItems: 'center',
  },
  modeButtonActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  modeButtonText: {
    color: Colors.text,
    fontSize: 15,
    fontWeight: '800' as const,
  },
  modeButtonTextActive: {
    color: Colors.primary,
  },
  accountTypeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  stackedChoiceGroup: {
    gap: 10,
  },
  accountTypeButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    backgroundColor: Colors.inputBg,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  accountTypeButtonActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  accountTypeButtonText: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: '700' as const,
    flexShrink: 1,
    paddingVertical: 10,
  },
  accountTypeButtonTextActive: {
    color: Colors.primary,
  },
  accountTypeHint: {
    color: Colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
    fontWeight: '600' as const,
  },
  dealerSection: {
    borderTopWidth: 1,
    borderTopColor: Colors.cardBorder,
    paddingTop: 16,
    marginBottom: 2,
  },
  sectionTitle: {
    color: Colors.text,
    fontSize: 16,
    fontWeight: '800' as const,
    marginBottom: 14,
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputGroupTight: {
    marginTop: 14,
    marginBottom: 8,
  },
  label: {
    color: Colors.text,
    fontSize: 15,
    fontWeight: '700' as const,
    marginBottom: 8,
  },
  inputShell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    backgroundColor: Colors.inputBg,
    borderRadius: 14,
    paddingHorizontal: 14,
    minHeight: 52,
  },
  input: {
    flex: 1,
    color: Colors.text,
    fontSize: 16,
    fontWeight: '600' as const,
    paddingVertical: 12,
  },
  selectInputShell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    backgroundColor: Colors.inputBg,
    borderRadius: 14,
    paddingHorizontal: 14,
    minHeight: 52,
  },
  selectInputShellDisabled: {
    opacity: 0.55,
  },
  selectInputText: {
    flex: 1,
    color: Colors.text,
    fontSize: 16,
    fontWeight: '600' as const,
  },
  placeholderText: {
    color: Colors.textSecondary,
    fontWeight: '600' as const,
  },
  textAreaShell: {
    alignItems: 'flex-start',
    paddingTop: 14,
    paddingBottom: 12,
  },
  textArea: {
    minHeight: 72,
    textAlignVertical: 'top' as const,
  },
  genderRow: {
    flexDirection: 'row',
    gap: 8,
  },
  genderButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    backgroundColor: Colors.inputBg,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  genderButtonActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  genderButtonText: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '700' as const,
  },
  genderButtonTextActive: {
    color: Colors.primary,
  },
  choiceRow: {
    gap: 8,
    paddingRight: 4,
  },
  choicePill: {
    minHeight: 42,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    backgroundColor: Colors.inputBg,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  choicePillActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  choicePillDisabled: {
    opacity: 0.55,
  },
  choicePillText: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '700' as const,
  },
  choicePillTextActive: {
    color: Colors.primary,
  },
  uploadButton: {
    minHeight: 50,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    backgroundColor: Colors.inputBg,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  uploadButtonAttached: {
    borderColor: Colors.accent,
  },
  uploadActionsRow: {
    gap: 10,
  },
  uploadActionButton: {
    minHeight: 58,
  },
  uploadCopy: {
    flex: 1,
  },
  uploadButtonText: {
    color: Colors.textSecondary,
    fontSize: 14,
    fontWeight: '700' as const,
  },
  uploadButtonTextActive: {
    color: Colors.primary,
  },
  uploadHintText: {
    color: Colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 2,
    fontWeight: '600' as const,
  },
  selfiePreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    backgroundColor: Colors.inputBg,
    padding: 10,
    marginTop: 10,
  },
  selfiePreview: {
    width: 58,
    height: 58,
    borderRadius: 12,
    backgroundColor: Colors.card,
  },
  selfiePreviewCopy: {
    flex: 1,
  },
  selfiePreviewTitle: {
    color: Colors.text,
    fontSize: 13,
    fontWeight: '800' as const,
  },
  selfiePreviewText: {
    color: Colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 2,
    fontWeight: '600' as const,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  calendarPanel: {
    width: '100%',
    maxWidth: 390,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    backgroundColor: Colors.surface,
    padding: 18,
  },
  dropdownPanel: {
    width: '100%',
    maxWidth: 390,
    maxHeight: '78%',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    backgroundColor: Colors.surface,
    padding: 18,
  },
  dropdownHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 14,
  },
  dropdownTitle: {
    color: Colors.text,
    fontSize: 20,
    fontWeight: '800' as const,
    marginTop: 4,
  },
  dropdownList: {
    maxHeight: 420,
  },
  dropdownOption: {
    minHeight: 50,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    backgroundColor: Colors.inputBg,
    paddingHorizontal: 14,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  dropdownOptionSelected: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  dropdownOptionText: {
    flex: 1,
    color: Colors.textSecondary,
    fontSize: 14,
    fontWeight: '700' as const,
  },
  dropdownOptionTextSelected: {
    color: Colors.primary,
  },
  calendarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 16,
  },
  calendarEyebrow: {
    color: Colors.accent,
    fontSize: 11,
    fontWeight: '800' as const,
    textTransform: 'uppercase',
  },
  calendarTitle: {
    color: Colors.text,
    fontSize: 20,
    fontWeight: '800' as const,
    marginTop: 4,
  },
  yearPickerHint: {
    color: Colors.accent,
    fontSize: 11,
    fontWeight: '700' as const,
    marginTop: 2,
  },
  calendarCloseButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    backgroundColor: Colors.inputBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calendarNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  calendarNavButton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayButton: {
    minHeight: 38,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    backgroundColor: Colors.inputBg,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayButtonText: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '800' as const,
  },
  weekdayGrid: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  weekdayText: {
    width: `${100 / 7}%`,
    color: Colors.textMuted,
    fontSize: 11,
    fontWeight: '800' as const,
    textAlign: 'center',
    textTransform: 'uppercase',
  },
  dateGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dateCell: {
    width: `${100 / 7}%`,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  dateCellMuted: {
    opacity: 0.45,
  },
  dateCellDisabled: {
    opacity: 0.25,
  },
  dateCellSelected: {
    backgroundColor: Colors.accent,
  },
  dateCellText: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: '700' as const,
  },
  dateCellTextMuted: {
    color: Colors.textSecondary,
  },
  dateCellTextDisabled: {
    color: Colors.textMuted,
  },
  dateCellTextSelected: {
    color: Colors.primary,
    fontWeight: '900' as const,
  },
  selectedDateText: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '700' as const,
    textAlign: 'center',
    marginTop: 14,
  },
  feedback: {
    color: Colors.accent,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 14,
  },
  confirmationCard: {
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    backgroundColor: Colors.inputBg,
    borderRadius: 16,
    padding: 16,
    marginBottom: 18,
  },
  confirmationTitle: {
    color: Colors.text,
    fontSize: 16,
    fontWeight: '700' as const,
    marginBottom: 8,
  },
  confirmationText: {
    color: Colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  confirmationHint: {
    color: Colors.accent,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 10,
  },
  confirmationActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  secondaryButton: {
    flex: 1,
    minHeight: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  secondaryButtonDisabled: {
    opacity: 0.7,
  },
  secondaryButtonText: {
    color: Colors.accent,
    fontSize: 13,
    fontWeight: '700' as const,
    textAlign: 'center',
  },
  linkButton: {
    marginTop: 14,
    alignSelf: 'center',
  },
  linkButtonText: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '600' as const,
  },
  submitButton: {
    backgroundColor: Colors.accent,
    borderRadius: 16,
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    color: Colors.primary,
    fontSize: 15,
    fontWeight: '800' as const,
  },
});
