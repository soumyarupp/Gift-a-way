import request from 'supertest';
import app from '../../src/app.js';

export const createAuthenticatedUser = async ({ name, email, password = 'Password123', city = 'Kolkata' }) => {
  const regRes = await request(app)
    .post('/api/v1/auth/register')
    .send({ name, email, password, city });

  if (regRes.status !== 201) {
    throw new Error(`Register failed for ${email}: ${JSON.stringify(regRes.body)}`);
  }

  const code = regRes.body.data.localVerificationCode;
  const verifyRes = await request(app)
    .post('/api/v1/auth/verify-email')
    .send({ email, code });

  if (verifyRes.status !== 200) {
    throw new Error(`Verify failed for ${email}: ${JSON.stringify(verifyRes.body)}`);
  }

  const loginRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ email, password });

  if (loginRes.status !== 200) {
    throw new Error(`Login failed for ${email}: ${JSON.stringify(loginRes.body)}`);
  }

  return {
    user: loginRes.body.data.user,
    accessToken: loginRes.body.data.tokens.accessToken,
    refreshToken: loginRes.body.data.tokens.refreshToken
  };
};
