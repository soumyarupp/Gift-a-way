export type UserRole = 'organizer' | 'participant' | 'admin';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  department?: string;
  bio?: string;
  giftPreferences?: string;
  avatarInitials: string;
  cognitoSub?: string;
}

export interface AuthSession {
  user: User;
  accessToken: string;
  idToken: string;
  refreshToken?: string;
  expiresAt: number;
  provider: 'demo' | 'cognito';
}

export interface RegisterResponse {
  requiresVerification?: boolean;
  user: User;
  accessToken?: string;
  idToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  provider?: 'demo' | 'cognito';
  localVerificationCode?: string;
}

export type EventStatus =
  | 'Draft'
  | 'Registration Open'
  | 'Matching Complete'
  | 'Active'
  | 'Completed'
  | 'Archived';

export interface SecretSantaEvent {
  id: string;
  name: string;
  description: string;
  eventDate: string;
  registrationDeadline: string;
  minBudget: number;
  maxBudget: number;
  participantLimit: number;
  inviteCode: string;
  status: EventStatus;
  organizerId: string;
  location: string;
  participantCount: number;
  wishlistCompletedCount: number;
  matchingCompleted: boolean;
  createdAt: string;
}

export interface CreateEventPayload {
  name: string;
  description: string;
  eventDate: string;
  registrationDeadline: string;
  minBudget: number;
  maxBudget: number;
  participantLimit: number;
  location: string;
  status?: EventStatus;
}

export type UpdateEventPayload = Partial<CreateEventPayload>;

export type RegistrationStatus = 'Invited' | 'Registered' | 'Withdrawn';
export type WishlistStatus = 'Not Started' | 'In Progress' | 'Completed';
export type GiftStatus = 'Not Purchased' | 'Purchased' | 'Dispatched' | 'Delivered';

export interface Participant {
  id: string;
  eventId: string;
  userId?: string;
  name: string;
  email: string;
  department: string;
  registrationStatus: RegistrationStatus;
  wishlistStatus: WishlistStatus;
  giftStatus: GiftStatus;
  joinedAt: string;
  notes?: string;
}

export interface CreateParticipantPayload {
  name: string;
  email: string;
  department: string;
  registrationStatus?: RegistrationStatus;
}

export interface Restriction {
  id: string;
  eventId: string;
  giverId: string;
  recipientId: string;
  reason: string;
  createdAt: string;
}

export interface CreateRestrictionPayload {
  giverId: string;
  recipientId: string;
  reason: string;
}

export type MatchingRunStatus =
  | 'Not Run'
  | 'In Progress'
  | 'Valid Perfect Matching'
  | 'No Valid Matching'
  | 'Reassigned';

export interface MatchingHistoryEntry {
  id: string;
  eventId: string;
  runAt: string;
  status: MatchingRunStatus;
  participantCount: number;
  restrictionCount: number;
  executionTimeMs: number;
  triggeredBy: string;
  mode: 'Holiday Demo Draw' | 'Magic Gift Draw' | string;
  notes: string;
}

export interface MatchingValidationResult {
  hasPerfectMatching: boolean;
  isolatedGivers: string[];
  isolatedReceivers: string[];
  message: string;
}

export interface MatchingStatusResponse {
  eventId: string;
  status: MatchingRunStatus;
  totalParticipants: number;
  activeParticipants: number;
  totalPossibleEdges: number;
  restrictedEdges: number;
  validEdges: number;
  lastRunAt?: string;
  executionTimeMs?: number;
  isDemoSimulation: boolean;
  validation: MatchingValidationResult;
  history: MatchingHistoryEntry[];
}

export interface DropoutReassignmentResult {
  eventId: string;
  withdrawnParticipantId: string;
  withdrawnParticipantName: string;
  affectedAssignmentsCount: number;
  preservedAssignmentsCount: number;
  reassignmentStatus: 'Success' | 'No Valid Reassignment';
  validation: MatchingValidationResult;
  timestamp: string;
  message: string;
}

export interface ReassignmentHistoryEntry {
  id: string;
  eventId: string;
  participantName: string;
  affectedCount: number;
  preservedCount: number;
  status: 'Success' | 'Failed';
  timestamp: string;
  reason: string;
}

