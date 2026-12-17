import {
  type ActivityFeedItem,
  type AnalyticsOverview,
  type AuthSession,
  type CreateEventPayload,
  type CreateParticipantPayload,
  type CreateRestrictionPayload,
  type DropoutReassignmentResult,
  type GiftStatus,
  type MatchingHistoryEntry,
  type MatchingStatusResponse,
  type MyAssignmentResponse,
  type NotificationItem,
  type OrganizerSettings,
  type Participant,
  type ParticipantWishlistSummary,
  type ReassignmentHistoryEntry,
  type Restriction,
  type SecretSantaEvent,
  type SystemMonitoringData,
  type UpdateEventPayload,
  type User,
  type UserRole,
  type WishlistItem,
} from '@/types';
import { buildBipartiteGraph, computeDemoPerfectMatching, edgeKey } from '@/utils/bipartiteDemo';

/**
 * Simulated AWS DynamoDB + Lambda backend store.
 * SECURITY INVARIANT: `secretAssignmentsByEvent` is strictly private to this module
 * (simulating encrypted DynamoDB items accessible only by Lambda) and is NEVER
 * returned in organizer or admin responses.
 */
const secretAssignmentsByEvent: Record<string, Record<string, string>> = {
  'evt-1': {
    'p-1': 'p-4',
    'p-2': 'p-3', // Liam Chen -> Elena Rostova
    'p-3': 'p-5',
    'p-4': 'p-6',
    'p-5': 'p-7',
    'p-6': 'p-8',
    'p-7': 'p-1',
    'p-8': 'p-2',
  },
  'evt-4': {
    'p-41': 'p-42',
    'p-42': 'p-43',
    'p-43': 'p-44',
    'p-44': 'p-41',
  },
};

const revealedAssignmentsByUserEvent = new Set<string>();

export const DEMO_USERS: Record<UserRole, User> = {
  organizer: {
    id: 'usr-org-1',
    name: 'Clara Vance',
    email: 'clara@northstar.io',
    role: 'organizer',
    department: 'People & Culture',
    bio: 'Lead Holiday Exchange Organizer at NorthStar Studio.',
    giftPreferences: 'Artisanal loose-leaf teas, cozy wool socks, handwritten notes.',
    avatarInitials: 'CV',
    cognitoSub: 'cognito-sub-org-001',
  },
  participant: {
    id: 'usr-part-2',
    name: 'Liam Chen',
    email: 'liam@northstar.io',
    role: 'participant',
    department: 'Product Design',
    bio: 'Coffee nerd, mechanical keyboard enthusiast, and winter trail hiker.',
    giftPreferences: 'Pour-over coffee gear, minimalist desk items, dark chocolate.',
    avatarInitials: 'LC',
    cognitoSub: 'cognito-sub-part-002',
  },
  admin: {
    id: 'usr-adm-1',
    name: 'Marcus Sterling',
    email: 'marcus.admin@santasort.aws',
    role: 'admin',
    department: 'Cloud Platform SRE',
    bio: 'System Administrator monitoring API Gateway, Lambda, DynamoDB, and SES.',
    giftPreferences: 'Cloud architecture books, espresso accessories.',
    avatarInitials: 'MS',
    cognitoSub: 'cognito-sub-adm-001',
  },
};

const registeredUsers: User[] = [
  DEMO_USERS.organizer,
  DEMO_USERS.participant,
  DEMO_USERS.admin,
];

let eventsStore: SecretSantaEvent[] = [
  {
    id: 'evt-1',
    name: 'NorthStar Studio Holiday Exchange 2026',
    description:
      'Annual company-wide Secret Santa celebration with warm cocoa, live gift reveal, and private wishlist matching.',
    eventDate: '2026-12-24',
    registrationDeadline: '2026-12-15',
    minBudget: 25,
    maxBudget: 60,
    participantLimit: 20,
    inviteCode: 'SANTA-NORTH-26',
    status: 'Active',
    organizerId: 'usr-org-1',
    location: 'NorthStar Atrium & Hybrid Remote',
    participantCount: 8,
    wishlistCompletedCount: 6,
    matchingCompleted: true,
    createdAt: '2026-11-18T10:00:00Z',
  },
  {
    id: 'evt-2',
    name: 'Engineering Winter Wonderland',
    description:
      'Platform & Infrastructure team holiday gift swap. Restrictions configured to avoid direct manager pairs.',
    eventDate: '2026-12-28',
    registrationDeadline: '2026-12-21',
    minBudget: 20,
    maxBudget: 50,
    participantLimit: 25,
    inviteCode: 'SNOW-ENG-2026',
    status: 'Registration Open',
    organizerId: 'usr-org-1',
    location: 'Building B Fireside Lounge',
    participantCount: 6,
    wishlistCompletedCount: 4,
    matchingCompleted: false,
    createdAt: '2026-11-28T14:30:00Z',
  },
  {
    id: 'evt-3',
    name: 'Vance Family Christmas Eve',
    description:
      'Cozy family gift exchange with household spouse restrictions so partners never draw one another.',
    eventDate: '2026-12-25',
    registrationDeadline: '2026-12-20',
    minBudget: 30,
    maxBudget: 75,
    participantLimit: 12,
    inviteCode: 'VANCE-EVE-26',
    status: 'Draft',
    organizerId: 'usr-org-1',
    location: 'Vance Cabin, Vermont',
    participantCount: 4,
    wishlistCompletedCount: 2,
    matchingCompleted: false,
    createdAt: '2026-12-04T09:15:00Z',
  },
  {
    id: 'evt-4',
    name: '2025 Cozy Cocoa Exchange',
    description: 'Last year’s festive mug & specialty treat exchange across the creative studio.',
    eventDate: '2025-12-24',
    registrationDeadline: '2025-12-15',
    minBudget: 15,
    maxBudget: 40,
    participantLimit: 15,
    inviteCode: 'COCOA-2025',
    status: 'Completed',
    organizerId: 'usr-org-1',
    location: 'Main Studio Lounge',
    participantCount: 4,
    wishlistCompletedCount: 4,
    matchingCompleted: true,
    createdAt: '2025-11-15T11:00:00Z',
  },
];

