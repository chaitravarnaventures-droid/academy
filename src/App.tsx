import React, { Suspense, lazy } from "react";
import { Route, Routes } from "react-router-dom";
import { ThemeProvider } from "./design-system/theme";
import { AuthProvider } from "./lib/auth";
import { Loading, ErrorState } from "./design-system/ui";
import { PublicLayout } from "./pages/public/PublicLayout";
import { CheckoutPage, CourseDetailPage, CoursesPage, HomePage, InstructorPage, MembershipPage, NotFoundPage, PricingPage, VerifyPage, WaitlistPage } from "./pages/public/pages";
import { ContactPage, DeliveryPage, PrivacyPage, RefundsPage, TermsPage } from "./pages/public/legal";
import { ForgotPasswordPage, LoginPage, RegisterPage, ResetPasswordPage } from "./pages/auth/AuthPages";

const Learn = lazy(() => import("./pages/learn/LearnOS").then((m) => ({ default: m.LearnLayout })));
const learn = (name: string, props: any = {}) => {
  const C = lazy(() => import("./pages/learn/LearnOS").then((m) => ({ default: (m as any)[name] })));
  return <C {...props} />;
};
const Admin = lazy(() => import("./pages/admin/AdminOS").then((m) => ({ default: m.AdminLayout })));
const admin = (name: string) => {
  const C = lazy(() => import("./pages/admin/AdminOS").then((m) => ({ default: (m as any)[name] })));
  return <C />;
};

class Boundary extends React.Component<{ children: React.ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    return this.state.error ? <div className="p-8 max-w-xl mx-auto"><ErrorState message="This screen hit an unexpected error. Reload to try again." onRetry={() => location.reload()} /></div> : this.props.children;
  }
}

const pub = (el: React.ReactNode) => <PublicLayout>{el}</PublicLayout>;

export const App: React.FC = () => (
  <ThemeProvider>
    <AuthProvider>
      <Boundary>
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/" element={pub(<HomePage />)} />
            <Route path="/courses" element={pub(<CoursesPage />)} />
            <Route path="/courses/:slug" element={pub(<CourseDetailPage />)} />
            <Route path="/instructor" element={pub(<InstructorPage />)} />
            <Route path="/membership" element={pub(<MembershipPage />)} />
            <Route path="/pricing" element={pub(<PricingPage />)} />
            <Route path="/waitlist" element={pub(<WaitlistPage />)} />
            <Route path="/contact" element={pub(<ContactPage />)} />
            <Route path="/verify" element={pub(<VerifyPage />)} />
            <Route path="/privacy" element={pub(<PrivacyPage />)} />
            <Route path="/terms" element={pub(<TermsPage />)} />
            <Route path="/refunds" element={pub(<RefundsPage />)} />
            <Route path="/delivery" element={pub(<DeliveryPage />)} />
            <Route path="/checkout/*" element={pub(<CheckoutPage />)} />
            <Route path="/login" element={pub(<LoginPage />)} />
            <Route path="/register" element={pub(<RegisterPage />)} />
            <Route path="/forgot-password" element={pub(<ForgotPasswordPage />)} />
            <Route path="/reset-password" element={pub(<ResetPasswordPage />)} />

            <Route path="/learn" element={<Learn />}>
              <Route index element={learn("LearnOverview")} />
              <Route path="courses" element={learn("LearnCourses")} />
              <Route path="explore" element={learn("LearnCourses", { explore: true })} />
              <Route path="course/:slug" element={learn("LearnCourse")} />
              <Route path="course/:slug/lesson/:lessonId" element={learn("LearnLesson")} />
              <Route path="room" element={learn("LearnRoom")} />
              <Route path="notebook" element={learn("LearnNotebook")} />
              <Route path="assignments" element={learn("LearnAssignments")} />
              <Route path="resources" element={learn("LearnResources")} />
              <Route path="certificates" element={learn("LearnCertificates")} />
              <Route path="notifications" element={learn("LearnNotifications")} />
              <Route path="billing" element={learn("LearnBilling")} />
              <Route path="devices" element={learn("LearnDevices")} />
              <Route path="account" element={learn("LearnAccount")} />
              <Route path="support" element={learn("LearnSupport")} />
            </Route>

            <Route path="/admin" element={<Admin />}>
              <Route index element={admin("AdminOverview")} />
              <Route path="activity" element={admin("AdminActivity")} />
              <Route path="courses" element={admin("AdminCourses")} />
              <Route path="courses/:id" element={admin("AdminCourseBuilder")} />
              <Route path="media" element={admin("AdminMedia")} />
              <Route path="calendar" element={admin("AdminCalendar")} />
              <Route path="room" element={admin("AdminRoom")} />
              <Route path="instagram" element={admin("AdminInstagram")} />
              <Route path="students" element={admin("AdminStudents")} />
              <Route path="students/:id" element={admin("AdminStudent")} />
              <Route path="enrollments" element={admin("AdminEnrollments")} />
              <Route path="assignments" element={admin("AdminAssignments")} />
              <Route path="certificates" element={admin("AdminCertificates")} />
              <Route path="memberships" element={admin("AdminMemberships")} />
              <Route path="orders" element={admin("AdminOrders")} />
              <Route path="refunds" element={admin("AdminRefunds")} />
              <Route path="coupons" element={admin("AdminCoupons")} />
              <Route path="marketing" element={admin("AdminMarketing")} />
              <Route path="analytics" element={admin("AdminAnalytics")} />
              <Route path="security" element={admin("AdminSecurity")} />
              <Route path="audit" element={admin("AdminAudit")} />
              <Route path="integrations" element={admin("AdminIntegrations")} />
              <Route path="settings" element={admin("AdminSettings")} />
            </Route>
            <Route path="*" element={pub(<NotFoundPage />)} />
          </Routes>
        </Suspense>
      </Boundary>
    </AuthProvider>
  </ThemeProvider>
);
