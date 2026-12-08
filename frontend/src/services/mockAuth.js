
export const mockAuth = {
  async login(identifier, password) {
    if (!identifier.trim() || !password.trim()) {
      throw new Error('Please enter your login details.');
    }

    return {
      access: 'demo-access-token',
      refresh: 'demo-refresh-token',
      user: {
        id: 1,
        email: identifier,
        name: 'DigiMe User',
        roles: ['member'],
      },
    };
  },

  async register(name, email, phone, password, role) {
    if (!name || !email || !password) {
      throw new Error('Please complete all required fields.');
    }

    return {
      success: true,
      verification_required: true,
      email,
      role,
    };
  },

  async forgotPassword(email) {
    if (!email.trim()) {
      throw new Error('Please enter your email address.');
    }

    return { success: true };
  },

  async resetPassword(password, confirmPassword) {
    if (password.length < 8) {
      throw new Error('Password must contain at least 8 characters.');
    }

    if (password !== confirmPassword) {
      throw new Error('Passwords do not match.');
    }

    return { success: true };
  },
};