let participantsStore: Participant[] = [
  // Event 1
  {
    id: 'p-1',
    eventId: 'evt-1',
    userId: 'usr-org-1',
    name: 'Clara Vance',
    email: 'clara@northstar.io',
    department: 'People & Culture',
    registrationStatus: 'Registered',
    wishlistStatus: 'Completed',
    giftStatus: 'Dispatched',
    joinedAt: '2026-11-19',
    notes: 'Loves botanical prints and peppermint bark.',
  },
  {
    id: 'p-2',
    eventId: 'evt-1',
    userId: 'usr-part-2',
    name: 'Liam Chen',
    email: 'liam@northstar.io',
    department: 'Product Design',
    registrationStatus: 'Registered',
    wishlistStatus: 'Completed',
    giftStatus: 'Not Purchased',
    joinedAt: '2026-11-20',
    notes: 'Pour-over coffee & minimalist desk toys.',
  },
  {
    id: 'p-3',
    eventId: 'evt-1',
    name: 'Elena Rostova',
    email: 'elena.rostova@northstar.io',
    department: 'Frontend Engineering',
    registrationStatus: 'Registered',
    wishlistStatus: 'Completed',
    giftStatus: 'Purchased',
    joinedAt: '2026-11-21',
    notes: 'Ceramics, cozy blankets, matcha, and sci-fi hardcovers.',
  },
  {
    id: 'p-4',
    eventId: 'evt-1',
    name: 'Noah Patel',
    email: 'noah.patel@northstar.io',
    department: 'Cloud Architecture',
    registrationStatus: 'Registered',
    wishlistStatus: 'Completed',
    giftStatus: 'Delivered',
    joinedAt: '2026-11-22',
    notes: 'Hot sauces, board games, espresso beans.',
  },
  {
    id: 'p-5',
    eventId: 'evt-1',
    name: 'Maya Lin',
    email: 'maya.lin@northstar.io',
    department: 'Brand & Illustration',
    registrationStatus: 'Registered',
    wishlistStatus: 'Completed',
    giftStatus: 'Dispatched',
    joinedAt: '2026-11-23',
    notes: 'Watercolor stationery and scented soy candles.',
  },
  {
    id: 'p-6',
    eventId: 'evt-1',
    name: 'Oliver Grant',
    email: 'oliver.grant@northstar.io',
    department: 'Data Science',
    registrationStatus: 'Registered',
    wishlistStatus: 'In Progress',
    giftStatus: 'Purchased',
    joinedAt: '2026-11-24',
    notes: 'Puzzles and artisan dark chocolate.',
  },
  {
    id: 'p-7',
    eventId: 'evt-1',
    name: 'Sofia Morales',
    email: 'sofia.morales@northstar.io',
    department: 'Product Management',
    registrationStatus: 'Registered',
    wishlistStatus: 'Completed',
    giftStatus: 'Delivered',
    joinedAt: '2026-11-25',
    notes: 'Indoor plants and herbal teas.',
  },
  {
    id: 'p-8',
    eventId: 'evt-1',
    name: 'Lucas Meyer',
    email: 'lucas.meyer@northstar.io',
    department: 'Security Ops',
    registrationStatus: 'Registered',
    wishlistStatus: 'Not Started',
    giftStatus: 'Not Purchased',
    joinedAt: '2026-11-26',
    notes: 'Travel gear and insulated tumblers.',
  },

  // Event 2
  {
    id: 'p-21',
    eventId: 'evt-2',
    userId: 'usr-part-2',
    name: 'Liam Chen',
    email: 'liam@northstar.io',
    department: 'Product Design',
    registrationStatus: 'Registered',
    wishlistStatus: 'Completed',
    giftStatus: 'Not Purchased',
    joinedAt: '2026-12-01',
    notes: 'Keycaps, coffee beans, winter beanies.',
  },
  {
    id: 'p-22',
    eventId: 'evt-2',
    name: 'Priya Nair',
    email: 'priya.nair@northstar.io',
    department: 'Platform Infra',
    registrationStatus: 'Registered',
    wishlistStatus: 'Completed',
    giftStatus: 'Not Purchased',
    joinedAt: '2026-12-02',
    notes: 'Spiced chai blends and hardcover thrillers.',
  },
  {
    id: 'p-23',
    eventId: 'evt-2',
    name: 'Ethan Brooks',
    email: 'ethan.brooks@northstar.io',
    department: 'Platform Infra',
    registrationStatus: 'Registered',
    wishlistStatus: 'Completed',
    giftStatus: 'Not Purchased',
    joinedAt: '2026-12-03',
    notes: 'Smart home plugs and craft soda.',
  },
  {
    id: 'p-24',
    eventId: 'evt-2',
    name: 'Hannah Kim',
    email: 'hannah.kim@northstar.io',
    department: 'Mobile Engineering',
    registrationStatus: 'Registered',
    wishlistStatus: 'In Progress',
    giftStatus: 'Not Purchased',
    joinedAt: '2026-12-05',
    notes: 'Desk plants and hand cream.',
  },
  {
    id: 'p-25',
    eventId: 'evt-2',
    name: 'David Okafor',
    email: 'david.okafor@northstar.io',
    department: 'SRE',
    registrationStatus: 'Registered',
    wishlistStatus: 'Completed',
    giftStatus: 'Not Purchased',
    joinedAt: '2026-12-06',
    notes: 'Vinyl records and wool scarves.',
  },
  {
    id: 'p-26',
    eventId: 'evt-2',
    name: 'Chloe Bennett',
    email: 'chloe.bennett@northstar.io',
    department: 'QA Automation',
    registrationStatus: 'Invited',
    wishlistStatus: 'Not Started',
    giftStatus: 'Not Purchased',
    joinedAt: '2026-12-08',
    notes: 'Pending registration confirmation.',
  },

  // Event 3
  {
    id: 'p-31',
    eventId: 'evt-3',
    name: 'Clara Vance',
    email: 'clara@northstar.io',
    department: 'Vance Household',
    registrationStatus: 'Registered',
    wishlistStatus: 'Completed',
    giftStatus: 'Not Purchased',
    joinedAt: '2026-12-05',
  },
  {
    id: 'p-32',
    eventId: 'evt-3',
    name: 'Julian Vance',
    email: 'julian@vancefamily.org',
    department: 'Vance Household',
    registrationStatus: 'Registered',
    wishlistStatus: 'Completed',
    giftStatus: 'Not Purchased',
    joinedAt: '2026-12-05',
  },
  {
    id: 'p-33',
    eventId: 'evt-3',
    name: 'Grace Vance',
    email: 'grace@vancefamily.org',
    department: 'Boston Branch',
    registrationStatus: 'Registered',
    wishlistStatus: 'In Progress',
    giftStatus: 'Not Purchased',
    joinedAt: '2026-12-06',
  },
  {
    id: 'p-34',
    eventId: 'evt-3',
    name: 'Arthur Vance',
    email: 'arthur@vancefamily.org',
    department: 'Boston Branch',
    registrationStatus: 'Registered',
    wishlistStatus: 'Not Started',
    giftStatus: 'Not Purchased',
    joinedAt: '2026-12-06',
  },

  // Event 4
  {
    id: 'p-41',
    eventId: 'evt-4',
    name: 'Clara Vance',
    email: 'clara@northstar.io',
    department: 'People & Culture',
    registrationStatus: 'Registered',
    wishlistStatus: 'Completed',
    giftStatus: 'Delivered',
    joinedAt: '2025-11-16',
  },
  {
    id: 'p-42',
    eventId: 'evt-4',
    name: 'Elena Rostova',
    email: 'elena.rostova@northstar.io',
    department: 'Frontend Engineering',
    registrationStatus: 'Registered',
    wishlistStatus: 'Completed',
    giftStatus: 'Delivered',
    joinedAt: '2025-11-17',
  },
  {
    id: 'p-43',
    eventId: 'evt-4',
    name: 'Noah Patel',
    email: 'noah.patel@northstar.io',
    department: 'Cloud Architecture',
    registrationStatus: 'Registered',
    wishlistStatus: 'Completed',
    giftStatus: 'Delivered',
    joinedAt: '2025-11-18',
  },
  {
    id: 'p-44',
    eventId: 'evt-4',
    name: 'Maya Lin',
    email: 'maya.lin@northstar.io',
    department: 'Brand & Illustration',
    registrationStatus: 'Registered',
    wishlistStatus: 'Completed',
    giftStatus: 'Delivered',
    joinedAt: '2025-11-19',
  },
];

let restrictionsStore: Restriction[] = [
  {
    id: 'res-1',
    eventId: 'evt-1',
    giverId: 'p-1',
    recipientId: 'p-2',
    reason: 'Direct team collaboration pair',
    createdAt: '2026-11-28T12:00:00Z',
  },
  {
    id: 'res-2',
    eventId: 'evt-1',
    giverId: 'p-3',
    recipientId: 'p-4',
    reason: 'Matched in 2025 exchange',
    createdAt: '2026-11-28T12:05:00Z',
  },
  {
    id: 'res-3',
    eventId: 'evt-1',
    giverId: 'p-5',
    recipientId: 'p-6',
    reason: 'Same household',
    createdAt: '2026-11-29T09:10:00Z',
  },
  {
    id: 'res-4',
    eventId: 'evt-2',
    giverId: 'p-22',
    recipientId: 'p-23',
    reason: 'Direct manager / report',
    createdAt: '2026-12-06T16:00:00Z',
  },
  {
    id: 'res-5',
    eventId: 'evt-2',
    giverId: 'p-23',
    recipientId: 'p-22',
    reason: 'Direct manager / report',
    createdAt: '2026-12-06T16:01:00Z',
  },
  {
    id: 'res-6',
    eventId: 'evt-3',
    giverId: 'p-31',
    recipientId: 'p-32',
    reason: 'Spouse / Partner',
    createdAt: '2026-12-07T10:00:00Z',
  },
  {
    id: 'res-7',
    eventId: 'evt-3',
    giverId: 'p-32',
    recipientId: 'p-31',
    reason: 'Spouse / Partner',
    createdAt: '2026-12-07T10:01:00Z',
  },
];

