import env from '../config/env.js';
import db from '../config/dynamodb.js';
import cognitoProvider from '../config/cognito.js';
import { v1Repository } from './v1.repository.js';

const clone = (val) => (val === undefined ? undefined : JSON.parse(JSON.stringify(val)));

export function computeInitials(name) {
  return (
    String(name || '')
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('') || 'SS'
  );
}

export function sanitizeUser(user) {
  if (!user) return null;
  const publicUser = clone(user);
  delete publicUser.passwordHash;
  return publicUser;
}

function getLocalDemoSeedData() {
  const users = [
    {
      id: 'usr-org-1',
      name: 'Clara Vance',
      email: 'clara@northstar.io',
      role: 'organizer',
      department: 'People & Culture',
      bio: 'Lead Holiday Exchange Organizer at NorthStar Studio.',
      giftPreferences: 'Artisanal loose-leaf teas, cozy wool socks, handwritten notes.',
      avatarInitials: 'CV',
      cognitoSub: 'usr-org-1'
    },
    {
      id: 'usr-part-2',
      name: 'Liam Chen',
      email: 'liam@northstar.io',
      role: 'participant',
      department: 'Product Design',
      bio: 'Coffee nerd, mechanical keyboard enthusiast, and winter trail hiker.',
      giftPreferences: 'Pour-over coffee gear, minimalist desk items, dark chocolate.',
      avatarInitials: 'LC',
      cognitoSub: 'usr-part-2'
    },
    {
      id: 'usr-adm-1',
      name: 'Marcus Sterling',
      email: 'marcus.admin@giftaway.org',
      role: 'admin',
      department: 'Platform Operations',
      bio: 'System Administrator keeping Gift-A-Way exchanges smooth, fast, and reliable.',
      giftPreferences: 'Holiday coffee blends, puzzle books, desk accessories.',
      avatarInitials: 'MS',
      cognitoSub: 'usr-adm-1'
    }
  ];

  const events = [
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
      currentDrawVersion: 1,
      version: 1,
      createdAt: '2026-11-18T10:00:00Z'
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
      currentDrawVersion: 0,
      version: 1,
      createdAt: '2026-11-28T14:30:00Z'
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
      currentDrawVersion: 0,
      version: 1,
      createdAt: '2026-12-04T09:15:00Z'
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
      currentDrawVersion: 1,
      version: 1,
      createdAt: '2025-11-15T11:00:00Z'
    }
  ];

  const participants = [
    { id: 'p-1', eventId: 'evt-1', userId: 'usr-org-1', name: 'Clara Vance', email: 'clara@northstar.io', department: 'People & Culture', registrationStatus: 'Registered', wishlistStatus: 'Completed', giftStatus: 'Dispatched', joinedAt: '2026-11-19', notes: 'Loves botanical prints and peppermint bark.' },
    { id: 'p-2', eventId: 'evt-1', userId: 'usr-part-2', name: 'Liam Chen', email: 'liam@northstar.io', department: 'Product Design', registrationStatus: 'Registered', wishlistStatus: 'Completed', giftStatus: 'Not Purchased', joinedAt: '2026-11-20', notes: 'Pour-over coffee & minimalist desk toys.' },
    { id: 'p-3', eventId: 'evt-1', name: 'Elena Rostova', email: 'elena.rostova@northstar.io', department: 'Frontend Engineering', registrationStatus: 'Registered', wishlistStatus: 'Completed', giftStatus: 'Purchased', joinedAt: '2026-11-21', notes: 'Ceramics, cozy blankets, matcha, and sci-fi hardcovers.' },
    { id: 'p-4', eventId: 'evt-1', name: 'Noah Patel', email: 'noah.patel@northstar.io', department: 'Cloud Architecture', registrationStatus: 'Registered', wishlistStatus: 'Completed', giftStatus: 'Delivered', joinedAt: '2026-11-22', notes: 'Hot sauces, board games, espresso beans.' },
    { id: 'p-5', eventId: 'evt-1', name: 'Maya Lin', email: 'maya.lin@northstar.io', department: 'Brand & Illustration', registrationStatus: 'Registered', wishlistStatus: 'Completed', giftStatus: 'Dispatched', joinedAt: '2026-11-23', notes: 'Watercolor stationery and scented soy candles.' },
    { id: 'p-6', eventId: 'evt-1', name: 'Oliver Grant', email: 'oliver.grant@northstar.io', department: 'Data Science', registrationStatus: 'Registered', wishlistStatus: 'In Progress', giftStatus: 'Purchased', joinedAt: '2026-11-24', notes: 'Puzzles and artisan dark chocolate.' },
    { id: 'p-7', eventId: 'evt-1', name: 'Sofia Morales', email: 'sofia.morales@northstar.io', department: 'Product Management', registrationStatus: 'Registered', wishlistStatus: 'Completed', giftStatus: 'Delivered', joinedAt: '2026-11-25', notes: 'Indoor plants and herbal teas.' },
    { id: 'p-8', eventId: 'evt-1', name: 'Lucas Meyer', email: 'lucas.meyer@northstar.io', department: 'Security Ops', registrationStatus: 'Registered', wishlistStatus: 'Not Started', giftStatus: 'Not Purchased', joinedAt: '2026-11-26', notes: 'Travel gear and insulated tumblers.' },
    { id: 'p-21', eventId: 'evt-2', userId: 'usr-part-2', name: 'Liam Chen', email: 'liam@northstar.io', department: 'Product Design', registrationStatus: 'Registered', wishlistStatus: 'Completed', giftStatus: 'Not Purchased', joinedAt: '2026-12-01', notes: 'Keycaps, coffee beans, winter beanies.' },
    { id: 'p-22', eventId: 'evt-2', name: 'Priya Nair', email: 'priya.nair@northstar.io', department: 'Platform Infra', registrationStatus: 'Registered', wishlistStatus: 'Completed', giftStatus: 'Not Purchased', joinedAt: '2026-12-02', notes: 'Spiced chai blends and hardcover thrillers.' },
    { id: 'p-23', eventId: 'evt-2', name: 'Ethan Brooks', email: 'ethan.brooks@northstar.io', department: 'Platform Infra', registrationStatus: 'Registered', wishlistStatus: 'Completed', giftStatus: 'Not Purchased', joinedAt: '2026-12-03', notes: 'Smart home plugs and craft soda.' },
    { id: 'p-24', eventId: 'evt-2', name: 'Hannah Kim', email: 'hannah.kim@northstar.io', department: 'Mobile Engineering', registrationStatus: 'Registered', wishlistStatus: 'In Progress', giftStatus: 'Not Purchased', joinedAt: '2026-12-05', notes: 'Desk plants and hand cream.' },
    { id: 'p-25', eventId: 'evt-2', name: 'David Okafor', email: 'david.okafor@northstar.io', department: 'SRE', registrationStatus: 'Registered', wishlistStatus: 'Completed', giftStatus: 'Not Purchased', joinedAt: '2026-12-06', notes: 'Vinyl records and wool scarves.' },
    { id: 'p-26', eventId: 'evt-2', name: 'Chloe Bennett', email: 'chloe.bennett@northstar.io', department: 'QA Automation', registrationStatus: 'Invited', wishlistStatus: 'Not Started', giftStatus: 'Not Purchased', joinedAt: '2026-12-08', notes: 'Pending registration confirmation.' },
    { id: 'p-31', eventId: 'evt-3', name: 'Clara Vance', email: 'clara@northstar.io', department: 'Vance Household', registrationStatus: 'Registered', wishlistStatus: 'Completed', giftStatus: 'Not Purchased', joinedAt: '2026-12-05' },
    { id: 'p-32', eventId: 'evt-3', name: 'Julian Vance', email: 'julian@vancefamily.org', department: 'Vance Household', registrationStatus: 'Registered', wishlistStatus: 'Completed', giftStatus: 'Not Purchased', joinedAt: '2026-12-05' },
    { id: 'p-33', eventId: 'evt-3', name: 'Grace Vance', email: 'grace@vancefamily.org', department: 'Boston Branch', registrationStatus: 'Registered', wishlistStatus: 'In Progress', giftStatus: 'Not Purchased', joinedAt: '2026-12-06' },
    { id: 'p-34', eventId: 'evt-3', name: 'Arthur Vance', email: 'arthur@vancefamily.org', department: 'Boston Branch', registrationStatus: 'Registered', wishlistStatus: 'Not Started', giftStatus: 'Not Purchased', joinedAt: '2026-12-06' },
    { id: 'p-41', eventId: 'evt-4', name: 'Clara Vance', email: 'clara@northstar.io', department: 'People & Culture', registrationStatus: 'Registered', wishlistStatus: 'Completed', giftStatus: 'Delivered', joinedAt: '2025-11-16' },
    { id: 'p-42', eventId: 'evt-4', name: 'Elena Rostova', email: 'elena.rostova@northstar.io', department: 'Frontend Engineering', registrationStatus: 'Registered', wishlistStatus: 'Completed', giftStatus: 'Delivered', joinedAt: '2025-11-17' },
    { id: 'p-43', eventId: 'evt-4', name: 'Noah Patel', email: 'noah.patel@northstar.io', department: 'Cloud Architecture', registrationStatus: 'Registered', wishlistStatus: 'Completed', giftStatus: 'Delivered', joinedAt: '2025-11-18' },
    { id: 'p-44', eventId: 'evt-4', name: 'Maya Lin', email: 'maya.lin@northstar.io', department: 'Brand & Illustration', registrationStatus: 'Registered', wishlistStatus: 'Completed', giftStatus: 'Delivered', joinedAt: '2025-11-19' }
  ];

  const restrictions = [
    { id: 'res-1', eventId: 'evt-1', giverId: 'p-1', recipientId: 'p-2', reason: 'Direct team collaboration pair', createdAt: '2026-11-28T12:00:00Z' },
    { id: 'res-2', eventId: 'evt-1', giverId: 'p-3', recipientId: 'p-4', reason: 'Matched in 2025 exchange', createdAt: '2026-11-28T12:05:00Z' },
    { id: 'res-3', eventId: 'evt-1', giverId: 'p-5', recipientId: 'p-6', reason: 'Same household', createdAt: '2026-11-29T09:10:00Z' },
    { id: 'res-4', eventId: 'evt-2', giverId: 'p-22', recipientId: 'p-23', reason: 'Direct manager / report', createdAt: '2026-12-06T16:00:00Z' },
    { id: 'res-5', eventId: 'evt-2', giverId: 'p-23', recipientId: 'p-22', reason: 'Direct manager / report', createdAt: '2026-12-06T16:01:00Z' },
    { id: 'res-6', eventId: 'evt-3', giverId: 'p-31', recipientId: 'p-32', reason: 'Spouse / Partner', createdAt: '2026-12-07T10:00:00Z' },
    { id: 'res-7', eventId: 'evt-3', giverId: 'p-32', recipientId: 'p-31', reason: 'Spouse / Partner', createdAt: '2026-12-07T10:01:00Z' }
  ];

  const secretAssignmentsByEvent = {
    'evt-1': { 'p-1': 'p-4', 'p-2': 'p-3', 'p-3': 'p-5', 'p-4': 'p-6', 'p-5': 'p-7', 'p-6': 'p-8', 'p-7': 'p-1', 'p-8': 'p-2' },
    'evt-4': { 'p-41': 'p-42', 'p-42': 'p-43', 'p-43': 'p-44', 'p-44': 'p-41' }
  };

  const wishlistsByParticipant = {
    'p-2': [
      { id: 'wl-201', title: 'Fellow Atmos Vacuum Coffee Canister', description: 'Matte black 0.7L canister to keep single-origin beans fresh at my desk.', category: 'Food & Drink', estimatedPrice: 35, priority: 'Must Have', url: 'https://example.com/coffee-canister' },
      { id: 'wl-202', title: 'Artisan Desk Mat (Forest Felt)', description: 'Wool felt desk pad, 80x30cm in deep forest green or charcoal.', category: 'Cozy & Home', estimatedPrice: 38, priority: 'Would Love' },
      { id: 'wl-203', title: 'Single-Origin Holiday Roast Sampler', description: 'Any whole-bean light-to-medium roast with chocolate or berry notes.', category: 'Food & Drink', estimatedPrice: 26, priority: 'Surprise Me' }
    ],
    'p-3': [
      { id: 'wl-301', title: 'Handcrafted Speckled Ceramic Matcha Bowl', description: 'Warm cream or sage green glaze, handmade stoneware preferred.', category: 'Cozy & Home', estimatedPrice: 44, priority: 'Must Have', url: 'https://example.com/ceramic-matcha' },
      { id: 'wl-302', title: 'Project Hail Mary (Collector Hardcover)', description: 'Loved The Martian — would be thrilled to read Andy Weir’s sci-fi novel!', category: 'Books', estimatedPrice: 32, priority: 'Would Love' },
      { id: 'wl-303', title: 'Merino Wool Nordic Cabin Socks', description: 'Size M, forest green or burgundy snowflake knit.', category: 'Cozy & Home', estimatedPrice: 28, priority: 'Surprise Me' }
    ],
    'p-1': [
      { id: 'wl-101', title: 'Whittard Spiced Christmas Loose-Leaf Tea Tin', description: 'Any festive spiced black tea or rooibos blend.', category: 'Food & Drink', estimatedPrice: 28, priority: 'Must Have' },
      { id: 'wl-102', title: 'Botanical Brass Bookmark Set', description: 'Pressed floral or evergreen leaf metal bookmarks.', category: 'Books', estimatedPrice: 22, priority: 'Would Love' }
    ],
    'p-4': [{ id: 'wl-401', title: 'Small-Batch Trio Hot Sauce Box', description: 'Smoky chipotle, habanero mango, or verde styles.', category: 'Food & Drink', estimatedPrice: 34, priority: 'Must Have' }],
    'p-5': [{ id: 'wl-501', title: 'Cedar & Pine Soy Candle', description: 'Winter woodland scent in an amber glass jar.', category: 'Cozy & Home', estimatedPrice: 30, priority: 'Would Love' }],
    'p-7': [{ id: 'wl-701', title: 'Ceramic Self-Watering Planter', description: 'Small countertop planter for indoor pothos or herbs.', category: 'Cozy & Home', estimatedPrice: 36, priority: 'Must Have' }]
  };

  const matchingHistory = [
    { id: 'mh-1', eventId: 'evt-1', runAt: '2026-12-02T15:20:00Z', status: 'Valid Perfect Matching', participantCount: 8, restrictionCount: 3, executionTimeMs: 42, triggeredBy: 'Clara Vance', mode: 'Magic Gift Draw', notes: 'Initial Secret Santa draw completed. All pairings sealed privately and invitations sent.' },
    { id: 'mh-2', eventId: 'evt-4', runAt: '2025-12-16T11:10:00Z', status: 'Valid Perfect Matching', participantCount: 4, restrictionCount: 0, executionTimeMs: 28, triggeredBy: 'Clara Vance', mode: 'Magic Gift Draw', notes: '2025 Cozy Cocoa Exchange completed with 100% delivery.' }
  ];

  const reassignmentHistory = [
    { id: 'rh-1', eventId: 'evt-4', participantName: 'Jordan Vance (2025)', affectedCount: 2, preservedCount: 3, status: 'Success', timestamp: '2025-12-18T14:22:00Z', reason: 'Participant traveled unexpectedly; minimal cycle repair preserved 3 of 4 assignments.' }
  ];

  const notifications = [
    { id: 'notif-1', eventId: 'evt-1', eventName: 'NorthStar Studio Holiday Exchange 2026', type: 'Assignment Ready', recipientEmail: 'liam@northstar.io', recipientName: 'Liam Chen', subject: 'Your Secret Santa Assignment is Ready! 🎁', message: 'The Secret Santa draw for NorthStar Studio Holiday Exchange 2026 is complete. Sign in to Gift-A-Way to unwrap your recipient privately.', status: 'Delivered', sesMessageId: 'local-seed-notif-1', sentAt: '2026-12-02T15:21:00Z', read: false },
    { id: 'notif-2', eventId: 'evt-1', eventName: 'NorthStar Studio Holiday Exchange 2026', type: 'Wishlist Reminder', recipientEmail: 'lucas.meyer@northstar.io', recipientName: 'Lucas Meyer', subject: 'Friendly Reminder: Add Your Holiday Wishlist', message: 'Help your Secret Santa choose the perfect gift! Please add at least 2 gift ideas within the $25–$60 budget.', status: 'Delivered', sesMessageId: 'local-seed-notif-2', sentAt: '2026-12-10T09:00:00Z', read: true },
    { id: 'notif-3', eventId: 'evt-2', eventName: 'Engineering Winter Wonderland', type: 'Event Invitation', recipientEmail: 'chloe.bennett@northstar.io', recipientName: 'Chloe Bennett', subject: 'You’re Invited: Engineering Winter Wonderland Secret Santa', message: 'Use invite code SNOW-ENG-2026 to join before December 21.', status: 'Delivered', sesMessageId: 'local-seed-notif-3', sentAt: '2026-12-08T11:30:00Z', read: true },
    { id: 'notif-4', eventId: 'evt-1', eventName: 'NorthStar Studio Holiday Exchange 2026', type: 'Event Reminder', recipientEmail: 'liam@northstar.io', recipientName: 'Liam Chen', subject: '6 Days Until Gift Exchange Day — Track Your Gift Status', message: 'Don’t forget to update your gift tracking status once your present is purchased and wrapped!', status: 'Delivered', sesMessageId: 'local-seed-notif-4', sentAt: '2026-12-18T08:00:00Z', read: false }
  ];

  return {
    users,
    events,
    participants,
    restrictions,
    secretAssignmentsByEvent,
    wishlistsByParticipant,
    matchingHistory,
    reassignmentHistory,
    notifications
  };
}