export interface WishlistItem {
  id: string;
  title: string;
  description: string;
  category: 'Books' | 'Tech' | 'Cozy & Home' | 'Food & Drink' | 'Experiences' | 'Other';
  estimatedPrice: number;
  priority: 'Must Have' | 'Would Love' | 'Surprise Me';
  url?: string;
}

export interface ParticipantWishlistSummary {
  participantId: string;
  participantName: string;
  participantEmail: string;
  department: string;
  eventId: string;
  status: WishlistStatus;
  itemCount: number;
  preferencesNote: string;
  updatedAt: string;
  items: WishlistItem[];
}

/**
 * Only returned to the authenticated participant for THEIR OWN assignment.
 * Complete event mappings are never returned by any API.
 */
export interface MyAssignmentResponse {
  eventId: string;
  eventName: string;
  eventDate: string;
  minBudget: number;
  maxBudget: number;
  matchingReady: boolean;
  isRevealed: boolean;
  giftStatus: GiftStatus;
  recipient?: {
    participantId: string;
    name: string;
    department: string;
    bio: string;
    giftPreferences: string;
    wishlistStatus: WishlistStatus;
  };
}

export type NotificationType =
  | 'Registration Confirmation'
  | 'Event Invitation'
  | 'Assignment Ready'
  | 'Wishlist Reminder'
  | 'Event Reminder'
  | 'Dropout Alert'
  | 'Reassignment Update';

export type NotificationChannelStatus = 'Delivered' | 'Queued' | 'Failed';

export interface NotificationItem {
  id: string;
  eventId: string;
  eventName: string;
  type: NotificationType;
  recipientEmail: string;
  recipientName: string;
  subject: string;
  message: string;
  status: NotificationChannelStatus;
  sesMessageId: string;
  sentAt: string;
  read: boolean;
}

export interface AnalyticsOverview {
  totalEvents: number;
  totalParticipants: number;
  matchingSuccessRate: number;
  wishlistCompletionRate: number;
  dropoutRate: number;
  registrationTrends: Array<{ date: string; registrations: number; wishlists: number }>;
  giftStatusBreakdown: Array<{ name: string; value: number; color: string }>;
  eventActivityOverTime: Array<{ month: string; events: number; matches: number; dropouts: number }>;
  wishlistByStatus: Array<{ status: string; count: number }>;
}

export interface SystemMonitoringData {
  totalApiRequests24h: number;
  apiErrorRate: number;
  avgLatencyMs: number;
  lambdaHealth: 'Healthy' | 'Degraded';
  dynamodbStatus: 'Active' | 'Throttled';
  sesBounceRate: number;
  lambdaExecutions: Array<{
    id: string;
    functionName: string;
    status: 'Succeeded' | 'Failed';
    durationMs: number;
    memoryMb: number;
    timestamp: string;
    requestId: string;
  }>;
  apiTrafficSeries: Array<{ hour: string; requests: number; errors: number; p95Ms: number }>;
  databaseOperations: Array<{
    table: string;
    readCapacityUnits: number;
    writeCapacityUnits: number;
    avgLatencyMs: number;
    status: 'Optimal' | 'Elevated';
  }>;
  emailDeliverability: Array<{
    template: string;
    sent: number;
    delivered: number;
    bounced: number;
  }>;
  recentLogs: Array<{
    id: string;
    level: 'INFO' | 'WARN' | 'ERROR';
    service: 'API Gateway' | 'Lambda-Matcher' | 'DynamoDB' | 'Amazon SES' | 'Cognito' | 'Web App' | 'Draw Engine' | 'Mailer' | 'Auth Service' | 'Data Store';
    message: string;
    timestamp: string;
  }>;
}

export interface ActivityFeedItem {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  category: 'event' | 'participant' | 'matching' | 'dropout' | 'wishlist';
}

export interface OrganizerSettings {
  displayName: string;
  organization: string;
  defaultMinBudget: number;
  defaultMaxBudget: number;
  defaultParticipantLimit: number;
  autoSendWishlistReminders: boolean;
  emailNotificationsEnabled: boolean;
  requireEmailVerification: boolean;
  twoFactorReminder: boolean;
}