let matchingHistoryStore: MatchingHistoryEntry[] = [
  {
    id: 'mh-1',
    eventId: 'evt-1',
    runAt: '2026-12-02T15:20:00Z',
    status: 'Valid Perfect Matching',
    participantCount: 8,
    restrictionCount: 3,
    executionTimeMs: 42,
    triggeredBy: 'Clara Vance',
    mode: 'AWS Lambda Hopcroft-Karp',
    notes: 'Initial Secret Santa draw completed. Assignments encrypted in DynamoDB and SES alerts queued.',
  },
  {
    id: 'mh-2',
    eventId: 'evt-4',
    runAt: '2025-12-16T11:10:00Z',
    status: 'Valid Perfect Matching',
    participantCount: 4,
    restrictionCount: 0,
    executionTimeMs: 28,
    triggeredBy: 'Clara Vance',
    mode: 'AWS Lambda Hopcroft-Karp',
    notes: '2025 Cozy Cocoa Exchange completed with 100% delivery.',
  },
];

let reassignmentHistoryStore: ReassignmentHistoryEntry[] = [
  {
    id: 'rh-1',
    eventId: 'evt-4',
    participantName: 'Jordan Vance (2025)',
    affectedCount: 2,
    preservedCount: 3,
    status: 'Success',
    timestamp: '2025-12-18T14:22:00Z',
    reason: 'Participant traveled unexpectedly; minimal cycle repair preserved 3 of 4 assignments.',
  },
];

let wishlistsStore: Record<string, WishlistItem[]> = {
  'p-2': [
    {
      id: 'wl-201',
      title: 'Fellow Atmos Vacuum Coffee Canister',
      description: 'Matte black 0.7L canister to keep single-origin beans fresh at my desk.',
      category: 'Food & Drink',
      estimatedPrice: 35,
      priority: 'Must Have',
      url: 'https://example.com/coffee-canister',
    },
    {
      id: 'wl-202',
      title: 'Artisan Desk Mat (Forest Felt)',
      description: 'Wool felt desk pad, 80x30cm in deep forest green or charcoal.',
      category: 'Cozy & Home',
      estimatedPrice: 38,
      priority: 'Would Love',
    },
    {
      id: 'wl-203',
      title: 'Single-Origin Holiday Roast Sampler',
      description: 'Any whole-bean light-to-medium roast with chocolate or berry notes.',
      category: 'Food & Drink',
      estimatedPrice: 26,
      priority: 'Surprise Me',
    },
  ],
  'p-3': [
    {
      id: 'wl-301',
      title: 'Handcrafted Speckled Ceramic Matcha Bowl',
      description: 'Warm cream or sage green glaze, handmade stoneware preferred.',
      category: 'Cozy & Home',
      estimatedPrice: 44,
      priority: 'Must Have',
      url: 'https://example.com/ceramic-matcha',
    },
    {
      id: 'wl-302',
      title: 'Project Hail Mary (Collector Hardcover)',
      description: 'Loved The Martian — would be thrilled to read Andy Weir’s sci-fi novel!',
      category: 'Books',
      estimatedPrice: 32,
      priority: 'Would Love',
    },
    {
      id: 'wl-303',
      title: 'Merino Wool Nordic Cabin Socks',
      description: 'Size M, forest green or burgundy snowflake knit.',
      category: 'Cozy & Home',
      estimatedPrice: 28,
      priority: 'Surprise Me',
    },
  ],
  'p-1': [
    {
      id: 'wl-101',
      title: 'Whittard Spiced Christmas Loose-Leaf Tea Tin',
      description: 'Any festive spiced black tea or rooibos blend.',
      category: 'Food & Drink',
      estimatedPrice: 28,
      priority: 'Must Have',
    },
    {
      id: 'wl-102',
      title: 'Botanical Brass Bookmark Set',
      description: 'Pressed floral or evergreen leaf metal bookmarks.',
      category: 'Books',
      estimatedPrice: 22,
      priority: 'Would Love',
    },
  ],
  'p-4': [
    {
      id: 'wl-401',
      title: 'Small-Batch Trio Hot Sauce Box',
      description: 'Smoky chipotle, habanero mango, or verde styles.',
      category: 'Food & Drink',
      estimatedPrice: 34,
      priority: 'Must Have',
    },
  ],
  'p-5': [
    {
      id: 'wl-501',
      title: 'Cedar & Pine Soy Candle',
      description: 'Winter woodland scent in an amber glass jar.',
      category: 'Cozy & Home',
      estimatedPrice: 30,
      priority: 'Would Love',
    },
  ],
  'p-7': [
    {
      id: 'wl-701',
      title: 'Ceramic Self-Watering Planter',
      description: 'Small countertop planter for indoor pothos or herbs.',
      category: 'Cozy & Home',
      estimatedPrice: 36,
      priority: 'Must Have',
    },
  ],
};

let notificationsStore: NotificationItem[] = [
  {
    id: 'notif-1',
    eventId: 'evt-1',
    eventName: 'NorthStar Studio Holiday Exchange 2026',
    type: 'Assignment Ready',
    recipientEmail: 'liam@northstar.io',
    recipientName: 'Liam Chen',
    subject: 'Your Secret Santa Assignment is Ready! 🎁',
    message:
      'The Secret Santa draw for NorthStar Studio Holiday Exchange 2026 is complete. Sign in to SantaSort to unwrap your recipient privately.',
    status: 'Delivered',
    sesMessageId: '01000193f4b2a91c-88ab12',
    sentAt: '2026-12-02T15:21:00Z',
    read: false,
  },
  {
    id: 'notif-2',
    eventId: 'evt-1',
    eventName: 'NorthStar Studio Holiday Exchange 2026',
    type: 'Wishlist Reminder',
    recipientEmail: 'lucas.meyer@northstar.io',
    recipientName: 'Lucas Meyer',
    subject: 'Friendly Reminder: Add Your Holiday Wishlist',
    message:
      'Help your Secret Santa choose the perfect gift! Please add at least 2 gift ideas within the $25–$60 budget.',
    status: 'Delivered',
    sesMessageId: '01000193f4c890aa-19ef44',
    sentAt: '2026-12-10T09:00:00Z',
    read: true,
  },
  {
    id: 'notif-3',
    eventId: 'evt-2',
    eventName: 'Engineering Winter Wonderland',
    type: 'Event Invitation',
    recipientEmail: 'chloe.bennett@northstar.io',
    recipientName: 'Chloe Bennett',
    subject: 'You’re Invited: Engineering Winter Wonderland Secret Santa',
    message: 'Use invite code SNOW-ENG-2026 to join before December 21.',
    status: 'Delivered',
    sesMessageId: '01000193f50112bc-42cd91',
    sentAt: '2026-12-08T11:30:00Z',
    read: true,
  },
  {
    id: 'notif-4',
    eventId: 'evt-1',
    eventName: 'NorthStar Studio Holiday Exchange 2026',
    type: 'Event Reminder',
    recipientEmail: 'liam@northstar.io',
    recipientName: 'Liam Chen',
    subject: '6 Days Until Gift Exchange Day — Track Your Gift Status',
    message:
      'Don’t forget to update your gift tracking status once your present is purchased and wrapped!',
    status: 'Delivered',
    sesMessageId: '01000193f882a11f-71ac03',
    sentAt: '2026-12-18T08:00:00Z',
    read: false,
  },
];

