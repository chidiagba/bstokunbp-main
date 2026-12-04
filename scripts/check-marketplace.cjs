const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
function load(file, requireModule = require) {
  const output = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const module = { exports: {} };
  new Function('module', 'exports', 'require', output)(module, module.exports, requireModule);
  return module.exports;
}
const { normalizePhone } = load('lib/phone.ts');
const { listingSaveError } = load('lib/vehicleIdentity.ts');
assert.match(listingSaveError({ code: '23514', message: 'Enter the vehicle VIN or chassis number before publishing.' }).message, /VIN or chassis/);
assert.match(listingSaveError({ code: '23505', message: 'duplicate key: listing_vehicle_identities_identifier_key' }).message, /already listed/);
assert.match(listingSaveError({ code: 'PGRST301', message: 'JWT expired' }).message, /sign in again/);
assert.match(listingSaveError(new TypeError('Network request failed')).message, /internet connection/);
assert.equal(listingSaveError({ message: 'Upload failed: Access denied' }).message, 'Upload failed: Access denied');
for (const error of [null, undefined, {}, { message: 123 }]) assert.match(listingSaveError(error).message, /try again/);
for (const value of ['08012345678', '8012345678', '+2348012345678', '2348012345678', '0801 234 5678', '002348012345678', '+234 (0) 8012345678']) {
  assert.equal(normalizePhone(value), '+2348012345678', value);
}
assert.equal(normalizePhone('+447911123456'), '+447911123456');
for (const value of ['', 'abc', '080123', '2340801', '0000', '080123456789']) assert.equal(normalizePhone(value), '', value);
const { matchesVehicleSearch } = load('lib/vehicleSearch.ts');
const vehicle = { title: 'Mercedes Benz ML350', make: 'Mercedes-Benz', model: 'ML350', year: 2014, state: 'Abuja FCT', city: 'Gwarinpa', type: 'suv', condition: 'foreign-used', fuelType: 'petrol', transmission: 'automatic' };
for (const query of ['2014 Mercedes Benz', ' benz 2014 ', 'MERCEDES-BENZ', '2014 Gwarinpa', 'tokunbo SUV', '']) assert.equal(matchesVehicleSearch(vehicle, query), true, query);
for (const query of ['2013 Mercedes Benz', 'Toyota', '2014 diesel']) assert.equal(matchesVehicleSearch(vehicle, query), false, query);
assert.equal(matchesVehicleSearch({ ...vehicle, title: '2013 Mercedes Benz' }, '2013'), false, 'Year field wins over misleading titles');
const { redirectSystemPath } = load('app/+native-intent.tsx');
assert.equal(redirectSystemPath({ path: 'https://bstokunbo.com/vehicle/123', initial: true }), '/vehicle/123');
const spacedBadge = { ...vehicle, title: 'Mercedes-Benz ML 350', model: 'ML 350' };
assert.equal(matchesVehicleSearch(spacedBadge, '2014 ML350'), true);
assert.equal(matchesVehicleSearch(vehicle, '2014 ML 350'), true);
assert.equal(matchesVehicleSearch(spacedBadge, '2014 ML500'), false);
const avante = { ...vehicle, title: 'Hyundai Avante', make: 'Hyundai', model: 'Avante' };
assert.equal(matchesVehicleSearch(avante, 'Hyundai Avante'), true);
assert.equal(matchesVehicleSearch(avante, 'Toyota Avante'), false);
console.log('Phone normalization, multi-term search, year filtering, and vehicle links passed.');

async function checkUploads() {
  let request;
  const platform = { OS: 'ios' };
  const mockFs = {
    FileSystemUploadType: { BINARY_CONTENT: 0 },
    getInfoAsync: async () => ({ exists: true, size: 1024 }),
    uploadAsync: async (...args) => { request = args; return { status: 200, body: '{}' }; },
  };
  const storage = { getPublicUrl: path => ({ data: { publicUrl: `https://storage.example/${path}` } }) };
  const mockClient = {
    auth: { getSession: async () => ({ data: { session: { user: { id: 'dealer' }, access_token: 'test-token' } } }) },
    storage: { from: () => storage },
  };
  const { uploadListingMedia, validateMedia } = load('lib/listingMedia.ts', name => {
    if (name === 'react-native') return { Platform: platform };
    if (name === 'expo-file-system/legacy') return mockFs;
    if (name === 'expo-image-manipulator') return {
      SaveFormat: { JPEG: 'jpeg' },
      manipulateAsync: async () => ({ uri: 'file:///converted.jpg', width: 1600, height: 1000 }),
    };
    if (name === './supabase') return { supabase: mockClient, supabaseUrl: 'https://storage.example', supabaseAnonKey: 'test-key' };
    throw new Error(`Unexpected dependency ${name}`);
  });
  const url = await uploadListingMedia('file:///clip.MOV', 'videos');
  assert.equal(request[2].headers['Content-Type'], 'video/quicktime');
  assert.match(request[0], /vehicle-videos\/dealer\/videos\//);
  assert.match(url, /\.mov$/);
  await uploadListingMedia('file:///photo.heic', 'images', { width: 4000, height: 3000, fileSize: 1024 });
  assert.equal(request[1], 'file:///converted.jpg');
  assert.equal(request[2].headers['Content-Type'], 'image/jpeg');
  assert.match(request[0], /\.jpg$/);
  await assert.rejects(validateMedia('file:///huge.jpg', 'images', { fileSize: 10485761 }), /10 MB/);
  await assert.rejects(validateMedia('file:///huge.mp4', 'videos', { fileSize: 104857601 }), /100 MB/);
  await assert.rejects(validateMedia('file:///empty.jpg', 'images', { fileSize: 0 }), /empty/);
  mockFs.uploadAsync = async () => ({ status: 403, body: '{"message":"Access denied"}' });
  await assert.rejects(uploadListingMedia('file:///photo.jpg', 'images'), /Access denied/);
  mockClient.auth.getSession = async () => ({ data: { session: { user: { id: 'guest', is_anonymous: true }, access_token: 'guest-token' } } });
  await assert.rejects(uploadListingMedia('file:///photo.jpg', 'images'), /sign in/);
  mockClient.auth.getSession = async () => ({ data: { session: null } });
  await assert.rejects(uploadListingMedia('file:///photo.jpg', 'images'), /sign in/);
  assert.equal(await uploadListingMedia('https://storage.example/existing.jpg', 'images'), 'https://storage.example/existing.jpg');
  console.log('MOV content type, file limits, empty files, server failures, session checks, and existing media passed.');
}
checkUploads().catch(error => { console.error(error); process.exitCode = 1; });
