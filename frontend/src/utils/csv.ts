import type { Participant } from '@/types';

/**
 * Exports participant metadata (never Secret Santa assignments) as a downloadable CSV.
 */
export function exportParticipantsToCsv(participants: Participant[], eventName: string): void {
  const headers = [
    'Participant ID',
    'Name',
    'Email',
    'Department',
    'Registration Status',
    'Wishlist Status',
    'Gift Status',
    'Joined At',
  ];

  const escapeCell = (value: string) => {
    const safe = String(value ?? '').replace(/"/g, '""');
    return `"${safe}"`;
  };

  const rows = participants.map((p) => [
    escapeCell(p.id),
    escapeCell(p.name),
    escapeCell(p.email),
    escapeCell(p.department),
    escapeCell(p.registrationStatus),
    escapeCell(p.wishlistStatus),
    escapeCell(p.giftStatus),
    escapeCell(p.joinedAt),
  ]);

  const csvContent = [headers.map(escapeCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const slug = eventName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  link.href = url;
  link.setAttribute('download', `${slug || 'gift-a-way'}-participants.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
