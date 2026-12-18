import { beforeEach } from '@jest/globals';
import { localStore } from '../src/config/localStore.js';
import cognitoProvider from '../src/config/cognito.js';
import notificationService from '../src/services/notification.service.js';

beforeEach(() => {
  localStore.reset();
  cognitoProvider.localSimulator.reset();
  notificationService.clearLocalOutbox();
});