let seedPromise = null;

export async function ensureLocalV1Seeded() {
  if (env.storageMode !== 'local' || env.authMode !== 'local' || env.nodeEnv === 'production') {
    return;
  }
  if (await v1Repository.isLocalSeeded()) {
    return;
  }
  if (seedPromise) {
    return seedPromise;
  }

  seedPromise = (async () => {
    try {
      if (await v1Repository.isLocalSeeded()) return;
      const data = getLocalDemoSeedData();
      for (const u of data.users) {
        cognitoProvider.localSimulator.seedVerifiedUser({
          userId: u.id,
          email: u.email,
          password: 'demo-password',
          name: u.name,
          city: u.department,
          role: u.role
        });
        await v1Repository.createUser(u, { allowOverwrite: true });
      }
      for (const evt of data.events) {
        await v1Repository.createEvent(evt);
      }
      for (const p of data.participants) {
        await v1Repository.putParticipant(p);
      }
      for (const r of data.restrictions) {
        await v1Repository.addRestriction(r);
      }
      for (const [eventId, map] of Object.entries(data.secretAssignmentsByEvent)) {
        const evt = data.events.find((e) => e.id === eventId);
        const pairs = Object.entries(map);
        for (const [giverId, recipientId] of pairs) {
          await db.put({
            TableName: db.tables.assignments,
            Item: {
              PK: `V1EVENT#${eventId}#V#${evt?.currentDrawVersion || 1}`,
              SK: `GIVER#${giverId}`,
              GSI1PK: `V1EVENT#${eventId}#V#${evt?.currentDrawVersion || 1}`,
              GSI1SK: `RECIPIENT#${recipientId}`,
              entityType: 'V1_ASSIGNMENT',
              eventId,
              drawVersion: evt?.currentDrawVersion || 1,
              giverId,
              recipientId,
              isRevealed: false,
              createdAt: evt?.createdAt || new Date().toISOString()
            }
          });
        }
      }
      for (const [pid, items] of Object.entries(data.wishlistsByParticipant)) {
        const p = data.participants.find((part) => part.id === pid);
        if (p) {
          await v1Repository.saveWishlist(p.eventId, pid, items);
        }
      }
      for (const mh of data.matchingHistory) {
        await v1Repository.addMatchingHistory(mh);
      }
      for (const rh of data.reassignmentHistory) {
        await v1Repository.addReassignmentHistory(rh, 'usr-org-1');
      }
      for (const n of data.notifications) {
        await v1Repository.addNotification(n, 'usr-org-1');
      }
      await v1Repository.addActivity('usr-org-1', 'Magic Gift Draw Completed', 'Paired all 8 participants in NorthStar Studio Holiday Exchange 2026.', 'matching');
      await v1Repository.markLocalSeeded();
    } finally {
      seedPromise = null;
    }
  })();

  return seedPromise;
}

export const v1Store = {
  sanitizeUser,
  computeInitials,
  reset() {
    seedPromise = null;
  }
};
