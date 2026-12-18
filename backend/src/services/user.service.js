import cognitoProvider from '../config/cognito.js';
import userRepository from '../repositories/user.repository.js';
import AppError from '../utils/AppError.js';

const userService = {
  async register({ name, email, password, city }) {
    const authResult = await cognitoProvider.signUp({ email, password, name, city });

    const profile = await userRepository.create({
      userId: authResult.userId,
      name,
      email,
      city
    });

    return {
      user: profile,
      userConfirmed: authResult.userConfirmed,
      codeDeliveryDetails: authResult.codeDeliveryDetails,
      ...(authResult.localVerificationCode
        ? { localVerificationCode: authResult.localVerificationCode }
        : {})
    };
  },

  async verifyEmail({ email, code }) {
    return cognitoProvider.confirmSignUp({ email, code });
  },

  async resendVerification({ email }) {
    return cognitoProvider.resendConfirmationCode({ email });
  },

  async login({ email, password }) {
    const tokens = await cognitoProvider.login({ email, password });

    let profile = await userRepository.findById(tokens.userId);
    if (!profile) {
      profile = await userRepository.create({
        userId: tokens.userId,
        name: tokens.name || email.split('@')[0],
        email: (tokens.email || email).toLowerCase(),
        city: tokens.city || ''
      });
    }

    return {
      user: profile,
      tokens: {
        accessToken: tokens.accessToken,
        idToken: tokens.idToken,
        refreshToken: tokens.refreshToken,
        expiresIn: tokens.expiresIn,
        tokenType: tokens.tokenType
      }
    };
  },

  async forgotPassword({ email }) {
    return cognitoProvider.forgotPassword({ email });
  },

  async resetPassword({ email, code, newPassword }) {
    return cognitoProvider.confirmForgotPassword({ email, code, newPassword });
  },

  async refresh({ refreshToken, email }) {
    return cognitoProvider.refresh({ refreshToken, username: email });
  },

  async logout({ accessToken, refreshToken }) {
    return cognitoProvider.logout({ accessToken, refreshToken });
  },

  async getProfile(userId, fallbackClaims = {}) {
    let profile = await userRepository.findById(userId);
    if (!profile && fallbackClaims.email) {
      profile = await userRepository.create({
        userId,
        name: fallbackClaims.name || fallbackClaims.email.split('@')[0],
        email: fallbackClaims.email,
        city: ''
      });
    }
    if (!profile) {
      throw new AppError('User profile not found', 404, 'USER_NOT_FOUND');
    }
    return profile;
  },

  async updateProfile(userId, updates) {
    return userRepository.updateProfile(userId, updates);
  }
};

export default userService;
