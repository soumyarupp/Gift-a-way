import { describe, test, expect } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { handler } from '../../src/lambda.js';

describe('Health Check & AWS Lambda Handler Integration Tests', () => {
  test('GET /api/v1/health returns 200 and active mode metadata', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('UP');
    expect(res.body.data.service).toBe('gift-a-way-backend');
  });

  test('Lambda handler serves API Gateway proxy event using shared Express app', async () => {
    const apiGatewayEvent = {
      httpMethod: 'GET',
      path: '/api/v1/health',
      headers: {
        Host: 'localhost'
      },
      queryStringParameters: null,
      body: null,
      isBase64Encoded: false,
      requestContext: {
        requestId: 'test-req-id',
        identity: { sourceIp: '127.0.0.1' }
      }
    };

    const response = await handler(apiGatewayEvent, {});
    expect(response.statusCode).toBe(200);
    const parsed = JSON.parse(response.body);
    expect(parsed.success).toBe(true);
    expect(parsed.data.status).toBe('UP');
  });
});
