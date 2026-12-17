import { useEffect, useState } from 'react';
import { Cloud, Database, Lock, Server } from 'lucide-react';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ENV } from '@/config/env';
import { analyticsService } from '@/services/analytics';
import type { SystemMonitoringData } from '@/types';

const AWS_SERVICES = [
  {
    service: 'AWS Amplify',
    role: 'Frontend Hosting & CI/CD',
    status: 'Healthy',
    detail: 'Serving React + Vite bundle via CloudFront edge.',
  },
  {
    service: 'Amazon Cognito',
    role: 'Identity & Role-Based JWT Auth',
    status: 'Healthy',
    detail: `User Pool ${ENV.AWS.COGNITO_USER_POOL_ID}`,
  },
  {
    service: 'Amazon API Gateway',
    role: 'REST API Routing & Throttling',
    status: 'Healthy',
    detail: ENV.API_BASE_URL,
  },
  {
    service: 'AWS Lambda (Python)',
    role: 'Hopcroft–Karp Matching & Dropout Reassignment',
    status: 'Healthy',
    detail: 'Zero-leak execution with KMS-encrypted DynamoDB writes.',
  },
  {
    service: 'Amazon DynamoDB',
    role: 'NoSQL Operational & Encrypted Assignment Store',
    status: 'Healthy',
    detail: 'On-demand capacity mode across 4 tables.',
  },
  {
    service: 'Amazon SES',
    role: 'Transactional Holiday Notifications',
    status: 'Healthy',
    detail: 'Invites, assignment ready alerts, and wishlist nudges.',
  },
  {
    service: 'Amazon CloudWatch',
    role: 'Metrics, Alarms & Redacted Audit Logs',
    status: 'Healthy',
    detail: 'Monitoring latency and error thresholds.',
  },
];

export function AdminInfrastructurePage() {
  const [data, setData] = useState<SystemMonitoringData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    analyticsService
      .getSystemMonitoring()
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return <LoadingSkeleton rows={4} />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-christmas-navy">
          AWS Service Architecture & DynamoDB
        </h1>
        <p className="text-sm text-christmas-navy/65 mt-1">
          Service health, DynamoDB read/write utilization, and security boundary overview.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {AWS_SERVICES.map((svc) => (
          <div key={svc.service} className="card-festive p-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 font-display text-lg font-bold text-christmas-navy">
                <Cloud className="h-4 w-4 text-christmas-emerald" />
                {svc.service}
              </span>
              <StatusBadge status={svc.status} />
            </div>
            <p className="text-xs font-semibold text-christmas-gold-dark">{svc.role}</p>
            <p className="text-xs text-christmas-navy/70 break-all">{svc.detail}</p>
          </div>
        ))}
      </div>

      <div className="card-festive overflow-hidden">
        <div className="border-b border-christmas-cream px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-christmas-emerald" />
            <h2 className="font-display text-lg font-bold text-christmas-navy">
              DynamoDB Table Operations
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-christmas-emerald">
            <Lock className="h-3.5 w-3.5" />
            Encrypted at Rest (AWS KMS)
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-christmas-cream/60 text-christmas-navy/70 uppercase">
              <tr>
                <th className="px-5 py-3">Table Name</th>
                <th className="px-5 py-3">Read Capacity (RCU)</th>
                <th className="px-5 py-3">Write Capacity (WCU)</th>
                <th className="px-5 py-3">Avg Latency</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-christmas-cream">
              {data.databaseOperations.map((db) => (
                <tr key={db.table}>
                  <td className="px-5 py-3.5 font-mono font-semibold text-christmas-navy flex items-center gap-2">
                    <Server className="h-3.5 w-3.5 text-christmas-navy/50" />
                    {db.table}
                  </td>
                  <td className="px-5 py-3.5 font-mono">{db.readCapacityUnits}</td>
                  <td className="px-5 py-3.5 font-mono">{db.writeCapacityUnits}</td>
                  <td className="px-5 py-3.5 font-mono">{db.avgLatencyMs}ms</td>
                  <td className="px-5 py-3.5">
                    <StatusBadge status={db.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