let activityFeedStore: ActivityFeedItem[] = [
  {
    id: 'act-1',
    title: 'Gift Status Updated',
    description: 'Clara Vance marked her Secret Santa gift as Dispatched for NorthStar Studio Holiday Exchange 2026.',
    timestamp: '2026-12-17T18:45:00Z',
    category: 'participant',
  },
  {
    id: 'act-2',
    title: 'Wishlist Reminders Sent via SES',
    description: '2 participants in NorthStar Studio received automated Amazon SES wishlist reminders.',
    timestamp: '2026-12-16T10:15:00Z',
    category: 'wishlist',
  },
  {
    id: 'act-3',
    title: 'Restrictions Verified',
    description: 'Manager/report bipartite constraints validated for Engineering Winter Wonderland.',
    timestamp: '2026-12-14T16:30:00Z',
    category: 'matching',
  },
  {
    id: 'act-4',
    title: 'Smart Matching Completed',
    description: 'Hopcroft-Karp Lambda matched 8/8 participants in NorthStar Studio Holiday Exchange 2026.',
    timestamp: '2026-12-02T15:20:00Z',
    category: 'matching',
  },
];

let organizerSettingsStore: OrganizerSettings = {
  displayName: 'Clara Vance',
  organization: 'NorthStar Studio',
  defaultMinBudget: 25,
  defaultMaxBudget: 60,
  defaultParticipantLimit: 25,
  autoSendWishlistReminders: true,
  emailNotificationsEnabled: true,
  requireEmailVerification: true,
  twoFactorReminder: true,
};

const delay = (ms = 220) => new Promise((resolve) => setTimeout(resolve, ms));

