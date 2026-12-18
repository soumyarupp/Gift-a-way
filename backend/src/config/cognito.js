import crypto from 'crypto';
import {
  SignUpCommand,
  ConfirmSignUpCommand,
  ResendConfirmationCodeCommand,
  InitiateAuthCommand,
  GlobalSignOutCommand
} from '@aws-sdk/client-cognito-identity-provider';
import { CognitoJwtVerifier } from 'aws-jwt-verify';
import env from './env.js';
import { createCognitoClient } from './aws.js';
import AppError from '../utils/AppError.js';

let cognitoClient = null;
let jwtVerifier = null;

const getCognitoClient = () => {
  if (!cognitoClient) {
    cognitoClient = createCognitoClient();
  }
  return cognitoClient;
};

const getJwtVerifier = () => {
  if (!jwtVerifier) {
    if (!env.cognitoUserPoolId || !env.cognitoClientId) {
      throw new AppError('Cognito User Pool configuration is missing', 500, 'COGNITO_CONFIG_ERROR');
    }
    jwtVerifier = CognitoJwtVerifier.create({
      userPoolId: env.cognitoUserPoolId,
      tokenUse: 'access',
      clientId: env.cognitoClientId
    });
  }
  return jwtVerifier;
};

const computeSecretHash = (username) => {
  if (!env.cognitoClientSecret) return undefined;
  return crypto
    .createHmac('sha256', env.cognitoClientSecret)
    .update(`${username}${env.cognitoClientId}`)
    .digest('base64');
};

/**
 * Local Cognito-compatible simulator used ONLY when AUTH_MODE=local (offline dev & automated tests).
 * Uses Node's built-in crypto for salted scrypt hashes and HMAC-SHA256 JWT tokens.
 */
class LocalCognitoSimulator {
  constructor() {
    this.users = new Map();
    this.refreshTokens = new Map();
    this.revokedTokens = new Set();
  }

  reset() {
    this.users.clear();
    this.refreshTokens.clear();
    this.revokedTokens.clear();
  }

  hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
    const derived = crypto.scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${derived}`;
  }

  verifyPassword(password, storedHash) {
    const [salt, hash] = storedHash.split(':');
    const derived = crypto.scryptSync(password, salt, 64).toString('hex');
    return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(derived, 'hex'));
  }

  signJwt(payload, expiresInSeconds = 3600) {
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const now = Math.floor(Date.now() / 1000);
    const body = Buffer.from(
      JSON.stringify({
        ...payload,
        iat: now,
        exp: now + expiresInSeconds,
        jti: crypto.randomUUID()
      })
    ).toString('base64url');
    const signature = crypto
      .createHmac('sha256', env.localJwtSecret)
      .update(`${header}.${body}`)
      .digest('base64url');
    return `${header}.${body}.${signature}`;
  }

  verifyJwt(token) {
    const parts = token.split('.');
    if (parts.length !== 3) {
      throw new AppError('Invalid token format', 401, 'INVALID_TOKEN');
    }
    const [header, body, signature] = parts;
    const expectedSig = crypto
      .createHmac('sha256', env.localJwtSecret)
      .update(`${header}.${body}`)
      .digest('base64url');

    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      throw new AppError('Invalid token signature', 401, 'INVALID_TOKEN');
    }

    const decoded = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    const now = Math.floor(Date.now() / 1000);
    if (decoded.exp && decoded.exp <= now) {
      throw new AppError('Token has expired', 401, 'TOKEN_EXPIRED');
    }

    if (decoded.jti && this.revokedTokens.has(decoded.jti)) {
      throw new AppError('Token has been revoked', 401, 'TOKEN_REVOKED');
    }

    return decoded;
  }

  async signUp({ email, password, name, city }) {
    const normalizedEmail = email.toLowerCase();
    if (this.users.has(normalizedEmail)) {
      throw new AppError('An account with this email already exists', 409, 'USER_EXISTS');
    }

    const userId = `USER_${crypto.randomUUID()}`;
    const verificationCode = String(Math.floor(100000 + Math.random() * 900000));

    this.users.set(normalizedEmail, {
      userId,
      email: normalizedEmail,
      name,
      city: city || '',
      passwordHash: this.hashPassword(password),
      verified: false,
      verificationCode
    });

    return {
      userId,
      userConfirmed: false,
      codeDeliveryDetails: {
        Destination: normalizedEmail,
        DeliveryMedium: 'EMAIL'
      },
      localVerificationCode: verificationCode
    };
  }

  async confirmSignUp({ email, code }) {
    const normalizedEmail = email.toLowerCase();
    const user = this.users.get(normalizedEmail);
    if (!user) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }
    if (user.verified) {
      return { confirmed: true };
    }
    if (user.verificationCode !== code) {
      throw new AppError('Invalid verification code', 400, 'INVALID_VERIFICATION_CODE');
    }
    user.verified = true;
    return { confirmed: true };
  }

  async resendConfirmationCode({ email }) {
    const normalizedEmail = email.toLowerCase();
    const user = this.users.get(normalizedEmail);
    if (!user) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }
    const newCode = String(Math.floor(100000 + Math.random() * 900000));
    user.verificationCode = newCode;
    return {
      codeDeliveryDetails: { Destination: normalizedEmail, DeliveryMedium: 'EMAIL' },
      localVerificationCode: newCode
    };
  }

  async login({ email, password }) {
    const normalizedEmail = email.toLowerCase();
    const user = this.users.get(normalizedEmail);
    if (!user || !this.verifyPassword(password, user.passwordHash)) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }
    if (!user.verified) {
      throw new AppError('Email address is not verified', 403, 'USER_NOT_CONFIRMED');
    }

    const accessToken = this.signJwt({
      sub: user.userId,
      email: user.email,
      name: user.name,
      token_use: 'access'
    });
    const idToken = this.signJwt({
      sub: user.userId,
      email: user.email,
      name: user.name,
      token_use: 'id'
    });
    const refreshToken = `rt_${crypto.randomBytes(32).toString('hex')}`;
    this.refreshTokens.set(refreshToken, { userId: user.userId, email: user.email });

    return {
      userId: user.userId,
      accessToken,
      idToken,
      refreshToken,
      expiresIn: 3600,
      tokenType: 'Bearer'
    };
  }

  async refresh({ refreshToken }) {
    const stored = this.refreshTokens.get(refreshToken);
    if (!stored) {
      throw new AppError('Invalid or expired refresh token', 401, 'INVALID_REFRESH_TOKEN');
    }
    const user = this.users.get(stored.email);
    if (!user) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }

    const accessToken = this.signJwt({
      sub: user.userId,
      email: user.email,
      name: user.name,
      token_use: 'access'
    });
    const idToken = this.signJwt({
      sub: user.userId,
      email: user.email,
      name: user.name,
      token_use: 'id'
    });

    return {
      accessToken,
      idToken,
      expiresIn: 3600,
      tokenType: 'Bearer'
    };
  }

  async logout({ accessToken, refreshToken }) {
    if (accessToken) {
      try {
        const decoded = this.verifyJwt(accessToken);
        if (decoded.jti) {
          this.revokedTokens.add(decoded.jti);
        }
      } catch {
        // Ignore already expired tokens on logout
      }
    }
    if (refreshToken) {
      this.refreshTokens.delete(refreshToken);
    }
    return { loggedOut: true };
  }
}

const localSimulator = new LocalCognitoSimulator();

const mapCognitoError = (error) => {
  const name = error.name || error.__type;
  switch (name) {
    case 'UsernameExistsException':
      return new AppError('An account with this email already exists', 409, 'USER_EXISTS');
    case 'CodeMismatchException':
      return new AppError('Invalid verification code', 400, 'INVALID_VERIFICATION_CODE');
    case 'ExpiredCodeException':
      return new AppError('Verification code has expired', 400, 'EXPIRED_VERIFICATION_CODE');
    case 'NotAuthorizedException':
      return new AppError('Invalid credentials or unauthorized session', 401, 'INVALID_CREDENTIALS');
    case 'UserNotConfirmedException':
      return new AppError('Email address is not verified', 403, 'USER_NOT_CONFIRMED');
    case 'UserNotFoundException':
      return new AppError('User not found', 404, 'USER_NOT_FOUND');
    case 'InvalidPasswordException':
      return new AppError('Password does not meet Cognito policy requirements', 400, 'INVALID_PASSWORD');
    case 'TooManyRequestsException':
    case 'LimitExceededException':
      return new AppError('Too many authentication requests. Please try again later.', 429, 'RATE_LIMITED');
    default:
      return error instanceof AppError
        ? error
        : new AppError(error.message || 'Authentication service error', 500, 'AUTH_SERVICE_ERROR');
  }
};

const cognitoProvider = {
  localSimulator,

  async signUp({ email, password, name, city }) {
    if (env.authMode === 'local') {
      return localSimulator.signUp({ email, password, name, city });
    }

    try {
      const secretHash = computeSecretHash(email.toLowerCase());
      const command = new SignUpCommand({
        ClientId: env.cognitoClientId,
        Username: email.toLowerCase(),
        Password: password,
        ...(secretHash ? { SecretHash: secretHash } : {}),
        UserAttributes: [
          { Name: 'email', Value: email.toLowerCase() },
          { Name: 'name', Value: name },
          ...(city ? [{ Name: 'custom:city', Value: city }] : [])
        ]
      });
      const result = await getCognitoClient().send(command);
      return {
        userId: result.UserSub,
        userConfirmed: result.UserConfirmed,
        codeDeliveryDetails: result.CodeDeliveryDetails
      };
    } catch (error) {
      throw mapCognitoError(error);
    }
  },

  async confirmSignUp({ email, code }) {
    if (env.authMode === 'local') {
      return localSimulator.confirmSignUp({ email, code });
    }

    try {
      const secretHash = computeSecretHash(email.toLowerCase());
      await getCognitoClient().send(
        new ConfirmSignUpCommand({
          ClientId: env.cognitoClientId,
          Username: email.toLowerCase(),
          ConfirmationCode: code,
          ...(secretHash ? { SecretHash: secretHash } : {})
        })
      );
      return { confirmed: true };
    } catch (error) {
      throw mapCognitoError(error);
    }
  },

  async resendConfirmationCode({ email }) {
    if (env.authMode === 'local') {
      return localSimulator.resendConfirmationCode({ email });
    }

    try {
      const secretHash = computeSecretHash(email.toLowerCase());
      const res = await getCognitoClient().send(
        new ResendConfirmationCodeCommand({
          ClientId: env.cognitoClientId,
          Username: email.toLowerCase(),
          ...(secretHash ? { SecretHash: secretHash } : {})
        })
      );
      return { codeDeliveryDetails: res.CodeDeliveryDetails };
    } catch (error) {
      throw mapCognitoError(error);
    }
  },

  async login({ email, password }) {
    if (env.authMode === 'local') {
      return localSimulator.login({ email, password });
    }

    try {
      const secretHash = computeSecretHash(email.toLowerCase());
      const res = await getCognitoClient().send(
        new InitiateAuthCommand({
          AuthFlow: 'USER_PASSWORD_AUTH',
          ClientId: env.cognitoClientId,
          AuthParameters: {
            USERNAME: email.toLowerCase(),
            PASSWORD: password,
            ...(secretHash ? { SECRET_HASH: secretHash } : {})
          }
        })
      );

      const authResult = res.AuthenticationResult;
      const verifiedPayload = await this.verifyAccessToken(authResult.AccessToken);

      return {
        userId: verifiedPayload.sub,
        accessToken: authResult.AccessToken,
        idToken: authResult.IdToken,
        refreshToken: authResult.RefreshToken,
        expiresIn: authResult.ExpiresIn,
        tokenType: authResult.TokenType
      };
    } catch (error) {
      throw mapCognitoError(error);
    }
  },

  async refresh({ refreshToken, username }) {
    if (env.authMode === 'local') {
      return localSimulator.refresh({ refreshToken });
    }

    try {
      const secretHash = username ? computeSecretHash(username.toLowerCase()) : undefined;
      const res = await getCognitoClient().send(
        new InitiateAuthCommand({
          AuthFlow: 'REFRESH_TOKEN_AUTH',
          ClientId: env.cognitoClientId,
          AuthParameters: {
            REFRESH_TOKEN: refreshToken,
            ...(secretHash ? { SECRET_HASH: secretHash } : {})
          }
        })
      );

      const authResult = res.AuthenticationResult;
      return {
        accessToken: authResult.AccessToken,
        idToken: authResult.IdToken,
        expiresIn: authResult.ExpiresIn,
        tokenType: authResult.TokenType
      };
    } catch (error) {
      throw mapCognitoError(error);
    }
  },

  async logout({ accessToken, refreshToken }) {
    if (env.authMode === 'local') {
      return localSimulator.logout({ accessToken, refreshToken });
    }

    try {
      await getCognitoClient().send(
        new GlobalSignOutCommand({
          AccessToken: accessToken
        })
      );
      return { loggedOut: true };
    } catch (error) {
      throw mapCognitoError(error);
    }
  },

  async verifyAccessToken(token) {
    if (env.authMode === 'local') {
      return localSimulator.verifyJwt(token);
    }

    try {
      return await getJwtVerifier().verify(token);
    } catch (error) {
      if (error.name === 'JwtExpiredError') {
        throw new AppError('Token has expired', 401, 'TOKEN_EXPIRED');
      }
      throw new AppError('Invalid or unauthorized token', 401, 'INVALID_TOKEN');
    }
  }
};

export default cognitoProvider;
