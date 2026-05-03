import { Switch, Route, Router as WouterRouter, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/components/auth-provider";
import { useAuthStore } from "@/lib/auth";

import LoginPage from "@/pages/login";
import DashboardPage from "@/pages/dashboard";
import VendorsPage from "@/pages/vendors/index";
import NewVendorPage from "@/pages/vendors/new";
import VendorDetailPage from "@/pages/vendors/[id]";
import TasksPage from "@/pages/tasks/index";
import NewTaskPage from "@/pages/tasks/new";
import TaskDetailPage from "@/pages/tasks/[id]";
import FormsPage from "@/pages/forms/index";
import FormBuilderPage from "@/pages/forms/[id]";
import DepartmentsPage from "@/pages/departments";
import UsersPage from "@/pages/users";
import ReportsPage from "@/pages/reports";
import NotificationsPage from "@/pages/notifications";
import AuditPage from "@/pages/audit";
import SettingsPage from "@/pages/settings";
import EscalationPage from "@/pages/escalation";
import AssignmentRulesPage from "@/pages/assignment-rules";
import WorkflowTemplatesPage from "@/pages/workflow-templates";
import AnalyticsPage from "@/pages/analytics";
import HelpPage from "@/pages/help";
import DeveloperPage from "@/pages/developer";
import ProfilePage from "@/pages/profile";
import VendorPortalPage from "@/pages/vendor-portal/[token]";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1 },
  },
});

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuthStore();
  if (!isAuthenticated) return <Redirect to="/login" />;
  return <>{children}</>;
}

function RootRedirect() {
  const { isAuthenticated } = useAuthStore();
  return <Redirect to={isAuthenticated ? "/dashboard" : "/login"} />;
}

function Router() {
  return (
    <Switch>
      <Route path="/login" component={LoginPage} />

      <Route path="/dashboard">
        <RequireAuth><DashboardPage /></RequireAuth>
      </Route>

      <Route path="/vendors/new">
        <RequireAuth><NewVendorPage /></RequireAuth>
      </Route>
      <Route path="/vendors/:id">
        <RequireAuth><VendorDetailPage /></RequireAuth>
      </Route>
      <Route path="/vendors">
        <RequireAuth><VendorsPage /></RequireAuth>
      </Route>

      <Route path="/tasks/new">
        <RequireAuth><NewTaskPage /></RequireAuth>
      </Route>
      <Route path="/tasks/:id">
        <RequireAuth><TaskDetailPage /></RequireAuth>
      </Route>
      <Route path="/tasks">
        <RequireAuth><TasksPage /></RequireAuth>
      </Route>

      <Route path="/forms/new">
        <RequireAuth><FormBuilderPage /></RequireAuth>
      </Route>
      <Route path="/forms/:id">
        <RequireAuth><FormBuilderPage /></RequireAuth>
      </Route>
      <Route path="/forms">
        <RequireAuth><FormsPage /></RequireAuth>
      </Route>

      <Route path="/users">
        <RequireAuth><UsersPage /></RequireAuth>
      </Route>
      <Route path="/reports">
        <RequireAuth><ReportsPage /></RequireAuth>
      </Route>
      <Route path="/departments">
        <RequireAuth><DepartmentsPage /></RequireAuth>
      </Route>
      <Route path="/notifications">
        <RequireAuth><NotificationsPage /></RequireAuth>
      </Route>
      <Route path="/audit">
        <RequireAuth><AuditPage /></RequireAuth>
      </Route>
      <Route path="/settings">
        <RequireAuth><SettingsPage /></RequireAuth>
      </Route>
      <Route path="/escalation">
        <RequireAuth><EscalationPage /></RequireAuth>
      </Route>
      <Route path="/assignment-rules">
        <RequireAuth><AssignmentRulesPage /></RequireAuth>
      </Route>
      <Route path="/workflow-templates">
        <RequireAuth><WorkflowTemplatesPage /></RequireAuth>
      </Route>

      <Route path="/analytics">
        <RequireAuth><AnalyticsPage /></RequireAuth>
      </Route>

      <Route path="/help">
        <RequireAuth><HelpPage /></RequireAuth>
      </Route>

      <Route path="/developer">
        <RequireAuth><DeveloperPage /></RequireAuth>
      </Route>

      <Route path="/profile">
        <RequireAuth><ProfilePage /></RequireAuth>
      </Route>

      <Route path="/vendor-portal/:token" component={VendorPortalPage} />

      <Route path="/" component={RootRedirect} />
      <Route component={NotFound} />
    </Switch>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <AuthProvider>
            <Router />
          </AuthProvider>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}
