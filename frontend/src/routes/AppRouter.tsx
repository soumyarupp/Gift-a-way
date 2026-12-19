import { Link, Navigate, Route, Routes } from 'react-router-dom';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { LandingPage } from '@/pages/LandingPage';
import { JoinPage } from '@/pages/JoinPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { AdminInfrastructurePage } from '@/pages/admin/AdminInfrastructurePage';
import { AdminMonitoringPage } from '@/pages/admin/AdminMonitoringPage';
import { AnalyticsPage } from '@/pages/organizer/AnalyticsPage';
import { DropoutManagerPage } from '@/pages/organizer/DropoutManagerPage';
import { EventsPage } from '@/pages/organizer/EventsPage';
import { NotificationsPage } from '@/pages/organizer/NotificationsPage';
import { OrganizerOverviewPage } from '@/pages/organizer/OrganizerOverviewPage';
import { OrganizerWishlistsPage } from '@/pages/organizer/OrganizerWishlistsPage';
import { ParticipantsPage } from '@/pages/organizer/ParticipantsPage';
import { RestrictionsPage } from '@/pages/organizer/RestrictionsPage';
import { SettingsPage } from '@/pages/organizer/SettingsPage';
import { SmartMatchingPage } from '@/pages/organizer/SmartMatchingPage';
import { MyAssignmentPage } from '@/pages/participant/MyAssignmentPage';
import { MyWishlistPage } from '@/pages/participant/MyWishlistPage';
import { ParticipantNotificationsPage } from '@/pages/participant/ParticipantNotificationsPage';
import { ParticipantOverviewPage } from '@/pages/participant/ParticipantOverviewPage';
import { ParticipantProfilePage } from '@/pages/participant/ParticipantProfilePage';
import { RecipientWishlistPage } from '@/pages/participant/RecipientWishlistPage';
import { ProtectedRoute } from './ProtectedRoute';

function NotFoundPage() {
  return (
    <div className="min-h-screen bg-christmas-snow flex flex-col items-center justify-center p-6 text-center">
      <p className="font-mono text-xs font-bold uppercase tracking-widest text-christmas-red">
        404 · Page Not Found
      </p>
      <h1 className="mt-2 font-display text-3xl font-bold text-christmas-navy">
        Looks like this sleigh took a snowy detour
      </h1>
      <p className="mt-2 max-w-md text-sm text-christmas-navy/70">
        The Gift-A-Way page you’re looking for doesn’t exist or you don’t have access.
      </p>
      <Link to="/" className="btn-emerald mt-6">
        Return Home
      </Link>
    </div>
  );
}

export function AppRouter() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/join" element={<JoinPage />} />
      <Route path="/join/:code" element={<JoinPage />} />

      {/* Organizer Routes */}
      <Route
        path="/organizer"
        element={
          <ProtectedRoute allowedRoles={['organizer', 'participant']}>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<OrganizerOverviewPage />} />
        <Route path="events" element={<EventsPage />} />
        <Route path="participants" element={<ParticipantsPage />} />
        <Route path="restrictions" element={<RestrictionsPage />} />
        <Route path="matching" element={<SmartMatchingPage />} />
        <Route path="dropouts" element={<DropoutManagerPage />} />
        <Route path="wishlists" element={<OrganizerWishlistsPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="analytics" element={<AnalyticsPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>

      {/* Participant Routes */}
      <Route
        path="/participant"
        element={
          <ProtectedRoute allowedRoles={['participant', 'organizer']}>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<ParticipantOverviewPage />} />
        <Route path="assignment" element={<MyAssignmentPage />} />
        <Route path="wishlist" element={<MyWishlistPage />} />
        <Route path="recipient-wishlist" element={<RecipientWishlistPage />} />
        <Route path="notifications" element={<ParticipantNotificationsPage />} />
        <Route path="profile" element={<ParticipantProfilePage />} />
      </Route>

      {/* System Administrator Routes */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminMonitoringPage />} />
        <Route path="infrastructure" element={<AdminInfrastructurePage />} />
      </Route>

      <Route path="/dashboard" element={<Navigate to="/login" replace />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
