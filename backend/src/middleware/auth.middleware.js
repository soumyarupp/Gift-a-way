import cognitoProvider from '../config/cognito.js';
import AppError from '../utils/AppError.js';

/**
 * Extracts and verifies the Cognito JWT access token from the Authorization header.
 * Never trusts userId sent in request body/params; identity comes solely from the verified token.
 */
export const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new AppError('Authentication token is missing', 401, 'MISSING_TOKEN'));
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return next(new AppError('Authentication token is missing', 401, 'MISSING_TOKEN'));
    }

    const decoded = await cognitoProvider.verifyAccessToken(token);
    if (!decoded || !decoded.sub) {
      return next(new AppError('Invalid token payload', 401, 'INVALID_TOKEN'));
    }

    req.user = {
      userId: decoded.sub,
      email: decoded.email || null,
      name: decoded.name || null,
      tokenUse: decoded.token_use || 'access',
      accessToken: token
    };

    return next();
  } catch (error) {
    return next(error);
  }
};
