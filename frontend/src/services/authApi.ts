
import { AUTH_API } from './apiClient';

async function apiRequest(
  endpoint: string,
  method = 'POST',
  body?: object
) {
  const response = await fetch(`${AUTH_API}${endpoint}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error: any = new Error(
      data.detail || 'Something went wrong. Please try again.'
    );

    error.status = response.status;
    error.data = data;

    throw error;
  }

  return data;
}

export const authApi = {
  register(data: {
    email: string;
    phone_number: string | null;
    password: string;
    terms_accepted: boolean;
    requested_role: string;
  }) {
    return apiRequest('/register/', 'POST', data);
  },

  login(identifier: string, password: string) {
    return apiRequest('/login/', 'POST', {
      identifier,
      password,
    });
  },

  verifyEmail(token: string) {
    return apiRequest(
      `/verify-email/?token=${encodeURIComponent(token)}`,
      'GET'
    );
  },

  resendVerification(email: string) {
    return apiRequest('/resend-verification/', 'POST', { email });
  },

  forgotPassword(email: string) {
    return apiRequest('/forgot-password/', 'POST', { email });
  },

  resetPassword(token: string, newPassword: string) {
    return apiRequest('/reset-password/', 'POST', {
      token,
      new_password: newPassword,
    });
  },

  refresh(refreshToken: string) {
    return apiRequest('/refresh/', 'POST', {
      refresh: refreshToken,
    });
  },

  logout(refreshToken: string) {
    return apiRequest('/logout/', 'POST', {
      refresh: refreshToken,
    });
  },

  googleLogin(idToken: string) {
    return apiRequest('/google/', 'POST', {
      id_token: idToken,
    });
  },
};
