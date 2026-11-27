// Server settings come from the .env file. Names and phone numbers come from the Setup screen.
export const config = {
  apiUrl: process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000',
  appToken: process.env.EXPO_PUBLIC_APP_TOKEN ?? '',
};
