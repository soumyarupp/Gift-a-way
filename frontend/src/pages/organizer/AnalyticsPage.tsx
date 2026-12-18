import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CheckCircle2, Gift, Sparkles, TrendingUp, Users, UserX } from 'lucide-react';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { StatCard } from '@/components/ui/StatCard';
import { analyticsService } from '@/services/analytics';
import type { AnalyticsOverview } from '@/types';

export function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    analyticsService
      .getOverview()
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return <LoadingSkeleton rows={5} />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-christmas-navy">
          Holiday Analytics
        </h1>
        <p className="text-sm text-christmas-navy/65 mt-1">
          Track registration velocity, matching success rates, wishlist completion, and gift delivery progress.
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard title="Total Events" value={data.totalEvents} icon={Gift} accent="crimson" />
        <StatCard title="Active Guests" value={data.totalParticipants} icon={Users} accent="emerald" />
        <StatCard
          title="Matching Success"
          value={`${data.matchingSuccessRate}%`}
          icon={Sparkles}
          accent="gold"
        />
        <StatCard
          title="Wishlist Rate"
          value={`${data.wishlistCompletionRate}%`}
          icon={CheckCircle2}
          accent="emerald"
        />
        <StatCard
          title="Dropout Rate"
          value={`${data.dropoutRate}%`}
          icon={UserX}
          accent="navy"
        />
      </div>

      {/* Charts Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Registration & Wishlist Line Chart */}
        <div className="lg:col-span-7 card-festive p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-christmas-navy">
                Registration & Wishlist Trends
              </h2>
              <p className="text-xs text-christmas-navy/60">Cumulative holiday onboarding</p>
            </div>
            <TrendingUp className="h-5 w-5 text-christmas-emerald" />
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.registrationTrends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5DEC9" />
                <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#17243A' }} />
                <YAxis tick={{ fontSize: 12, fill: '#17243A' }} />
                <Tooltip />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="registrations"
                  name="Registrations"
                  stroke="#176B45"
                  strokeWidth={3}
                  dot={{ r: 4 }}
                />
                <Line
                  type="monotone"
                  dataKey="wishlists"
                  name="Wishlists Completed"
                  stroke="#D6B76C"
                  strokeWidth={3}
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Gift Status Donut Chart */}
        <div className="lg:col-span-5 card-festive p-6">
          <h2 className="font-display text-lg font-bold text-christmas-navy">
            Gift Tracking Breakdown
          </h2>
          <p className="text-xs text-christmas-navy/60 mb-4">
            Aggregated fulfillment status (identities private)
          </p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.giftStatusBreakdown}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={92}
                  paddingAngle={4}
                >
                  {data.giftStatusBreakdown.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Event Activity Over Time Bar Chart */}
        <div className="lg:col-span-7 card-festive p-6">
          <h2 className="font-display text-lg font-bold text-christmas-navy">
            Event Activity Over Time
          </h2>
          <p className="text-xs text-christmas-navy/60 mb-4">
            Monthly events created, draws matched, and dropouts reconciled
          </p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.eventActivityOverTime}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5DEC9" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#17243A' }} />
                <YAxis tick={{ fontSize: 12, fill: '#17243A' }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="events" name="Events" fill="#17243A" radius={[6, 6, 0, 0]} />
                <Bar dataKey="matches" name="Matched Draws" fill="#176B45" radius={[6, 6, 0, 0]} />
                <Bar dataKey="dropouts" name="Dropouts" fill="#A51D2D" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Wishlist Status Bar Chart */}
        <div className="lg:col-span-5 card-festive p-6">
          <h2 className="font-display text-lg font-bold text-christmas-navy">
            Wishlist Completion Distribution
          </h2>
          <p className="text-xs text-christmas-navy/60 mb-4">
            Participants grouped by wishlist readiness
          </p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.wishlistByStatus} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#E5DEC9" />
                <XAxis type="number" tick={{ fontSize: 12, fill: '#17243A' }} />
                <YAxis
                  dataKey="status"
                  type="category"
                  width={100}
                  tick={{ fontSize: 12, fill: '#17243A' }}
                />
                <Tooltip />
                <Bar dataKey="count" name="Participants" fill="#D6B76C" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
