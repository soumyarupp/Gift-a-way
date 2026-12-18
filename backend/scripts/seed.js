import userService from '../src/services/user.service.js';
import eventService from '../src/services/event.service.js';
import participantService from '../src/services/participant.service.js';
import wishlistService from '../src/services/wishlist.service.js';
import restrictionService from '../src/services/restriction.service.js';
import assignmentService from '../src/services/assignment.service.js';

const seed = async () => {
  console.log('Seeding Gift-a-way sample data...');

  const sampleUsers = [
    { name: 'Rahul', email: 'rahul@example.com', password: 'Password123', city: 'Kolkata' },
    { name: 'Amit', email: 'amit@example.com', password: 'Password123', city: 'Delhi' },
    { name: 'Priya', email: 'priya@example.com', password: 'Password123', city: 'Mumbai' },
    { name: 'Sneha', email: 'sneha@example.com', password: 'Password123', city: 'Pune' },
    { name: 'Arjun', email: 'arjun@example.com', password: 'Password123', city: 'Chennai' }
  ];

  const createdUsers = {};
  for (const u of sampleUsers) {
    const reg = await userService.register(u);
    if (reg.localVerificationCode) {
      await userService.verifyEmail({ email: u.email, code: reg.localVerificationCode });
    }
    createdUsers[u.name] = reg.user;
  }

  const event = await eventService.createEvent(createdUsers.Rahul.userId, {
    eventName: 'Christmas 2026',
    description: 'College friends Secret Santa gift exchange across India',
    budgetMin: 500,
    budgetMax: 1000,
    exchangeDate: '2026-12-25',
    joinDeadline: '2026-12-20',
    allowReassignmentAfterDraw: true
  });

  for (const name of ['Amit', 'Priya', 'Sneha', 'Arjun']) {
    await participantService.joinEvent(event.eventId, createdUsers[name].userId, {
      inviteCode: event.invitation.inviteCode
    });
  }

  await wishlistService.addItem(event.eventId, createdUsers.Priya.userId, {
    title: 'Wireless Headphones',
    description: 'Over-ear Bluetooth headphones',
    productUrl: 'https://example.com/headphones',
    priority: 'HIGH'
  });

  await wishlistService.addItem(event.eventId, createdUsers.Rahul.userId, {
    title: 'Mechanical Keyboard',
    description: 'Compact 75% keyboard',
    productUrl: 'https://example.com/keyboard',
    priority: 'MEDIUM'
  });

  await restrictionService.addRestriction(
    event.eventId,
    createdUsers.Rahul.userId,
    createdUsers.Priya.userId
  );
  await restrictionService.addRestriction(
    event.eventId,
    createdUsers.Amit.userId,
    createdUsers.Rahul.userId
  );
  await restrictionService.addRestriction(
    event.eventId,
    createdUsers.Priya.userId,
    createdUsers.Sneha.userId
  );

  const drawSummary = await assignmentService.generateDraw(event.eventId, createdUsers.Rahul.userId);

  console.log('Seed completed successfully:');
  console.log({
    eventId: event.eventId,
    inviteCode: event.invitation.inviteCode,
    drawVersion: drawSummary.drawVersion,
    participantCount: drawSummary.participantCount
  });
};

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
