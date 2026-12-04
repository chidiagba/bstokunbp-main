import { useAuth } from '@/contexts/AuthContext';
import { useNavigation, usePreventRemove } from '@react-navigation/native';
import { listingSaveError } from '@/lib/vehicleIdentity';
import { duplicateMessage } from '@/lib/duplicateDetection';
import ListingOptionPicker from '@/components/ListingOptionPicker';
import VehicleVideo from '@/components/VehicleVideo';
import VehiclePhoto from '@/components/VehiclePhoto';
import { uploadListingMedia, validateMedia } from '@/lib/listingMedia';
import { useEffect, useMemo, useState, useRef } from 'react';
import {
  Alert,
  ActivityIndicator,
  Modal,
  Keyboard,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import AntDesign from '@expo/vector-icons/AntDesign';
import Colors from '@/constants/colors';
import { nigerianStates } from '@/mocks/states';
import { useListings } from '../../contexts/ListingsContext';
import {
  BRAND_MODELS,
  defaultVehicleFeatures,
  VEHICLE_FEATURES,
  VehicleFeatureState,
} from '@/constants/vehicleOptions';

type DropdownKey =
  | 'brand'
  | 'model'
  | 'year'
  | 'vehicleType'
  | 'condition'
  | 'transmission'
  | 'fuelType'
  | 'doors'
  | 'seats'
  | 'color'
  | 'state'
  | 'city';

type OptionFieldProps = {
  label: string;
  value: string;
  placeholder: string;
  onPress: () => void;
  disabled?: boolean;
};

const VEHICLE_TYPES = ['Sedan', 'SUV', 'Truck', 'Bus', 'Van', 'Coupe', 'Convertible', 'Wagon', 'Pickup', 'Minivan'];
const CONDITIONS = ['New', 'Foreign Used', 'Nigerian Used'];
const TRANSMISSIONS = ['Automatic', 'Manual'];
const FUEL_TYPES = ['Diesel', 'Petrol', 'CNG', 'Hybrid', 'Electric'];
const DOORS = ['2', '3', '4', '5'];
const SEATS = ['2', '4', '5', '6', '7', '8'];
const COLORS = [
  'Black',
  'White',
  'Silver',
  'Gray',
  'Blue',
  'Red',
  'Green',
  'Brown',
  'Beige',
  'Gold',
  'Orange',
  'Yellow',
  'Purple',
  'Burgundy',
];
const OTHER_LOCATION_OPTION = 'Other';
const MAX_PHOTOS = 10;
const MAX_VIDEOS = 3;
const REGISTRATION_MONTHS = [
  { label: 'Jan', value: '01' },
  { label: 'Feb', value: '02' },
  { label: 'Mar', value: '03' },
  { label: 'Apr', value: '04' },
  { label: 'May', value: '05' },
  { label: 'Jun', value: '06' },
  { label: 'Jul', value: '07' },
  { label: 'Aug', value: '08' },
  { label: 'Sep', value: '09' },
  { label: 'Oct', value: '10' },
  { label: 'Nov', value: '11' },
  { label: 'Dec', value: '12' },
];

function getRegistrationYears() {
  const currentYear = new Date().getFullYear();
  return Array.from({ length: 45 }, (_, index) => String(currentYear - index));
}

function getVehicleYears() {
  const currentYear = new Date().getFullYear();
  return Array.from({ length: currentYear - 1980 + 2 }, (_, index) => String(currentYear + 1 - index));
}


function parseFirstRegistration(value: string) {
  const match = value.match(/^(\d{4})-(\d{2})/);
  if (!match) {
    return { year: '', month: '' };
  }

  return {
    year: match[1],
    month: match[2],
  };
}

function formatFirstRegistrationDisplay(value: string) {
  const parsed = parseFirstRegistration(value);

  if (!parsed.year || !parsed.month) {
    return '-------- ----';
  }

  const monthLabel = REGISTRATION_MONTHS.find((month) => month.value === parsed.month)?.label;
  return monthLabel ? `${monthLabel} ${parsed.year}` : '-------- ----';
}

function parsePriceInput(value: string) {
  const normalized = value.trim().replace(/,/g, '');

  if (!normalized) {
    return Number.NaN;
  }

  const digitsOnly = normalized.replace(/\D/g, '');
  const parsedNumber = Number(digitsOnly);
  return Number.isFinite(parsedNumber) ? parsedNumber : Number.NaN;
}

function OptionField({ label, value, placeholder, onPress, disabled = false }: OptionFieldProps) {
  return (
    <View style={styles.fieldHalf}>
      <Text style={styles.label}>{label}</Text>
      <TouchableOpacity
        activeOpacity={0.85}
        style={[styles.selectInput, disabled && styles.selectDisabled]}
        onPress={onPress}
        disabled={disabled}
      >
        <Text style={[styles.selectText, !value && styles.placeholderText]}>{value || placeholder}</Text>
        <AntDesign name="down" size={14} color={Colors.textSecondary} />
      </TouchableOpacity>
    </View>
  );
}

export default function CreateListingScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const { isAuthenticated } = useAuth();
  const params = useLocalSearchParams<{ id?: string }>();
  const listingId = typeof params.id === 'string' ? params.id : undefined;
  const { addListing, updateListing, getListingById, isSaving } = useListings();
  const { width } = useWindowDimensions();
  const isTabletUp = width >= 700;
  const isDesktop = width >= 1000;
  const existingListing = getListingById(listingId);
  const isEditMode = Boolean(listingId);

  const [listingTitle, setListingTitle] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('2026');
  const [price, setPrice] = useState('');
  const [vehicleType, setVehicleType] = useState('Sedan');
  const [condition, setCondition] = useState('Nigerian Used');

  const [mileage, setMileage] = useState('0');
  const [firstRegistration, setFirstRegistration] = useState('');
  const [registrationPickerVisible, setRegistrationPickerVisible] = useState(false);
  const [registrationMonth, setRegistrationMonth] = useState('');
  const [registrationYear, setRegistrationYear] = useState('');

  const [transmission, setTransmission] = useState('Automatic');
  const [fuelType, setFuelType] = useState('Petrol');
  const [horsePower, setHorsePower] = useState('');
  const [doors, setDoors] = useState('4');
  const [seats, setSeats] = useState('5');
  const [color, setColor] = useState('Black');

  const [stateName, setStateName] = useState('');
  const [city, setCity] = useState('');
  const [isOtherState, setIsOtherState] = useState(false);
  const [isOtherCity, setIsOtherCity] = useState(false);

  const [description, setDescription] = useState('');
  const mediaAssets = useRef(new Map<string, ImagePicker.ImagePickerAsset>());
  const uploadedMedia = useRef(new Map<string, string>());
  const publishing = useRef(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');
  const [photoUris, setPhotoUris] = useState<string[]>([]);
  const [videoUris, setVideoUris] = useState<string[]>([]);
  const [features, setFeatures] = useState<VehicleFeatureState>(defaultVehicleFeatures);

  const [initialFormSnapshot, setInitialFormSnapshot] = useState<string | null>(null);
  const [hydratedListingId, setHydratedListingId] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const discardPromptOpen = useRef(false);
  const [openDropdown, setOpenDropdown] = useState<DropdownKey | null>(null);
  const registrationYears = useMemo(() => getRegistrationYears(), []);
  const vehicleYears = useMemo(() => getVehicleYears(), []);
  const firstRegistrationDisplay = useMemo(
    () => formatFirstRegistrationDisplay(firstRegistration),
    [firstRegistration]
  );

  const handlePriceChange = (text: string) => {
    const digits = text.replace(/\D/g, '');
    setPrice(digits ? Number(digits).toLocaleString('en-NG') : '');
  };

  const requestLibraryPermission = async () => {
    // Android's system photo picker grants access only to the selected files.
    if (Platform.OS !== 'ios') return true;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission needed', 'Please allow gallery access to upload photos or videos.');
      return false;
    }
    return true;
  };

  const requestCameraPermission = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission needed', 'Please allow camera access to capture photos or videos.');
      return false;
    }
    return true;
  };

  const pickPhotosFromGallery = async () => {
    const hasPermission = await requestLibraryPermission();
    if (!hasPermission) return;

    const remaining = MAX_PHOTOS - photoUris.length;
    if (remaining <= 0) {
      Alert.alert('Limit reached', `You can only upload ${MAX_PHOTOS} photos.`);
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 0.8,
      preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
    });

    if (!result.canceled) {
      for (const asset of result.assets) { await validateMedia(asset.uri, 'images', asset); mediaAssets.current.set(asset.uri, asset); }
      const selectedUris = result.assets.map((asset) => asset.uri);
      if (selectedUris.length === 0) {
        return;
      }

      setPhotoUris((prev) => {
        const merged = [...prev, ...selectedUris];
        return Array.from(new Set(merged)).slice(0, MAX_PHOTOS);
      });
    }
  };

  const takePhotoWithCamera = async () => {
    const hasPermission = await requestCameraPermission();
    if (!hasPermission) return;

    if (photoUris.length >= MAX_PHOTOS) {
      Alert.alert('Limit reached', `You can only upload ${MAX_PHOTOS} photos.`);
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
      preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
    });

    if (!result.canceled) {
      await validateMedia(result.assets[0].uri, 'images', result.assets[0]);
      mediaAssets.current.set(result.assets[0].uri, result.assets[0]);
      setPhotoUris((prev) => [...prev, result.assets[0].uri].slice(0, MAX_PHOTOS));
    }
  };

  const pickVideoFromGallery = async () => {
    const hasPermission = await requestLibraryPermission();
    if (!hasPermission) return;

    if (videoUris.length >= MAX_VIDEOS) {
      Alert.alert('Limit reached', `You can only upload ${MAX_VIDEOS} videos.`);
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Videos,
      quality: 0.8,
      preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
    });

    if (!result.canceled) {
      await validateMedia(result.assets[0].uri, 'videos', result.assets[0]);
      mediaAssets.current.set(result.assets[0].uri, result.assets[0]);
      setVideoUris((prev) => [...prev, result.assets[0].uri].slice(0, MAX_VIDEOS));
    }
  };

  const recordVideoWithCamera = async () => {
    const hasPermission = await requestCameraPermission();
    if (!hasPermission) return;

    if (videoUris.length >= MAX_VIDEOS) {
      Alert.alert('Limit reached', `You can only upload ${MAX_VIDEOS} videos.`);
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Videos,
      quality: 0.8,
      preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
      videoMaxDuration: 120,
    });

    if (!result.canceled) {
      await validateMedia(result.assets[0].uri, 'videos', result.assets[0]);
      mediaAssets.current.set(result.assets[0].uri, result.assets[0]);
      setVideoUris((prev) => [...prev, result.assets[0].uri].slice(0, MAX_VIDEOS));
    }
  };

  const pickSafely = async (action: () => Promise<void>) => {
    if (!isAuthenticated) { router.replace('/auth'); return; }
    try { await action(); } catch (error) { Alert.alert('Unable to select media', error instanceof Error ? error.message : 'Please try selecting the file again.'); }
  };

  const choosePhotoSource = () => {
    if (Platform.OS === 'web') { void pickSafely(pickPhotosFromGallery); return; }
    Alert.alert('Add Photo', 'Choose where to get your photo from.', [
      { text: 'Camera', onPress: () => void pickSafely(takePhotoWithCamera) },
      { text: 'Gallery', onPress: () => void pickSafely(pickPhotosFromGallery) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const chooseVideoSource = () => {
    if (Platform.OS === 'web') { void pickSafely(pickVideoFromGallery); return; }
    Alert.alert('Add Video', 'Choose where to get your video from.', [
      { text: 'Camera', onPress: () => void pickSafely(recordVideoWithCamera) },
      { text: 'Gallery', onPress: () => void pickSafely(pickVideoFromGallery) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const openRegistrationPicker = () => {
    const parsed = parseFirstRegistration(firstRegistration);
    setRegistrationMonth(parsed.month || REGISTRATION_MONTHS[new Date().getMonth()].value);
    setRegistrationYear(parsed.year || String(new Date().getFullYear()));
    setRegistrationPickerVisible(true);
  };

  const applyRegistrationSelection = () => {
    if (!registrationYear || !registrationMonth) {
      setRegistrationPickerVisible(false);
      return;
    }

    setFirstRegistration(`${registrationYear}-${registrationMonth}`);
    setRegistrationPickerVisible(false);
  };

  const uploadLocalMedia = async (uris: string[], folder: 'images' | 'videos') => {
    const urls: string[] = [];
    for (const [index, uri] of uris.entries()) {
      setUploadStatus(`Uploading ${folder === 'images' ? 'photo' : 'video'} ${index + 1} of ${uris.length}…`);
      let url = uploadedMedia.current.get(uri);
      if (!url) {
        url = await uploadListingMedia(uri, folder, mediaAssets.current.get(uri));
        uploadedMedia.current.set(uri, url);
      }
      urls.push(url);
    }
    return urls;
  };

  useEffect(() => {
    if (!existingListing) {
      return;
    }

    setInitialFormSnapshot(null);
    setHydratedListingId(existingListing.id);
    setListingTitle(existingListing.title ?? '');
    setBrand(existingListing.make ?? '');
    setModel(existingListing.model ?? '');
    setYear(String(existingListing.year ?? ''));
    setPrice(String(existingListing.priceValue ?? ''));
    setVehicleType(existingListing.type || 'Sedan');
    setCondition(existingListing.condition || 'Nigerian Used');
    setMileage(String(existingListing.mileage ?? 0));
    setTransmission(existingListing.transmission || 'Automatic');
    setFuelType(existingListing.fuelType || 'Petrol');
    setDoors(String(existingListing.doors ?? 4));
    setSeats(String(existingListing.seats ?? 5));
    setColor(existingListing.color || 'Black');
    const savedState = existingListing.state || '';
    const knownState = nigerianStates.find((item) => item.name === savedState);
    setStateName(savedState);
    setIsOtherState(Boolean(savedState && !knownState));
    setCity(existingListing.city || '');
    setIsOtherCity(Boolean(existingListing.city && (!knownState || !knownState.cities.includes(existingListing.city))));
    setFirstRegistration(existingListing.firstRegistration || '');
    setDescription(existingListing.description || '');
    setPhotoUris(existingListing.imageUrls || []);
    setVideoUris(existingListing.videoUrls || []);
    setFeatures({
      ...defaultVehicleFeatures(),
      ...Object.fromEntries(
        VEHICLE_FEATURES.map(({ key, label }) => [key, existingListing.features.includes(label)])
      ),
      airCondition: existingListing.airCondition || existingListing.features.includes('Air Condition'),
      airSuspension: existingListing.airSuspension,
      airbags: existingListing.airbags,
    });
  }, [existingListing]);

  const formSnapshot = JSON.stringify([
    listingTitle, brand, model, year, price, vehicleType, condition,
    mileage, firstRegistration, transmission, fuelType, horsePower, doors, seats,
    color, stateName, city, isOtherState, isOtherCity, description, photoUris, videoUris, features,
  ]);
  useEffect(() => {
    if (initialFormSnapshot === null && (!isEditMode || hydratedListingId === listingId)) {
      setInitialFormSnapshot(formSnapshot);
    }
  }, [formSnapshot, initialFormSnapshot, isEditMode, hydratedListingId, listingId]);
  const hasUnsavedChanges = initialFormSnapshot !== null && initialFormSnapshot !== formSnapshot;

  usePreventRemove(isAuthenticated && !saved && (hasUnsavedChanges || isPublishing), ({ data }) => {
    if (publishing.current) {
      Alert.alert('Saving listing', 'Please wait for the upload to finish before leaving.');
      return;
    }
    if (discardPromptOpen.current) return;
    discardPromptOpen.current = true;
    Keyboard.dismiss();
    Alert.alert('Discard changes?', 'Your unsaved vehicle details will be lost.', [
      { text: 'Keep editing', style: 'cancel', onPress: () => { discardPromptOpen.current = false; } },
      { text: 'Discard', style: 'destructive', onPress: () => {
        discardPromptOpen.current = false;
        navigation.dispatch(data.action);
      } },
    ], { cancelable: true, onDismiss: () => { discardPromptOpen.current = false; } });
  });
  const cancelListing = () => {
    Keyboard.dismiss();
    if (router.canGoBack()) router.back();
    else router.replace('/my-listings');
  };
  useEffect(() => {
    if (saved) router.replace('/my-listings');
  }, [saved, router]);

  const brandOptions = useMemo(() => Object.keys(BRAND_MODELS).sort((a, b) => a.localeCompare(b)), []);
  const modelOptions = useMemo(() => (brand ? BRAND_MODELS[brand] ?? [] : []), [brand]);
  const stateOptions = useMemo(() => [...nigerianStates.map((item) => item.name), OTHER_LOCATION_OPTION], []);
  const cityOptions = useMemo(() => {
    if (isOtherState) return [OTHER_LOCATION_OPTION];
    const selected = nigerianStates.find((item) => item.name === stateName);
    return selected ? [...selected.cities, OTHER_LOCATION_OPTION] : [];
  }, [isOtherState, stateName]);

  const dropdownConfig = useMemo(() => {
    return {
      brand: { title: 'Select Brand', options: brandOptions, value: brand },
      model: { title: 'Select Model', options: modelOptions, value: model },
      year: { title: 'Select Year', options: vehicleYears, value: year },
      vehicleType: { title: 'Vehicle Type', options: VEHICLE_TYPES, value: vehicleType },
      condition: { title: 'Condition', options: CONDITIONS, value: condition },
      transmission: { title: 'Transmission', options: TRANSMISSIONS, value: transmission },
      fuelType: { title: 'Fuel Type', options: FUEL_TYPES, value: fuelType },
      doors: { title: 'Number of Doors', options: DOORS, value: doors },
      seats: { title: 'Number of Seats', options: SEATS, value: seats },
      color: { title: 'Color', options: COLORS, value: color },
      state: { title: 'Select State', options: stateOptions, value: isOtherState ? OTHER_LOCATION_OPTION : stateName },
      city: { title: 'Select City', options: cityOptions, value: isOtherCity ? OTHER_LOCATION_OPTION : city },
    } as const;
  }, [
    vehicleYears,
    year,
    brand,
    brandOptions,
    city,
    cityOptions,
    color,
    condition,
    doors,
    fuelType,
    isOtherCity,
    isOtherState,
    model,
    modelOptions,
    seats,
    stateName,
    stateOptions,
    transmission,
    vehicleType,
  ]);

  const activeDropdown = openDropdown ? dropdownConfig[openDropdown] : null;

  const toggleFeature = (key: keyof VehicleFeatureState) => {
    setFeatures((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleSelect = (key: DropdownKey, selectedValue: string) => {
    switch (key) {
      case 'brand':
        setBrand(selectedValue);
        setModel('');
        break;
      case 'model':
        setModel(selectedValue);
        break;
      case 'year':
        setYear(selectedValue);
        break;
      case 'vehicleType':
        setVehicleType(selectedValue);
        break;
      case 'condition':
        setCondition(selectedValue);
        break;
      case 'transmission':
        setTransmission(selectedValue);
        break;
      case 'fuelType':
        setFuelType(selectedValue);
        break;
      case 'doors':
        setDoors(selectedValue);
        break;
      case 'seats':
        setSeats(selectedValue);
        break;
      case 'color':
        setColor(selectedValue);
        break;
      case 'state':
        setIsOtherState(selectedValue === OTHER_LOCATION_OPTION);
        setStateName(selectedValue === OTHER_LOCATION_OPTION ? '' : selectedValue);
        setCity('');
        setIsOtherCity(false);
        break;
      case 'city':
        setIsOtherCity(selectedValue === OTHER_LOCATION_OPTION);
        setCity(selectedValue === OTHER_LOCATION_OPTION ? '' : selectedValue);
        break;
      default:
        break;
    }

    setOpenDropdown(null);
  };

  const onPublish = async () => {
    if (publishing.current) return;
    if (!isAuthenticated) { router.replace('/auth'); return; }
    const yearValue = Number(year.trim());
    const priceValue = parsePriceInput(price);
    const mileageValue = Number(mileage.trim() || 0);
    const doorsValue = Number(doors || 4);
    const seatsValue = Number(seats || 5);

    if (!listingTitle.trim() || !brand || !model || !stateName || !city || !yearValue || !priceValue) {
      Alert.alert('Missing required details', 'Please fill all required fields before publishing.');
      return;
    }

    if (!photoUris.length) { Alert.alert('Add photos', 'Please add at least one vehicle photo.'); return; }
    publishing.current = true;
    setIsPublishing(true);
    try {
      const uploadedImages = await uploadLocalMedia(photoUris, 'images');
      const uploadedVideos = await uploadLocalMedia(videoUris, 'videos');
      setUploadStatus('Saving listing…');

      const payload = {
        title: listingTitle,
        price: priceValue,
        make: brand,
        model,
        year: yearValue,
        type: vehicleType,
        condition,
        fuelType,
        transmission,
        mileage: mileageValue,
        doors: doorsValue,
        seats: seatsValue,
        color,
        state: stateName,
        city,
        firstRegistration,
        description,
        airCondition: features.airCondition,
        airSuspension: features.airSuspension,
        airbags: features.airbags,
        features: VEHICLE_FEATURES.filter(({ key }) => features[key]).map(({ label }) => label),
        imageUrls: uploadedImages,
        videoUrls: uploadedVideos,
      };

      if (isEditMode && listingId) {
        const result = await updateListing(listingId, payload);
        Alert.alert('Listing updated', duplicateMessage(result.duplicateStatus));
      } else {
        const result = await addListing(payload);
        Alert.alert('Listing saved', duplicateMessage(result.duplicateStatus));
      }

      setSaved(true);
    } catch (error) {
      Alert.alert('Save failed', listingSaveError(error).message);
    } finally {
      publishing.current = false;
      setIsPublishing(false);
      setUploadStatus('');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.navigationBar}>
        <Text style={styles.navigationTitle}>{isEditMode ? 'Edit Listing' : 'New Listing'}</Text>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Cancel listing" onPress={cancelListing}
          disabled={isPublishing || isSaving} style={[styles.cancelButton, (isPublishing || isSaving) && styles.publishButtonDisabled]}>
          <Text style={styles.cancelText}>Cancel</Text>
        </TouchableOpacity>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={styles.content}>
        <View style={styles.titleRow}>
          <TouchableOpacity accessibilityLabel="Back" onPress={cancelListing} style={styles.backButton}>
            <AntDesign name="left" size={20} color={Colors.text} />
          </TouchableOpacity>
          <View>
            <Text style={[styles.headerTitle, !isTabletUp && styles.headerTitleMobile]}>
              {isEditMode ? 'Edit Your Vehicle' : 'List Your Vehicle'}
            </Text>
            <Text style={styles.subtitle}>Fill in the details below to post your vehicle for sale.</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={[styles.cardTitle, !isTabletUp && styles.cardTitleMobile]}>Basic Information</Text>

          <Text style={styles.label}>Listing Title *</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. 2024 Toyota Camry XSE"
            placeholderTextColor={Colors.textMuted}
            value={listingTitle}
            onChangeText={setListingTitle}
          />

          <View style={[styles.row, !isTabletUp && styles.rowStack]}>
            <OptionField label="Brand *" value={brand} placeholder="Select Brand" onPress={() => setOpenDropdown('brand')} />
            <OptionField
              label="Model *"
              value={model}
              placeholder="Select Model"
              onPress={() => setOpenDropdown('model')}
              disabled={!brand}
            />
          </View>

          <View style={[styles.row, !isTabletUp && styles.rowStack]}>
            <OptionField label="Year *" value={year} placeholder="Select Year" onPress={() => setOpenDropdown('year')} />

            <View style={styles.fieldHalf}>
              <Text style={styles.label}>Price (₦) *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. 28500000"
                placeholderTextColor={Colors.textMuted}
                keyboardType="number-pad"
                value={price}
                onChangeText={handlePriceChange}
              />
            </View>
          </View>

          <View style={[styles.row, !isTabletUp && styles.rowStack]}>
            <OptionField
              label="Vehicle Type"
              value={vehicleType}
              placeholder="Select Vehicle Type"
              onPress={() => setOpenDropdown('vehicleType')}
            />
            <OptionField label="Condition" value={condition} placeholder="Select Condition" onPress={() => setOpenDropdown('condition')} />
          </View>
        </View>

        <View style={styles.card}>
          <Text style={[styles.cardTitle, !isTabletUp && styles.cardTitleMobile]}>Condition Details</Text>
          <View style={[styles.row, !isTabletUp && styles.rowStack]}>
            <View style={styles.fieldHalf}>
              <Text style={styles.label}>Mileage (km)</Text>
              <TextInput style={styles.input} keyboardType="number-pad" value={mileage} onChangeText={setMileage} />
            </View>

            <View style={styles.fieldHalf}>
              <Text style={styles.label}>First Registration</Text>
              <TouchableOpacity activeOpacity={0.85} style={styles.selectInput} onPress={openRegistrationPicker}>
                <Text style={[styles.selectText, !firstRegistration && styles.placeholderText]}>
                  {firstRegistrationDisplay}
                </Text>
                <AntDesign name="calendar" size={16} color={Colors.text} />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={[styles.cardTitle, !isTabletUp && styles.cardTitleMobile]}>Technical Data</Text>
          <View style={[styles.rowThird, !isDesktop && styles.rowThirdWrap]}>
            <View style={[styles.fieldThird, !isDesktop && styles.fieldThirdWide]}>
              <Text style={styles.label}>Transmission</Text>
              <TouchableOpacity activeOpacity={0.85} style={styles.selectInput} onPress={() => setOpenDropdown('transmission')}>
                <Text style={styles.selectText}>{transmission}</Text>
                <AntDesign name="down" size={14} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={[styles.fieldThird, !isDesktop && styles.fieldThirdWide]}>
              <Text style={styles.label}>Fuel Type</Text>
              <TouchableOpacity activeOpacity={0.85} style={styles.selectInput} onPress={() => setOpenDropdown('fuelType')}>
                <Text style={styles.selectText}>{fuelType}</Text>
                <AntDesign name="down" size={14} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={[styles.fieldThird, !isDesktop && styles.fieldThirdWide]}>
              <Text style={styles.label}>Horse Power</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. 203"
                placeholderTextColor={Colors.textMuted}
                keyboardType="number-pad"
                value={horsePower}
                onChangeText={setHorsePower}
              />
            </View>
          </View>

          <View style={[styles.rowThird, !isDesktop && styles.rowThirdWrap]}>
            <View style={[styles.fieldThird, !isDesktop && styles.fieldThirdWide]}>
              <Text style={styles.label}>Number of Doors</Text>
              <TouchableOpacity activeOpacity={0.85} style={styles.selectInput} onPress={() => setOpenDropdown('doors')}>
                <Text style={styles.selectText}>{doors}</Text>
                <AntDesign name="down" size={14} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={[styles.fieldThird, !isDesktop && styles.fieldThirdWide]}>
              <Text style={styles.label}>Number of Seats</Text>
              <TouchableOpacity activeOpacity={0.85} style={styles.selectInput} onPress={() => setOpenDropdown('seats')}>
                <Text style={styles.selectText}>{seats}</Text>
                <AntDesign name="down" size={14} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={[styles.fieldThird, !isDesktop && styles.fieldThirdWide]}>
              <Text style={styles.label}>Color</Text>
              <TouchableOpacity activeOpacity={0.85} style={styles.selectInput} onPress={() => setOpenDropdown('color')}>
                <Text style={styles.selectText}>{color}</Text>
                <AntDesign name="down" size={14} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={[styles.cardTitle, !isTabletUp && styles.cardTitleMobile]}>Features</Text>
          <View style={styles.featureRow}>
            {VEHICLE_FEATURES.map(({ key, label }) => (
              <TouchableOpacity key={key} style={styles.featureItem} onPress={() => toggleFeature(key)}>
                <View style={[styles.checkbox, features[key] && styles.checkboxChecked]}>
                  {features[key] ? <AntDesign name="check" size={12} color="#fff" /> : null}
                </View>
                <Text style={styles.featureText}>{label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.card}>
          <Text style={[styles.cardTitle, !isTabletUp && styles.cardTitleMobile]}>Location</Text>
          <View style={[styles.row, !isTabletUp && styles.rowStack]}>
            <OptionField label="State *" value={stateName} placeholder="Select State" onPress={() => setOpenDropdown('state')} />
            <OptionField
              label="City *"
              value={city}
              placeholder={stateName || isOtherState ? 'Select City' : 'Select State first'}
              onPress={() => setOpenDropdown('city')}
              disabled={!stateName && !isOtherState}
            />
          </View>
          {isOtherState ? (
            <View>
              <Text style={styles.label}>Other State *</Text>
              <TextInput
                style={styles.input}
                value={stateName}
                onChangeText={setStateName}
                placeholder="Enter your state or region"
                placeholderTextColor={Colors.textMuted}
                autoCapitalize="words"
              />
            </View>
          ) : null}
          {isOtherCity ? (
            <View>
              <Text style={styles.label}>Other City/Area *</Text>
              <TextInput
                style={styles.input}
                value={city}
                onChangeText={setCity}
                placeholder="Enter your city or area"
                placeholderTextColor={Colors.textMuted}
                autoCapitalize="words"
              />
            </View>
          ) : null}
        </View>

        <View style={styles.card}>
          <Text style={[styles.cardTitle, !isTabletUp && styles.cardTitleMobile]}>Description</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Describe your vehicle - condition, extras, reason for selling..."
            placeholderTextColor={Colors.textMuted}
            multiline
            numberOfLines={5}
            textAlignVertical="top"
            value={description}
            onChangeText={setDescription}
          />
        </View>

        <View style={styles.card}>
          <Text style={[styles.cardTitle, !isTabletUp && styles.cardTitleMobile]}>Photos ({photoUris.length}/{MAX_PHOTOS})</Text>
          <TouchableOpacity style={styles.uploadBox} onPress={choosePhotoSource}>
            <AntDesign name="upload" size={20} color={Colors.textSecondary} />
            <Text style={styles.uploadText}>Add</Text>
          </TouchableOpacity>
          {photoUris.length > 0 ? (
            <View style={styles.photoGrid}>
              {photoUris.map((uri) => (
                <View key={uri} style={[styles.photoPreview, { width: 160, height: 180 }]}>
                  <VehiclePhoto uri={uri} style={{ width: 160, height: 180 }} />
                  <TouchableOpacity
                    accessibilityLabel="Remove photo"
                    style={styles.removePhotoButton}
                    onPress={() => setPhotoUris((prev) => prev.filter((item) => item !== uri))}
                  >
                    <AntDesign name="close" size={14} color="#fff" />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          ) : null}
          <Text style={styles.uploadHint}>Tap Add to take a photo or select photos from gallery (max 10 MB each)</Text>
          {photoUris.length > 0 ? <Text style={styles.uploadCount}>{photoUris.length} photo(s) selected</Text> : null}
        </View>

        <View style={styles.card}>
          <Text style={[styles.cardTitle, !isTabletUp && styles.cardTitleMobile]}>Videos ({videoUris.length}/{MAX_VIDEOS}) - max 100MB each</Text>
          <TouchableOpacity style={styles.uploadBox} onPress={chooseVideoSource}>
            <AntDesign name="video-camera" size={20} color={Colors.textSecondary} />
            <Text style={styles.uploadText}>Add Video</Text>
          </TouchableOpacity>
          <Text style={styles.uploadHint}>Tap Add Video to record or pick from gallery</Text>
          {videoUris.map((uri, index) => <View key={uri} style={{ padding: 12 }}><VehicleVideo uri={uri} /><Text style={styles.uploadHint}>Video {index + 1}</Text><TouchableOpacity accessibilityLabel={`Remove video ${index + 1}`} onPress={() => setVideoUris(prev => prev.filter(item => item !== uri))}><Text style={styles.uploadHint}>Remove video</Text></TouchableOpacity></View>)}
          {videoUris.length > 0 ? <Text style={styles.uploadCount}>{videoUris.length} video(s) selected</Text> : null}
        </View>

        {uploadStatus ? <Text accessibilityLiveRegion="polite" style={styles.uploadHint}>{uploadStatus}</Text> : null}
        <TouchableOpacity style={[styles.publishButton, (isSaving || isPublishing) && styles.publishButtonDisabled]} onPress={onPublish} disabled={isSaving || isPublishing}>
          {isSaving || isPublishing ? <ActivityIndicator size="small" color="#ffffff" /> : <Text style={styles.publishText}>{isEditMode ? 'Update Listing' : 'Publish Listing'}</Text>}
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" onPress={cancelListing} disabled={isPublishing || isSaving} style={styles.cancelFooter}>
          <Text style={styles.cancelText}>Cancel</Text>
        </TouchableOpacity>
      </ScrollView>

      <Modal
        visible={registrationPickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setRegistrationPickerVisible(false)}
      >
        <TouchableOpacity activeOpacity={1} style={styles.modalBackdrop} onPress={() => setRegistrationPickerVisible(false)}>
          <TouchableOpacity activeOpacity={1} style={styles.modalCard}>
            <Text style={styles.modalTitle}>First Registration</Text>

            <Text style={styles.pickerSectionTitle}>Month</Text>
            <View style={styles.monthGrid}>
              {REGISTRATION_MONTHS.map((month) => {
                const isSelected = registrationMonth === month.value;
                return (
                  <TouchableOpacity
                    key={month.value}
                    style={[styles.monthChip, isSelected && styles.monthChipSelected]}
                    onPress={() => setRegistrationMonth(month.value)}
                  >
                    <Text style={[styles.monthChipText, isSelected && styles.monthChipTextSelected]}>{month.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.pickerSectionTitle}>Year</Text>
            <ScrollView style={styles.yearList} showsVerticalScrollIndicator>
              {registrationYears.map((yearOption) => {
                const isSelected = registrationYear === yearOption;
                return (
                  <TouchableOpacity
                    key={yearOption}
                    style={[styles.yearItem, isSelected && styles.yearItemSelected]}
                    onPress={() => setRegistrationYear(yearOption)}
                  >
                    <Text style={[styles.yearItemText, isSelected && styles.yearItemTextSelected]}>{yearOption}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <View style={styles.pickerActions}>
              <TouchableOpacity style={styles.pickerCancelBtn} onPress={() => setRegistrationPickerVisible(false)}>
                <Text style={styles.pickerCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.pickerApplyBtn} onPress={applyRegistrationSelection}>
                <Text style={styles.pickerApplyText}>Apply</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {openDropdown && activeDropdown && <ListingOptionPicker
        key={openDropdown}
        title={activeDropdown.title}
        options={activeDropdown.options}
        value={activeDropdown.value}
        allowCustom={openDropdown === 'brand' || openDropdown === 'model'}
        onSelect={value => handleSelect(openDropdown, value)}
        onClose={() => setOpenDropdown(null)}
      />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  navigationBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: Colors.cardBorder,
  },
  navigationTitle: { color: Colors.text, fontSize: 18, fontWeight: '700', flex: 1 },
  cancelButton: { minWidth: 76, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  cancelText: { color: Colors.text, fontSize: 16, fontWeight: '700' },
  cancelFooter: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  content: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 1050,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 36,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 6,
  },
  backButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
    marginTop: 2,
  },
  headerTitle: {
    fontSize: 40,
    fontWeight: '700',
    color: Colors.text,
    lineHeight: 44,
  },
  headerTitleMobile: {
    fontSize: 34,
    lineHeight: 38,
  },
  subtitle: {
    color: Colors.textSecondary,
    fontSize: 16,
    marginBottom: 18,
    marginTop: 2,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 24,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  cardTitle: {
    fontSize: 35,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 16,
  },
  cardTitleMobile: {
    fontSize: 30,
  },
  row: {
    flexDirection: 'row',
    gap: 16,
  },
  rowStack: {
    flexDirection: 'column',
    gap: 0,
  },
  rowThird: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 8,
  },
  rowThirdWrap: {
    flexWrap: 'wrap',
    gap: 0,
    marginBottom: 0,
  },
  fieldHalf: {
    flex: 1,
  },
  fieldThird: {
    flex: 1,
    marginBottom: 8,
  },
  fieldThirdWide: {
    minWidth: 230,
  },
  label: {
    color: Colors.text,
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
    marginTop: 8,
  },
  input: {
    backgroundColor: Colors.secondary,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    color: Colors.text,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    fontSize: 15,
  },
  selectInput: {
    backgroundColor: Colors.secondary,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectDisabled: {
    opacity: 0.55,
  },
  selectText: {
    color: Colors.text,
    fontSize: 15,
  },
  placeholderText: {
    color: Colors.textMuted,
  },
  featureRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 10,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 24,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: '#8e939f',
    marginRight: 10,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  checkboxChecked: {
    backgroundColor: '#1a73e8',
    borderColor: '#1a73e8',
  },
  featureText: {
    fontSize: 15,
    color: Colors.text,
  },
  textArea: {
    minHeight: 130,
  },
  uploadBox: {
    width: 170,
    height: 170,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.cardBorder,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 14,
  },
  photoPreview: {
    width: 92,
    height: 92,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: Colors.background,
    position: 'relative',
  },
  photoImage: {
    width: '100%',
    height: '100%',
  },
  removePhotoButton: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
  },
  uploadText: {
    color: Colors.textSecondary,
    fontSize: 18,
    marginTop: 8,
  },
  uploadHint: {
    marginTop: 10,
    color: Colors.textSecondary,
    fontSize: 13,
  },
  uploadCount: {
    marginTop: 6,
    color: Colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  publishButton: {
    marginTop: 6,
    backgroundColor: Colors.accent,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  publishButtonDisabled: {
    opacity: 0.65,
  },
  publishText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: Colors.overlay,
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  modalCard: {
    backgroundColor: Colors.primary,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    maxHeight: '75%',
    padding: 12,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 8,
    paddingHorizontal: 6,
  },
  pickerSectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginTop: 8,
    marginBottom: 8,
    paddingHorizontal: 6,
  },
  monthGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 4,
    marginBottom: 6,
  },
  monthChip: {
    width: '25%',
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 10,
    marginBottom: 6,
  },
  monthChipSelected: {
    backgroundColor: Colors.accent,
  },
  monthChipText: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  monthChipTextSelected: {
    color: '#ffffff',
  },
  yearList: {
    maxHeight: 180,
    marginTop: 2,
  },
  yearItem: {
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  yearItemSelected: {
    backgroundColor: Colors.accent,
  },
  yearItemText: {
    fontSize: 15,
    color: Colors.text,
  },
  yearItemTextSelected: {
    color: '#ffffff',
    fontWeight: '700',
  },
  pickerActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 10,
    paddingHorizontal: 6,
  },
  pickerCancelBtn: {
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  pickerCancelText: {
    color: Colors.text,
    fontWeight: '600',
  },
  pickerApplyBtn: {
    backgroundColor: Colors.accent,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  pickerApplyText: {
    color: '#ffffff',
    fontWeight: '700',
  },
  modalScroll: {
    maxHeight: 460,
  },
  modalItem: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 2,
  },
  modalItemActive: {
    backgroundColor: Colors.accent,
  },
  modalItemText: {
    fontSize: 18,
    color: Colors.text,
  },
  modalItemTextActive: {
    color: '#ffffff',
    fontWeight: '600',
  },
});
