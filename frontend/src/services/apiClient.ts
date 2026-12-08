const API_URL = process.env.EXPO_PUBLIC_API_URL;

if (!API_URL) {
  throw new Error('EXPO_PUBLIC_API_URL is not configured');
}

export const AUTH_API = `${API_URL}/api/v1/auth`;
export const HEALTH_API = `${API_URL}/api/v1/health`;