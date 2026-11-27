import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

export type Picture = { uri: string; base64: string; mediaType: string };

// Let them pick a screenshot or photo, then shrink it so it uploads quickly
// even on weak signal (and stays under the server's size limit).
export async function pickPicture(): Promise<Picture | null> {
  const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
  if (picked.canceled || !picked.assets[0]) return null;
  const asset = picked.assets[0];

  const actions = asset.width && asset.width > 1100 ? [{ resize: { width: 1100 } }] : [];
  const out = await manipulateAsync(asset.uri, actions, { compress: 0.6, format: SaveFormat.JPEG, base64: true });
  const base64 = out.base64?.replace(/^data:[^,]+,/, '');
  if (!base64) throw new Error('Could not read picture');
  return { uri: out.uri, base64, mediaType: 'image/jpeg' };
}
