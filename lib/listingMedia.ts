import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import type { ImagePickerAsset } from 'expo-image-picker';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { supabase, supabaseUrl, supabaseAnonKey } from './supabase';

export const MEDIA_LIMITS = { images: 10 * 1024 * 1024, videos: 100 * 1024 * 1024 };
const MIME_TYPES: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp',
  heic: 'image/heic', heif: 'image/heif', gif: 'image/gif',
  mp4: 'video/mp4', mov: 'video/quicktime', m4v: 'video/x-m4v', webm: 'video/webm', '3gp': 'video/3gpp',
};

export async function validateMedia(uri: string, kind: keyof typeof MEDIA_LIMITS, asset?: ImagePickerAsset) {
  let size = asset?.fileSize;
  if (size === undefined && Platform.OS !== 'web') {
    const info = await FileSystem.getInfoAsync(uri);
    if (!info.exists) throw new Error('The selected file is unavailable. Please select it again.');
    size = info.size;
  }
  if (size === 0) throw new Error('This file is empty. Please select another file.');
  if (size !== undefined && size > MEDIA_LIMITS[kind]) {
    throw new Error(`${kind === 'images' ? 'Photos' : 'Videos'} must be under ${MEDIA_LIMITS[kind] / 1024 / 1024} MB each. Please select a smaller file.`);
  }
}

export async function uploadListingMedia(uri: string, kind: keyof typeof MEDIA_LIMITS, asset?: ImagePickerAsset) {
  if (/^https?:\/\//.test(uri)) return uri;
  await validateMedia(uri, kind, asset);
  const { data: { session }, error: authError } = await supabase.auth.getSession();
  if (authError || !session || session.user.is_anonymous) throw new Error('Please sign in to an account before uploading.');
  if (kind === 'images') {
    const converted = await manipulateAsync(uri, asset?.width && asset.width <= 1600 ? [] : [{ resize: { width: 1600 } }], {
      compress: 0.9, format: SaveFormat.JPEG,
    });
    uri = converted.uri;
    asset = { ...asset, uri, width: converted.width, height: converted.height, fileName: 'listing-photo.jpg', mimeType: 'image/jpeg', fileSize: undefined };
    await validateMedia(uri, kind, asset);
  }
  const extension = (asset?.fileName || uri).split('?')[0].match(/\.([a-z0-9]+)$/i)?.[1]?.toLowerCase();
  const contentType = asset?.mimeType || MIME_TYPES[extension || ''] || (kind === 'images' ? 'image/jpeg' : 'video/mp4');
  const suffix = Object.keys(MIME_TYPES).find(key => MIME_TYPES[key] === contentType);
  if (!suffix || !contentType.startsWith(kind === 'images' ? 'image/' : 'video/')) {
    throw new Error('Unsupported file format. Choose a JPEG/PNG photo or an MP4/MOV video.');
  }
  const bucket = kind === 'images' ? 'vehicle-images' : 'vehicle-videos';
  const path = `${session.user.id}/${kind}/${Date.now()}-${Math.random().toString(36).slice(2)}.${suffix}`;
  if (Platform.OS === 'web') {
    const response = await fetch(uri);
    const blob = await response.blob();
    if (blob.size > MEDIA_LIMITS[kind]) throw new Error(`File exceeds the ${MEDIA_LIMITS[kind] / 1024 / 1024} MB limit.`);
    const { error } = await supabase.storage.from(bucket).upload(path, blob, { contentType });
    if (error) throw new Error(`Upload failed: ${error.message}`);
  } else {
    // Native binary upload avoids holding multiple base64 copies of large videos in JS memory.
    const result = await FileSystem.uploadAsync(`${supabaseUrl}/storage/v1/object/${bucket}/${path}`, uri, {
      httpMethod: 'POST', uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
      headers: { Authorization: `Bearer ${session.access_token}`, apikey: supabaseAnonKey, 'Content-Type': contentType },
    });
    if (result.status < 200 || result.status >= 300) {
      let detail = `server returned ${result.status}`;
      try { detail = JSON.parse(result.body).message || detail; } catch { /* Keep HTTP status. */ }
      throw new Error(`Upload failed: ${detail}. Please retry; your selected files are still here.`);
    }
  }
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}