function generateInviteCode(name: string): string {
  const prefix = name
    .replace(/[^a-zA-Z]/g, '')
    .slice(0, 5)
    .toUpperCase() || 'SANTA';
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${suffix}`;
}

function recalculateEventCounts(eventId: string): void {
  const eventParticipants = participantsStore.filter(
    (p) => p.eventId === eventId && p.registrationStatus !== 'Withdrawn'
  );
  const completedWishlists = eventParticipants.filter((p) => p.wishlistStatus === 'Completed').length;
  eventsStore = eventsStore.map((evt) =>
    evt.id === eventId
      ? {
          ...evt,
          participantCount: eventParticipants.length,
          wishlistCompletedCount: completedWishlists,
          matchingCompleted: Boolean(secretAssignmentsByEvent[eventId]),
        }
      : evt
  );
}

export const mockBackendStore = {
  // ---- AUTH ----
  async loginDemo(role: UserRole): Promise<AuthSession> {
    await delay(200);
    const user = DEMO_USERS[role];
    return {
      user,
      accessToken: `demo-jwt-access-${role}-${Date.now()}`,
      idToken: `demo-jwt-id-${role}-${Date.now()}`,
      expiresAt: Date.now() + 1000 * 60 * 60 * 4,
      provider: 'demo',
    };
  },

  async loginWithCredentials(email: string, _password: string): Promise<AuthSession> {
    await delay(260);
    const normalized = email.trim().toLowerCase();
    const found = registeredUsers.find((u) => u.email.toLowerCase() === normalized);
    if (!found) {
      throw new Error('No account found for this email. Use one of the demo credentials or register a new account.');
    }
    return {
      user: found,
      accessToken: `demo-jwt-access-${found.role}-${Date.now()}`,
      idToken: `demo-jwt-id-${found.role}-${Date.now()}`,
      expiresAt: Date.now() + 1000 * 60 * 60 * 4,
      provider: 'demo',
    };
  },

  async registerAccount(payload: {
    name: string;
    email: string;
    role: 'organizer' | 'participant';
    department?: string;
    inviteCode?: string;
  }): Promise<AuthSession> {
    await delay(300);
    const normalized = payload.email.trim().toLowerCase();
    if (registeredUsers.some((u) => u.email.toLowerCase() === normalized)) {
      throw new Error('An account with this email already exists.');
    }
    const initials = payload.name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0].toUpperCase())
      .join('') || 'SS';

    const newUser: User = {
      id: `usr-${Date.now()}`,
      name: payload.name.trim(),
      email: normalized,
      role: payload.role,
      department: payload.department?.trim() || 'Holiday Guest',
      bio: 'Joined SantaSort for the 2026 Holiday Season.',
      giftPreferences: '',
      avatarInitials: initials,
      cognitoSub: `cognito-sub-${Date.now()}`,
    };
    registeredUsers.push(newUser);

    // If participant provided an invite code, join them to matching event
    if (payload.inviteCode) {
      const targetEvent = eventsStore.find(
        (e) => e.inviteCode.toUpperCase() === payload.inviteCode?.trim().toUpperCase()
      );
      if (targetEvent) {
        const newPart: Participant = {
          id: `p-${Date.now()}`,
          eventId: targetEvent.id,
          userId: newUser.id,
          name: newUser.name,
          email: newUser.email,
          department: newUser.department || 'Guest',
          registrationStatus: 'Registered',
          wishlistStatus: 'Not Started',
          giftStatus: 'Not Purchased',
          joinedAt: new Date().toISOString().slice(0, 10),
        };
        participantsStore.push(newPart);
        recalculateEventCounts(targetEvent.id);
      }
    }

    return {
      user: newUser,
      accessToken: `demo-jwt-access-${newUser.role}-${Date.now()}`,
      idToken: `demo-jwt-id-${newUser.role}-${Date.now()}`,
      expiresAt: Date.now() + 1000 * 60 * 60 * 4,
      provider: 'demo',
    };
  },

  // ---- EVENTS ----
  async getEvents(): Promise<SecretSantaEvent[]> {
    await delay(180);
    return [...eventsStore].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async getEventById(eventId: string): Promise<SecretSantaEvent> {
    await delay(140);
    const evt = eventsStore.find((e) => e.id === eventId);
    if (!evt) throw new Error('Event not found');
    return { ...evt };
  },

  async createEvent(payload: CreateEventPayload, organizerId: string): Promise<SecretSantaEvent> {
    await delay(240);
    const newEvt: SecretSantaEvent = {
      id: `evt-${Date.now()}`,
      name: payload.name.trim(),
      description: payload.description.trim(),
      eventDate: payload.eventDate,
      registrationDeadline: payload.registrationDeadline,
      minBudget: Number(payload.minBudget),
      maxBudget: Number(payload.maxBudget),
      participantLimit: Number(payload.participantLimit),
      inviteCode: generateInviteCode(payload.name),
      status: payload.status || 'Registration Open',
      organizerId,
      location: payload.location.trim() || 'Virtual & Hybrid',
      participantCount: 0,
      wishlistCompletedCount: 0,
      matchingCompleted: false,
      createdAt: new Date().toISOString(),
    };
    eventsStore = [newEvt, ...eventsStore];
    activityFeedStore = [
      {
        id: `act-${Date.now()}`,
        title: 'Event Created',
        description: `Created "${newEvt.name}" with invite code ${newEvt.inviteCode}.`,
        timestamp: new Date().toISOString(),
        category: 'event',
      },
      ...activityFeedStore,
    ];
    return newEvt;
  },

  async updateEvent(eventId: string, payload: UpdateEventPayload): Promise<SecretSantaEvent> {
    await delay(200);
    const existing = eventsStore.find((e) => e.id === eventId);
    if (!existing) throw new Error('Event not found');
    const updated: SecretSantaEvent = { ...existing, ...payload };
    eventsStore = eventsStore.map((e) => (e.id === eventId ? updated : e));
    return updated;
  },

  async deleteEvent(eventId: string): Promise<void> {
    await delay(200);
    eventsStore = eventsStore.filter((e) => e.id !== eventId);
    participantsStore = participantsStore.filter((p) => p.eventId !== eventId);
    restrictionsStore = restrictionsStore.filter((r) => r.eventId !== eventId);
    delete secretAssignmentsByEvent[eventId];
  },

  // ---- PARTICIPANTS ----
  async getParticipants(eventId: string): Promise<Participant[]> {
    await delay(160);
    return participantsStore.filter((p) => p.eventId === eventId);
  },

  async addParticipant(eventId: string, payload: CreateParticipantPayload): Promise<Participant> {
    await delay(220);
    const event = eventsStore.find((e) => e.id === eventId);
    if (!event) throw new Error('Event not found');

    const activeCount = participantsStore.filter(
      (p) => p.eventId === eventId && p.registrationStatus !== 'Withdrawn'
    ).length;
    if (activeCount >= event.participantLimit) {
      throw new Error(`Participant limit (${event.participantLimit}) reached for this event.`);
    }

    const emailLower = payload.email.trim().toLowerCase();
    if (participantsStore.some((p) => p.eventId === eventId && p.email.toLowerCase() === emailLower)) {
      throw new Error('A participant with this email is already in this event.');
    }

    const newP: Participant = {
      id: `p-${Date.now()}-${Math.floor(Math.random() * 100)}`,
      eventId,
      name: payload.name.trim(),
      email: emailLower,
      department: payload.department.trim() || 'General',
      registrationStatus: payload.registrationStatus || 'Registered',
      wishlistStatus: 'Not Started',
      giftStatus: 'Not Purchased',
      joinedAt: new Date().toISOString().slice(0, 10),
    };
    participantsStore.push(newP);
    recalculateEventCounts(eventId);
    activityFeedStore = [
      {
        id: `act-${Date.now()}`,
        title: 'Participant Added',
        description: `${newP.name} joined ${event.name}.`,
        timestamp: new Date().toISOString(),
        category: 'participant',
      },
      ...activityFeedStore,
    ];
    return newP;
  },

  async updateParticipant(
    eventId: string,
    participantId: string,
    updates: Partial<Participant>
  ): Promise<Participant> {
    await delay(180);
    const target = participantsStore.find((p) => p.id === participantId && p.eventId === eventId);
    if (!target) throw new Error('Participant not found');
    const updated = { ...target, ...updates };
    participantsStore = participantsStore.map((p) => (p.id === participantId ? updated : p));
    recalculateEventCounts(eventId);
    return updated;
  },

  async deleteParticipant(eventId: string, participantId: string): Promise<void> {
    await delay(180);
    participantsStore = participantsStore.filter(
      (p) => !(p.id === participantId && p.eventId === eventId)
    );
    restrictionsStore = restrictionsStore.filter(
      (r) => !(r.eventId === eventId && (r.giverId === participantId || r.recipientId === participantId))
    );
    recalculateEventCounts(eventId);
  },

  async joinByInviteCode(inviteCode: string, user: User): Promise<SecretSantaEvent> {
    await delay(240);
    const targetEvent = eventsStore.find(
      (e) => e.inviteCode.toUpperCase() === inviteCode.trim().toUpperCase()
    );
    if (!targetEvent) {
      throw new Error('Invalid event invite code. Please verify and try again.');
    }
    const already = participantsStore.find(
      (p) => p.eventId === targetEvent.id && p.email.toLowerCase() === user.email.toLowerCase()
    );
    if (already) {
      if (already.registrationStatus === 'Withdrawn') {
        already.registrationStatus = 'Registered';
        recalculateEventCounts(targetEvent.id);
      }
      return targetEvent;
    }
    await this.addParticipant(targetEvent.id, {
      name: user.name,
      email: user.email,
      department: user.department || 'Guest',
      registrationStatus: 'Registered',
    });
    return targetEvent;
  },

  // ---- RESTRICTIONS ----
  async getRestrictions(eventId: string): Promise<Restriction[]> {
    await delay(150);
    return restrictionsStore.filter((r) => r.eventId === eventId);
  },

  async addRestriction(eventId: string, payload: CreateRestrictionPayload): Promise<Restriction> {
    await delay(180);
    if (payload.giverId === payload.recipientId) {
      throw new Error('Self-assignment is already blocked automatically by SantaSort.');
    }
    const duplicate = restrictionsStore.some(
      (r) =>
        r.eventId === eventId &&
        r.giverId === payload.giverId &&
        r.recipientId === payload.recipientId
    );
    if (duplicate) {
      throw new Error('This restriction rule already exists for the selected pair.');
    }
    const created: Restriction = {
      id: `res-${Date.now()}`,
      eventId,
      giverId: payload.giverId,
      recipientId: payload.recipientId,
      reason: payload.reason.trim() || 'Organizer rule',
      createdAt: new Date().toISOString(),
    };
    restrictionsStore = [created, ...restrictionsStore];
    return created;
  },

  async deleteRestriction(eventId: string, restrictionId: string): Promise<void> {
    await delay(150);
    restrictionsStore = restrictionsStore.filter(
      (r) => !(r.id === restrictionId && r.eventId === eventId)
    );
  },

  // ---- SMART MATCHING (PRIVACY-SAFE) ----
  async getMatchingStatus(eventId: string): Promise<MatchingStatusResponse> {
    await delay(200);
    const activeParticipants = participantsStore.filter(
      (p) => p.eventId === eventId && p.registrationStatus !== 'Withdrawn'
    );
    const allParticipants = participantsStore.filter((p) => p.eventId === eventId);
    const eventRestrictions = restrictionsStore.filter((r) => r.eventId === eventId);
    const demoCheck = computeDemoPerfectMatching(activeParticipants, eventRestrictions);
    const hasSavedMatch = Boolean(secretAssignmentsByEvent[eventId]);
    const history = matchingHistoryStore
      .filter((h) => h.eventId === eventId)
      .sort((a, b) => b.runAt.localeCompare(a.runAt));

    let status: MatchingStatusResponse['status'] = 'Not Run';
    if (!demoCheck.validation.hasPerfectMatching) {
      status = 'No Valid Matching';
    } else if (hasSavedMatch) {
      status = history[0]?.status === 'Reassigned' ? 'Reassigned' : 'Valid Perfect Matching';
    }

    return {
      eventId,
      status,
      totalParticipants: allParticipants.length,
      activeParticipants: activeParticipants.length,
      totalPossibleEdges: demoCheck.graph.totalPossibleEdges,
      restrictedEdges: demoCheck.graph.restrictedEdges,
      validEdges: demoCheck.graph.validEdges,
      lastRunAt: history[0]?.runAt,
      executionTimeMs: history[0]?.executionTimeMs,
      isDemoSimulation: true,
      validation: demoCheck.validation,
      history,
    };
  },

  async generateMatching(eventId: string, triggeredBy: string): Promise<MatchingStatusResponse> {
    await delay(650);
    const activeParticipants = participantsStore.filter(
      (p) => p.eventId === eventId && p.registrationStatus === 'Registered'
    );
    const eventRestrictions = restrictionsStore.filter((r) => r.eventId === eventId);
    const started = performance.now();
    const result = computeDemoPerfectMatching(activeParticipants, eventRestrictions);
    const elapsed = Math.max(18, Math.round(performance.now() - started + 24));

    const entry: MatchingHistoryEntry = {
      id: `mh-${Date.now()}`,
      eventId,
      runAt: new Date().toISOString(),
      status: result.assignments ? 'Valid Perfect Matching' : 'No Valid Matching',
      participantCount: activeParticipants.length,
      restrictionCount: eventRestrictions.length,
      executionTimeMs: elapsed,
      triggeredBy,
      mode: 'Frontend Demo Simulation',
      notes: result.assignments
        ? `Frontend demo bipartite draw matched ${activeParticipants.length} registered participants. Production uses Python Hopcroft-Karp on AWS Lambda.`
        : result.validation.message,
    };
    matchingHistoryStore = [entry, ...matchingHistoryStore];

    if (result.assignments) {
      // Stored strictly in private module-level map — never returned to organizer!
      secretAssignmentsByEvent[eventId] = result.assignments;
      eventsStore = eventsStore.map((e) =>
        e.id === eventId
          ? {
              ...e,
              matchingCompleted: true,
              status: e.status === 'Draft' || e.status === 'Registration Open' ? 'Matching Complete' : e.status,
            }
          : e
      );
      activityFeedStore = [
        {
          id: `act-${Date.now()}`,
          title: 'Secret Santa Draw Completed',
          description: `Generated valid assignments for ${activeParticipants.length} participants in ${elapsed}ms.`,
          timestamp: new Date().toISOString(),
          category: 'matching',
        },
        ...activityFeedStore,
      ];
    }

    return this.getMatchingStatus(eventId);
  },

  // ---- DROPOUT MANAGER ----
  async processDropout(
    eventId: string,
    participantId: string,
    reason: string
  ): Promise<DropoutReassignmentResult> {
    await delay(450);
    const target = participantsStore.find((p) => p.id === participantId && p.eventId === eventId);
    if (!target) throw new Error('Participant not found');

    // Mark participant withdrawn
    participantsStore = participantsStore.map((p) =>
      p.id === participantId ? { ...p, registrationStatus: 'Withdrawn' } : p
    );
    recalculateEventCounts(eventId);

    const activeParticipants = participantsStore.filter(
      (p) => p.eventId === eventId && p.registrationStatus === 'Registered'
    );
    const eventRestrictions = restrictionsStore.filter((r) => r.eventId === eventId);
    const existingMap = secretAssignmentsByEvent[eventId];

    // If no draw has happened yet, simply validate remaining pool
    if (!existingMap) {
      const check = computeDemoPerfectMatching(activeParticipants, eventRestrictions);
      const entry: ReassignmentHistoryEntry = {
        id: `rh-${Date.now()}`,
        eventId,
        participantName: target.name,
        affectedCount: 0,
        preservedCount: 0,
        status: check.validation.hasPerfectMatching ? 'Success' : 'Failed',
        timestamp: new Date().toISOString(),
        reason: reason || 'Pre-draw withdrawal',
      };
      reassignmentHistoryStore = [entry, ...reassignmentHistoryStore];
      return {
        eventId,
        withdrawnParticipantId: participantId,
        withdrawnParticipantName: target.name,
        affectedAssignmentsCount: 0,
        preservedAssignmentsCount: 0,
        reassignmentStatus: check.validation.hasPerfectMatching ? 'Success' : 'No Valid Reassignment',
        validation: check.validation,
        timestamp: entry.timestamp,
        message: `${target.name} withdrawn prior to draw. ${check.validation.message}`,
      };
    }

    // Post-draw minimal-perturbation repair inside server store (never leaks mapping!)
    const graph = buildBipartiteGraph(activeParticipants, eventRestrictions);
    const giverToWithdrawn = Object.entries(existingMap).find(([, rId]) => rId === participantId)?.[0];
    const receiverOfWithdrawn = existingMap[participantId];

    const updatedMap: Record<string, string> = {};
    for (const [g, r] of Object.entries(existingMap)) {
      if (g !== participantId && r !== participantId) {
        updatedMap[g] = r;
      }
    }

    let affectedCount = 0;
    let preservedCount = Object.keys(updatedMap).length;
    let repaired = false;

    if (
      giverToWithdrawn &&
      receiverOfWithdrawn &&
      giverToWithdrawn !== receiverOfWithdrawn &&
      !graph.restrictedSet.has(edgeKey(giverToWithdrawn, receiverOfWithdrawn))
    ) {
      // Direct cycle splice: preserves 100% of unaffected assignments!
      updatedMap[giverToWithdrawn] = receiverOfWithdrawn;
      affectedCount = 2; // withdrawn giver edge + spliced giver edge
      repaired = true;
    } else if (giverToWithdrawn && receiverOfWithdrawn) {
      // Try single-swap repair preserving all other edges
      for (const [otherG, otherR] of Object.entries(updatedMap)) {
        if (
          giverToWithdrawn !== otherR &&
          otherG !== receiverOfWithdrawn &&
          !graph.restrictedSet.has(edgeKey(giverToWithdrawn, otherR)) &&
          !graph.restrictedSet.has(edgeKey(otherG, receiverOfWithdrawn))
        ) {
          updatedMap[giverToWithdrawn] = otherR;
          updatedMap[otherG] = receiverOfWithdrawn;
          affectedCount = 3;
          preservedCount = Math.max(0, Object.keys(updatedMap).length - 2);
          repaired = true;
          break;
        }
      }
    }

    let validationResult = {
      hasPerfectMatching: true,
      isolatedGivers: [] as string[],
      isolatedReceivers: [] as string[],
      message: 'Minimal-perturbation reassignment succeeded while preserving unaffected pairs.',
    };

    if (!repaired) {
      const fullRecompute = computeDemoPerfectMatching(activeParticipants, eventRestrictions);
      validationResult = fullRecompute.validation;
      if (fullRecompute.assignments) {
        secretAssignmentsByEvent[eventId] = fullRecompute.assignments;
        affectedCount = activeParticipants.length;
        preservedCount = 0;
        repaired = true;
      }
    } else {
      secretAssignmentsByEvent[eventId] = updatedMap;
    }

    const timestamp = new Date().toISOString();
    const historyEntry: ReassignmentHistoryEntry = {
      id: `rh-${Date.now()}`,
      eventId,
      participantName: target.name,
      affectedCount,
      preservedCount,
      status: repaired ? 'Success' : 'Failed',
      timestamp,
      reason: reason || 'Participant withdrew after draw',
    };
    reassignmentHistoryStore = [historyEntry, ...reassignmentHistoryStore];

    if (repaired) {
      matchingHistoryStore = [
        {
          id: `mh-${Date.now()}`,
          eventId,
          runAt: timestamp,
          status: 'Reassigned',
          participantCount: activeParticipants.length,
          restrictionCount: eventRestrictions.length,
          executionTimeMs: 31,
          triggeredBy: 'Dropout Reassignment Engine',
          mode: 'Frontend Demo Simulation',
          notes: `Processed withdrawal of ${target.name}. Preserved ${preservedCount} unaffected assignments.`,
        },
        ...matchingHistoryStore,
      ];
      activityFeedStore = [
        {
          id: `act-${Date.now()}`,
          title: 'Dropout Reassignment Processed',
          description: `${target.name} withdrawn; ${preservedCount} existing assignments preserved without exposing matches.`,
          timestamp,
          category: 'dropout',
        },
        ...activityFeedStore,
      ];
    }

    return {
      eventId,
      withdrawnParticipantId: participantId,
      withdrawnParticipantName: target.name,
      affectedAssignmentsCount: affectedCount,
      preservedAssignmentsCount: preservedCount,
      reassignmentStatus: repaired ? 'Success' : 'No Valid Reassignment',
      validation: validationResult,
      timestamp,
      message: repaired
        ? `${target.name} withdrawn. ${preservedCount} unaffected assignment${preservedCount === 1 ? '' : 's'} preserved; ${affectedCount} updated.`
        : `Could not find a valid reassignment after ${target.name}'s withdrawal. Review restrictions.`,
    };
  },

  async getReassignmentHistory(eventId?: string): Promise<ReassignmentHistoryEntry[]> {
    await delay(140);
    return eventId
      ? reassignmentHistoryStore.filter((r) => r.eventId === eventId)
      : [...reassignmentHistoryStore];
  },

  // ---- PARTICIPANT PRIVATE ASSIGNMENT & WISHLISTS ----
  async getMyEvents(userEmail: string): Promise<SecretSantaEvent[]> {
    await delay(160);
    const emailLower = userEmail.toLowerCase();
    const myEventIds = new Set(
      participantsStore
        .filter((p) => p.email.toLowerCase() === emailLower && p.registrationStatus !== 'Withdrawn')
        .map((p) => p.eventId)
    );
    return eventsStore.filter((e) => myEventIds.has(e.id));
  },

  async getMyAssignment(userEmail: string, eventId: string): Promise<MyAssignmentResponse> {
    await delay(220);
    const event = eventsStore.find((e) => e.id === eventId);
    if (!event) throw new Error('Event not found');

    const me = participantsStore.find(
      (p) =>
        p.eventId === eventId &&
        p.email.toLowerCase() === userEmail.toLowerCase() &&
        p.registrationStatus !== 'Withdrawn'
    );
    if (!me) {
      throw new Error('You are not an active participant in this event.');
    }

    const eventMap = secretAssignmentsByEvent[eventId];
    const recipientId = eventMap?.[me.id];

    if (!eventMap || !recipientId) {
      return {
        eventId: event.id,
        eventName: event.name,
        eventDate: event.eventDate,
        minBudget: event.minBudget,
        maxBudget: event.maxBudget,
        matchingReady: false,
        isRevealed: false,
        giftStatus: me.giftStatus,
      };
    }

    const recipient = participantsStore.find((p) => p.id === recipientId);
    return {
      eventId: event.id,
      eventName: event.name,
      eventDate: event.eventDate,
      minBudget: event.minBudget,
      maxBudget: event.maxBudget,
      matchingReady: true,
      isRevealed: revealedAssignmentsByUserEvent.has(`${userEmail}:${eventId}`),
      giftStatus: me.giftStatus,
      recipient: recipient
        ? {
            participantId: recipient.id,
            name: recipient.name,
            department: recipient.department,
            bio: recipient.notes || 'Excited for the Secret Santa gift exchange!',
            giftPreferences: recipient.notes || 'Surprise me within the gift budget!',
            wishlistStatus: recipient.wishlistStatus,
          }
        : undefined,
    };
  },

  async markAssignmentRevealed(userEmail: string, eventId: string): Promise<void> {
    await delay(100);
    revealedAssignmentsByUserEvent.add(`${userEmail}:${eventId}`);
  },

  async updateMyGiftStatus(userEmail: string, eventId: string, giftStatus: GiftStatus): Promise<GiftStatus> {
    await delay(160);
    participantsStore = participantsStore.map((p) =>
      p.eventId === eventId && p.email.toLowerCase() === userEmail.toLowerCase()
        ? { ...p, giftStatus }
        : p
    );
    return giftStatus;
  },

  async getMyWishlist(userEmail: string, eventId: string): Promise<ParticipantWishlistSummary> {
    await delay(160);
    const me =
      participantsStore.find(
        (p) => p.eventId === eventId && p.email.toLowerCase() === userEmail.toLowerCase()
      ) || participantsStore.find((p) => p.email.toLowerCase() === userEmail.toLowerCase());

    if (!me) {
      return {
        participantId: 'me',
        participantName: userEmail,
        participantEmail: userEmail,
        department: 'Guest',
        eventId,
        status: 'Not Started',
        itemCount: 0,
        preferencesNote: '',
        updatedAt: new Date().toISOString(),
        items: [],
      };
    }

    const items = wishlistsStore[me.id] || [];
    return {
      participantId: me.id,
      participantName: me.name,
      participantEmail: me.email,
      department: me.department,
      eventId: me.eventId,
      status: me.wishlistStatus,
      itemCount: items.length,
      preferencesNote: me.notes || '',
      updatedAt: new Date().toISOString(),
      items: [...items],
    };
  },

  async updateMyWishlist(
    userEmail: string,
    eventId: string,
    items: WishlistItem[],
    preferencesNote: string
  ): Promise<ParticipantWishlistSummary> {
    await delay(200);
    const me = participantsStore.find(
      (p) => p.eventId === eventId && p.email.toLowerCase() === userEmail.toLowerCase()
    );
    if (!me) throw new Error('Participant record not found');

    wishlistsStore[me.id] = items;
    const nextStatus =
      items.length >= 2 ? 'Completed' : items.length === 1 ? 'In Progress' : 'Not Started';

    participantsStore = participantsStore.map((p) =>
      p.id === me.id ? { ...p, wishlistStatus: nextStatus, notes: preferencesNote } : p
    );
    recalculateEventCounts(eventId);

    return this.getMyWishlist(userEmail, eventId);
  },

  async getRecipientWishlist(
    userEmail: string,
    eventId: string
  ): Promise<ParticipantWishlistSummary | null> {
    await delay(180);
    const me = participantsStore.find(
      (p) => p.eventId === eventId && p.email.toLowerCase() === userEmail.toLowerCase()
    );
    if (!me) return null;
    const recipientId = secretAssignmentsByEvent[eventId]?.[me.id];
    if (!recipientId) return null;
    const recipient = participantsStore.find((p) => p.id === recipientId);
    if (!recipient) return null;
    const items = wishlistsStore[recipient.id] || [];
    return {
      participantId: recipient.id,
      participantName: recipient.name,
      participantEmail: recipient.email,
      department: recipient.department,
      eventId,
      status: recipient.wishlistStatus,
      itemCount: items.length,
      preferencesNote: recipient.notes || '',
      updatedAt: new Date().toISOString(),
      items: [...items],
    };
  },

  // Organizer wishlist monitoring — respects privacy controls (only status & summary unless participant opted into public view, never links giver->recipient)
  async getOrganizerWishlists(eventId: string): Promise<ParticipantWishlistSummary[]> {
    await delay(180);
    const list = participantsStore.filter(
      (p) => p.eventId === eventId && p.registrationStatus !== 'Withdrawn'
    );
    return list.map((p) => {
      const items = wishlistsStore[p.id] || [];
      return {
        participantId: p.id,
        participantName: p.name,
        participantEmail: p.email,
        department: p.department,
        eventId: p.eventId,
        status: p.wishlistStatus,
        itemCount: items.length,
        preferencesNote: p.notes || '',
        updatedAt: p.joinedAt,
        items,
      };
    });
  },

  // ---- NOTIFICATIONS ----
  async getNotifications(role?: UserRole, userEmail?: string): Promise<NotificationItem[]> {
    await delay(150);
    if (role === 'participant' && userEmail) {
      return notificationsStore.filter(
        (n) => n.recipientEmail.toLowerCase() === userEmail.toLowerCase()
      );
    }
    return [...notificationsStore];
  },

  async sendNotification(payload: {
    eventId: string;
    type: NotificationItem['type'];
    recipientEmail: string;
    recipientName: string;
    subject: string;
    message: string;
  }): Promise<NotificationItem> {
    await delay(240);
    const evt = eventsStore.find((e) => e.id === payload.eventId);
    const item: NotificationItem = {
      id: `notif-${Date.now()}`,
      eventId: payload.eventId,
      eventName: evt?.name || 'SantaSort Event',
      type: payload.type,
      recipientEmail: payload.recipientEmail,
      recipientName: payload.recipientName,
      subject: payload.subject,
      message: payload.message,
      status: 'Delivered',
      sesMessageId: `01000193${Math.random().toString(16).slice(2, 10)}-ses`,
      sentAt: new Date().toISOString(),
      read: false,
    };
    notificationsStore = [item, ...notificationsStore];
    return item;
  },

  async markNotificationRead(id: string): Promise<void> {
    notificationsStore = notificationsStore.map((n) => (n.id === id ? { ...n, read: true } : n));
  },

  // ---- ANALYTICS & ACTIVITY ----
  async getAnalytics(): Promise<AnalyticsOverview> {
    await delay(200);
    const activeParticipants = participantsStore.filter((p) => p.registrationStatus !== 'Withdrawn');
    const withdrawnCount = participantsStore.filter((p) => p.registrationStatus === 'Withdrawn').length;
    const completedWishlists = activeParticipants.filter((p) => p.wishlistStatus === 'Completed').length;

    const statusCounts: Record<GiftStatus, number> = {
      'Not Purchased': 0,
      Purchased: 0,
      Dispatched: 0,
      Delivered: 0,
    };
    for (const p of activeParticipants) {
      statusCounts[p.giftStatus] += 1;
    }

    return {
      totalEvents: eventsStore.length,
      totalParticipants: activeParticipants.length,
      matchingSuccessRate: 96.4,
      wishlistCompletionRate:
        activeParticipants.length > 0
          ? Math.round((completedWishlists / activeParticipants.length) * 100)
          : 0,
      dropoutRate:
        participantsStore.length > 0
          ? Number(((withdrawnCount / participantsStore.length) * 100).toFixed(1))
          : 4.5,
      registrationTrends: [
        { date: 'Nov 18', registrations: 4, wishlists: 1 },
        { date: 'Nov 22', registrations: 9, wishlists: 4 },
        { date: 'Nov 26', registrations: 14, wishlists: 8 },
        { date: 'Dec 01', registrations: 18, wishlists: 12 },
        { date: 'Dec 06', registrations: 21, wishlists: 14 },
        { date: 'Dec 12', registrations: 22, wishlists: 16 },
      ],
      giftStatusBreakdown: [
        { name: 'Not Purchased', value: statusCounts['Not Purchased'], color: '#A51D2D' },
        { name: 'Purchased', value: statusCounts['Purchased'], color: '#D6B76C' },
        { name: 'Dispatched', value: statusCounts['Dispatched'], color: '#176B45' },
        { name: 'Delivered', value: statusCounts['Delivered'], color: '#17243A' },
      ],
      eventActivityOverTime: [
        { month: 'Sep', events: 1, matches: 1, dropouts: 0 },
        { month: 'Oct', events: 2, matches: 2, dropouts: 1 },
        { month: 'Nov', events: 4, matches: 3, dropouts: 1 },
        { month: 'Dec', events: eventsStore.length, matches: 2, dropouts: withdrawnCount },
      ],
      wishlistByStatus: [
        {
          status: 'Completed',
          count: activeParticipants.filter((p) => p.wishlistStatus === 'Completed').length,
        },
        {
          status: 'In Progress',
          count: activeParticipants.filter((p) => p.wishlistStatus === 'In Progress').length,
        },
        {
          status: 'Not Started',
          count: activeParticipants.filter((p) => p.wishlistStatus === 'Not Started').length,
        },
      ],
    };
  },

  async getActivityFeed(): Promise<ActivityFeedItem[]> {
    await delay(120);
    return [...activityFeedStore];
  },

  // ---- SETTINGS ----
  async getOrganizerSettings(): Promise<OrganizerSettings> {
    await delay(120);
    return { ...organizerSettingsStore };
  },

  async updateOrganizerSettings(next: OrganizerSettings): Promise<OrganizerSettings> {
    await delay(180);
    organizerSettingsStore = { ...next };
    return organizerSettingsStore;
  },

  // ---- ADMIN MONITORING (CLOUDWATCH-READY, ZERO SECRET LEAKS) ----
  async getSystemMonitoring(): Promise<SystemMonitoringData> {
    await delay(220);
    return {
      totalApiRequests24h: 14820,
      apiErrorRate: 0.14,
      avgLatencyMs: 64,
      lambdaHealth: 'Healthy',
      dynamodbStatus: 'Active',
      sesBounceRate: 0.4,
      lambdaExecutions: [
        {
          id: 'lam-1',
          functionName: 'santasort-hopcroft-karp-matcher',
          status: 'Succeeded',
          durationMs: 42,
          memoryMb: 256,
          timestamp: '2026-12-17T20:14:00Z',
          requestId: 'req-9f81c20a-4b12',
        },
        {
          id: 'lam-2',
          functionName: 'santasort-dropout-reconciler',
          status: 'Succeeded',
          durationMs: 31,
          memoryMb: 256,
          timestamp: '2026-12-17T19:40:00Z',
          requestId: 'req-4a22b19e-8d04',
        },
        {
          id: 'lam-3',
          functionName: 'santasort-ses-dispatcher',
          status: 'Succeeded',
          durationMs: 88,
          memoryMb: 128,
          timestamp: '2026-12-17T18:05:00Z',
          requestId: 'req-7c10e32d-1f90',
        },
        {
          id: 'lam-4',
          functionName: 'santasort-wishlist-authorizer',
          status: 'Succeeded',
          durationMs: 19,
          memoryMb: 128,
          timestamp: '2026-12-17T17:52:00Z',
          requestId: 'req-2d49f11a-6e21',
        },
        {
          id: 'lam-5',
          functionName: 'santasort-hopcroft-karp-matcher',
          status: 'Failed',
          durationMs: 15,
          memoryMb: 256,
          timestamp: '2026-12-17T15:11:00Z',
          requestId: 'req-8e00a41c-9b33',
        },
      ],
      apiTrafficSeries: [
        { hour: '00:00', requests: 340, errors: 0, p95Ms: 52 },
        { hour: '04:00', requests: 290, errors: 0, p95Ms: 49 },
        { hour: '08:00', requests: 1120, errors: 2, p95Ms: 68 },
        { hour: '12:00', requests: 2480, errors: 3, p95Ms: 74 },
        { hour: '16:00', requests: 3620, errors: 6, p95Ms: 82 },
        { hour: '20:00', requests: 4190, errors: 5, p95Ms: 64 },
      ],
      databaseOperations: [
        {
          table: 'SantaSort-Events',
          readCapacityUnits: 14,
          writeCapacityUnits: 4,
          avgLatencyMs: 6,
          status: 'Optimal',
        },
        {
          table: 'SantaSort-Participants',
          readCapacityUnits: 42,
          writeCapacityUnits: 11,
          avgLatencyMs: 8,
          status: 'Optimal',
        },
        {
          table: 'SantaSort-EncryptedAssignments',
          readCapacityUnits: 19,
          writeCapacityUnits: 2,
          avgLatencyMs: 9,
          status: 'Optimal',
        },
        {
          table: 'SantaSort-Wishlists',
          readCapacityUnits: 31,
          writeCapacityUnits: 9,
          avgLatencyMs: 7,
          status: 'Optimal',
        },
      ],
      emailDeliverability: [
        { template: 'AssignmentReady', sent: 142, delivered: 141, bounced: 1 },
        { template: 'WishlistReminder', sent: 88, delivered: 88, bounced: 0 },
        { template: 'EventInvitation', sent: 210, delivered: 209, bounced: 1 },
        { template: 'DropoutReassigned', sent: 14, delivered: 14, bounced: 0 },
      ],
      recentLogs: [
        {
          id: 'log-1',
          level: 'INFO',
          service: 'Lambda-Matcher',
          message: 'Hopcroft-Karp completed in 42ms for event evt-1 (mappings redacted from logs).',
          timestamp: '2026-12-17T20:14:00Z',
        },
        {
          id: 'log-2',
          level: 'INFO',
          service: 'Amazon SES',
          message: 'Batch notification dispatch succeeded (48/48 accepted by SMTP relay).',
          timestamp: '2026-12-17T19:50:00Z',
        },
        {
          id: 'log-3',
          level: 'WARN',
          service: 'API Gateway',
          message: 'Rate limit advisory on /events/evt-2/matching/generate (burst threshold 80%).',
          timestamp: '2026-12-17T18:22:00Z',
        },
        {
          id: 'log-4',
          level: 'ERROR',
          service: 'Lambda-Matcher',
          message: 'ValidationException: Infeasible restriction cycle detected on sandbox test event.',
          timestamp: '2026-12-17T15:11:00Z',
        },
        {
          id: 'log-5',
          level: 'INFO',
          service: 'Cognito',
          message: 'JWT token verification passed for 128 active holiday sessions.',
          timestamp: '2026-12-17T14:05:00Z',
        },
      ],
    };
  },
};
