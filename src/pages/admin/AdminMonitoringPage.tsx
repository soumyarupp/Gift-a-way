import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, AlertTriangle, Cpu, Database, Mail, RefreshCw, ShieldCheck } from 'lucide-react';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { StatCard } from '@/components/ui/StatCard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { analyticsService } from '@/services/analytics';
import type { SystemMonitoringData } from '@/types';
import { formatDateTime } from '@/utils/cn';

export function AdminMonitoringPage() {
  const [data, setData] = useState<SystemMonitoringData | null>(null);
  const [loading, setLoading] = useState(true);
  const [logFilter, setLogFilter] = useState<'ALL' | 'INFO' | 'WARN' | 'ERROR'>('ALL');

  const refresh = async () => {
    setLoading(true);
    try {
      const res = await analyticsService.getSystemMonitoring();
      setData(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  if (loading || !data) {
    return <LoadingSkeleton rows={5} />;
  }

  const filteredLogs = data.recentLogs.filter(
    (l) => logFilter === 'ALL' || l.level === logFilter
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-christmas-emerald-light px-3 py-1 text-xs font-bold text-christmas-emerald">
            <ShieldCheck className="h-3.5 w-3.5" />
            Amazon CloudWatch Ready · PII & Pairings Redacted
          </span>
          <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-christmas-navy">
            System Monitoring & Telemetry
          </h1>
          <p className="text-sm text-christmas-navy/65 mt-1">
            Monitor API Gateway requests, AWS Lambda matcher executions, DynamoDB capacity, and Amazon SES delivery health.
          </p>
        </div>

        <button type="button" onClick={refresh} className="btn-outline self-start">
          <RefreshCw className="h-4 w-4" />
          Refresh Metrics
        </button>
      </div>

      {/* Operational KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="API Requests (24h)"
          value={data.totalApiRequests24h.toLocaleString()}
          subtitle={`Avg latency ${data.avgLatencyMs}ms`}
          icon={Activity}
          accent="emerald"
        />
        <StatCard
          title="Lambda Status"
          value={data.lambdaHealth}
          subtitle="Hopcroft–Karp & Reconciler"
          icon={Cpu}
          accent="gold"
        />
        <StatCard
          title="DynamoDB Status"
          value={data.dynamodbStatus}
          subtitle="4 operational tables"
          icon={Database}
          accent="navy"
        />
        <StatCard
          title="API Error Rate"
          value={`${data.apiErrorRate}%`}
          subtitle={`SES bounce rate ${data.sesBounceRate}%`}
          icon={AlertTriangle}
          accent="crimson"
        />
      </div>

      {/* Traffic & Latency Chart */}
      <div className="card-festive p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-christmas-navy">
              API Gateway Traffic & Errors (24h)
            </h2>
            <p className="text-xs text-christmas-navy/60">
              Requests per 4-hour window across all authenticated endpoints
            </p>
          </div>
          <StatusBadge status="Healthy" />
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.apiTrafficSeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5DEC9" />
              <XAxis dataKey="hour" tick={{ fontSize: 12, fill: '#17243A' }} />
              <YAxis tick={{ fontSize: 12, fill: '#17243A' }} />
              <Tooltip />
              <Area
                type="monotone"
                dataKey="requests"
                name="Requests"
                stroke="#176B45"
                fill="#E9F5EF"
                strokeWidth={2.5}
              />
              <Area
                type="monotone"
                dataKey="errors"
                name="5xx/4xx Errors"
                stroke="#A51D2D"
                fill="#FBECEE"
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Lambda Executions */}
        <div className="lg:col-span-7 card-festive overflow-hidden">
          <div className="border-b border-christmas-cream px-5 py-4 flex items-center gap-2">
            <Cpu className="h-4 w-4 text-christmas-emerald" />
            <h2 className="font-display text-lg font-bold text-christmas-navy">
              Lambda Matching & Worker Executions
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-christmas-cream/60 text-christmas-navy/70 uppercase">
                <tr>
                  <th className="px-4 py-3">Function</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Duration</th>
                  <th className="px-4 py-3">Request ID</th>
                  <th className="px-4 py-3">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-christmas-cream">
                {data.lambdaExecutions.map((exec) => (
                  <tr key={exec.id}>
                    <td className="px-4 py-3 font-mono font-semibold text-christmas-navy">
                      {exec.functionName}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={exec.status} />
                    </td>
                    <td className="px-4 py-3 font-mono">{exec.durationMs}ms</td>
                    <td className="px-4 py-3 font-mono text-christmas-navy/60">{exec.requestId}</td>
                    <td className="px-4 py-3 text-christmas-navy/65">
                      {formatDateTime(exec.timestamp)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* SES Deliverability */}
        <div className="lg:col-span-5 card-festive overflow-hidden">
          <div className="border-b border-christmas-cream px-5 py-4 flex items-center gap-2">
            <Mail className="h-4 w-4 text-christmas-gold-dark" />
            <h2 className="font-display text-lg font-bold text-christmas-navy">
              Amazon SES Notification Health
            </h2>
          </div>
          <div className="p-4 space-y-3">
            {data.emailDeliverability.map((row) => (
              <div
                key={row.template}
                className="rounded-xl border border-christmas-cream bg-christmas-snow p-3.5"
              >
                <div className="flex items-center justify-between text-xs font-bold text-christmas-navy">
                  <span className="font-mono">{row.template}</span>
                  <span className="text-christmas-emerald">
                    {row.delivered}/{row.sent} delivered
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full rounded-full bg-christmas-cream overflow-hidden">
                  <div
                    className="h-full rounded-full bg-christmas-emerald"
                    style={{ width: `${Math.round((row.delivered / row.sent) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* CloudWatch Logs */}
      <div className="card-festive overflow-hidden">
        <div className="border-b border-christmas-cream px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-christmas-navy">
              Recent CloudWatch System Logs
            </h2>
            <p className="text-xs text-christmas-navy/60">
              Secret Santa pairings are never logged or exposed in operational telemetry.
            </p>
          </div>
          <div className="flex gap-1.5">
            {(['ALL', 'INFO', 'WARN', 'ERROR'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setLogFilter(lvl)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  logFilter === lvl
                    ? 'bg-christmas-navy text-white'
                    : 'bg-christmas-cream text-christmas-navy/70 hover:bg-christmas-gold/30'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>
        <div className="divide-y divide-christmas-cream">
          {filteredLogs.map((log) => (
            <div key={log.id} className="flex flex-col sm:flex-row sm:items-center gap-3 px-5 py-3.5 text-xs">
              <div className="flex items-center gap-2 shrink-0">
                <StatusBadge status={log.level} />
                <span className="font-mono font-semibold text-christmas-navy">{log.service}</span>
              </div>
              <p className="flex-1 text-christmas-navy/80">{log.message}</p>
              <span className="font-mono text-[11px] text-christmas-navy/50 shrink-0">
                {formatDateTime(log.timestamp)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
