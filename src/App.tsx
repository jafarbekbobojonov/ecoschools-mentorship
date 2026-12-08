import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  apiRequest,
  fetchWorkspaceState,
  setAuthToken,
  type WorkspaceState,
} from './lib/api';
import type { UserProfile } from './types/domain';
import { generateSmartAlerts } from './utils/calculations';
import { AuthScreen } from './components/auth/AuthScreen';
import { AppShell, type NavSection } from './components/layout/AppShell';
import { MentorDashboard } from './components/dashboard/MentorDashboard';
import { CoordinatorDashboard } from './components/dashboard/CoordinatorDashboard';
import { SchoolsModule } from './components/schools/SchoolsModule';
import { SevenStepsModule } from './components/steps/SevenStepsModule';
import { EnvironmentalAuditModule } from './components/audit/EnvironmentalAuditModule';
import {
  PublicPortfolioPage,
  SchoolPortfolioModule,
} from './components/portfolio/SchoolPortfolioView';
import { TasksModule } from './components/tasks/TasksModule';
import { CalendarModule } from './components/calendar/CalendarModule';
import { ResourcesModule } from './components/resources/ResourcesModule';
import {
  AnnouncementsModule,
  SupportModule,
} from './components/communication/CommunicationModules';
import { ReportsModule } from './components/reports/ReportsModule';
import { SettingsModule } from './components/settings/SettingsModule';
import { SkeletonBlock } from './components/ui/primitives';

export default function App() {
  // Check if visiting a public portfolio route: /maktab/:slug
  const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
  const publicMatch = pathname.match(/^\/maktab\/([^/]+)\/?$/);

  if (publicMatch) {
    return <PublicPortfolioPage slug={decodeURIComponent(publicMatch[1])} />;
  }

  return <AuthenticatedWorkspace />;
}

