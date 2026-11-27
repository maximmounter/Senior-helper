import { Linking, Platform } from 'react-native';

const isApple = () =>
  Platform.OS === 'ios' || (Platform.OS === 'web' && typeof navigator !== 'undefined' && /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent));

// In the website version, opening the link in the same tab is what makes the phone app open.
const open = (url: string) => {
  if (Platform.OS === 'web' && typeof window !== 'undefined') window.location.href = url;
  else Linking.openURL(url);
};

export const callNumber = (phone: string) => open(`tel:${phone}`);

// Opens Messages with the text already written. They still tap Send themselves.
export const textNumber = (phone: string, body: string) =>
  open(`sms:${phone}${isApple() ? '&' : '?'}body=${encodeURIComponent(body)}`);