function AuthenticatedWorkspace() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [state, setState] = useState<WorkspaceState | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeNav, setActiveNav] = useState<NavSection>('bosh-sahifa');
  const [selectedYearId, setSelectedYearId] = useState<string>('ay-2026-2027');

  // Deep-navigation context for opening a specific school/step from dashboard
  const [focusSchoolId, setFocusSchoolId] = useState<string | null>(null);
  const [focusSchoolTab, setFocusSchoolTab] = useState<string | null>(null);
  const [focusStepNumber, setFocusStepNumber] = useState<number | null>(null);
  const [dismissedAutoAlerts, setDismissedAutoAlerts] = useState<Set<string>>(new Set());

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const ws = await fetchWorkspaceState();
      setState(ws);
      setUser(ws.user);
      const activeYear = ws.academicYears.find((y) => y.isActive) || ws.academicYears[0];
      if (activeYear && !selectedYearId) {
        setSelectedYearId(activeYear.id);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedYearId]);

  useEffect(() => {
    if (user && !state) {
      loadWorkspace().catch(() => {});
    }
  }, [user, state, loadWorkspace]);

  // Merge DB notifications + dynamic real-time smart monitoring alerts
  const combinedNotifications = useMemo(() => {
    if (!state) return [];
    const smart = generateSmartAlerts({
      schools: state.schools,
      tasks: state.tasks,
      taskAssignments: state.taskAssignments,
      auditRecords: state.auditRecords,
      stepSubmissions: state.stepSubmissions,
      actionPlans: state.actionPlans,
      alertSettings: state.alertSettings,
      academicYearId: selectedYearId,
      currentMonthIndex: 12, // December
    })
      .filter(
        (n) =>
          n.recipientRole === 'all' ||
          n.recipientRole === state.user.role ||
          state.user.role === 'administrator'
      )
      .map((n) => ({
        ...n,
        isRead: dismissedAutoAlerts.has(n.id),
      }));

    return [...smart, ...state.notifications].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  }, [dismissedAutoAlerts, selectedYearId, state]);

  async function handleMarkNotificationRead(id: string) {
    if (id === 'all') {
      const autoIds = combinedNotifications
        .filter((n) => n.isAutoAlert)
        .map((n) => n.id);
      setDismissedAutoAlerts((prev) => new Set([...prev, ...autoIds]));
      await apiRequest('/api/notifications/read', {
        method: 'PATCH',
        body: JSON.stringify({ id: 'all' }),
      });
    } else if (id.startsWith('auto-')) {
      setDismissedAutoAlerts((prev) => new Set([...prev, id]));
    } else {
      await apiRequest('/api/notifications/read', {
        method: 'PATCH',
        body: JSON.stringify({ id }),
      });
    }
    await loadWorkspace();
  }

  async function handleResetDemo() {
    await apiRequest('/api/demo/reset', { method: 'POST' });
    setDismissedAutoAlerts(new Set());
    await loadWorkspace();
  }

  function handleLogout() {
    setAuthToken(null);
    setUser(null);
    setState(null);
    setActiveNav('bosh-sahifa');
  }

  function handleNavigate(nav: NavSection) {
    setFocusSchoolId(null);
    setFocusSchoolTab(null);
    setFocusStepNumber(null);
    setActiveNav(nav);
  }

  if (!user) {
    return (
      <AuthScreen
        onAuthenticated={(u) => {
          setUser(u);
        }}
      />
    );
  }

  if (!state && loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] p-8 max-w-6xl mx-auto space-y-6">
        <SkeletonBlock className="h-12 w-64" />
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonBlock key={i} className="h-24" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SkeletonBlock className="h-72" />
          <SkeletonBlock className="h-72" />
        </div>
      </div>
    );
  }

  if (!state) return null;

  const coordinatorSchoolId = state.schools[0]?.id || '';

  return (
    <AppShell
      user={state.user}
      activeNav={activeNav}
      onNavigate={handleNavigate}
      academicYears={state.academicYears}
      selectedYearId={selectedYearId}
      onSelectYear={setSelectedYearId}
      notifications={combinedNotifications}
      onMarkNotificationRead={handleMarkNotificationRead}
      onResetDemo={handleResetDemo}
      onLogout={handleLogout}
    >
      {activeNav === 'bosh-sahifa' &&
        (state.user.role === 'coordinator' ? (
          <CoordinatorDashboard
            state={state}
            selectedYearId={selectedYearId}
            onNavigate={handleNavigate}
            onOpenStep={(stepNum) => {
              setFocusStepNumber(stepNum);
              setActiveNav('7-qadam');
            }}
          />
        ) : (
          <MentorDashboard
            state={state}
            selectedYearId={selectedYearId}
            onSelectYear={setSelectedYearId}
            onNavigate={handleNavigate}
            onOpenSchool={(schoolId, tab) => {
              setFocusSchoolId(schoolId);
              setFocusSchoolTab(tab || 'umumiy');
              setActiveNav('maktablar');
            }}
          />
        ))}

      {(activeNav === 'maktablar' || activeNav === 'mening-maktabim') && (
        <SchoolsModule
          key={`${focusSchoolId || 'dir'}-${focusSchoolTab || 'umumiy'}`}
          state={state}
          selectedYearId={selectedYearId}
          onSelectYear={setSelectedYearId}
          initialSchoolId={
            activeNav === 'mening-maktabim' ? coordinatorSchoolId : focusSchoolId
          }
          initialTab={focusSchoolTab}
          onRefresh={loadWorkspace}
        />
      )}

      {activeNav === '7-qadam' && (
        <SevenStepsModule
          key={`steps-${focusStepNumber || 1}`}
          state={state}
          selectedYearId={selectedYearId}
          fixedSchoolId={
            state.user.role === 'coordinator' ? coordinatorSchoolId : undefined
          }
          initialStep={focusStepNumber}
          onRefresh={loadWorkspace}
        />
      )}

      {activeNav === 'ekologik-audit' && (
        <EnvironmentalAuditModule
          state={state}
          selectedYearId={selectedYearId}
          fixedSchoolId={
            state.user.role === 'coordinator' ? coordinatorSchoolId : undefined
          }
          onRefresh={loadWorkspace}
        />
      )}

      {activeNav === 'portfolio' && coordinatorSchoolId && (
        <SchoolPortfolioModule
          state={state}
          selectedYearId={selectedYearId}
          schoolId={coordinatorSchoolId}
          onRefresh={loadWorkspace}
        />
      )}

      {activeNav === 'vazifalar' && (
        <TasksModule
          state={state}
          selectedYearId={selectedYearId}
          onRefresh={loadWorkspace}
        />
      )}

      {activeNav === 'kalendar' && (
        <CalendarModule state={state} onRefresh={loadWorkspace} />
      )}

      {activeNav === 'resurslar' && (
        <ResourcesModule state={state} onRefresh={loadWorkspace} />
      )}

      {activeNav === 'elonlar' && (
        <AnnouncementsModule state={state} onRefresh={loadWorkspace} />
      )}

      {activeNav === 'murojaatlar' && (
        <SupportModule state={state} onRefresh={loadWorkspace} />
      )}

      {activeNav === 'hisobotlar' && (
        <ReportsModule
          state={state}
          selectedYearId={selectedYearId}
          onSelectYear={setSelectedYearId}
        />
      )}

      {activeNav === 'sozlamalar' && (
        <SettingsModule
          state={state}
          onRefresh={loadWorkspace}
          onResetDemo={handleResetDemo}
        />
      )}
    </AppShell>
  );
}
