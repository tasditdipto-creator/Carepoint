import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation, useNavigate } from 'react-router';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { motion } from 'motion/react';
import { AlertTriangle, X } from 'lucide-react';
import { auth, DATA_ERROR_EVENT, firebaseConfigured, googleProvider, reportDataError } from './firebase';
import { PanelId, StaffRole, WorkerInvite } from './types/care';
import { ensureUserAccount, subscribeMyWorkerProfile } from './services/careService';
import { resolveStaffRole, subscribeMyStaffRole } from './services/roles';
import { subscribeMyWorkerInvite } from './services/workerInvites';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GeneralPanel } from './components/GeneralPanel';
import { ServicePage } from './pages/ServicePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { CARE_SERVICES } from './data/services';

// Portal panels load only when opened, so the home page downloads less on mobile data.
const FamilyPanel = lazy(() =>
  import('./components/FamilyPanel').then((m) => ({ default: m.FamilyPanel }))
);
const WorkerPanel = lazy(() =>
  import('./components/WorkerPanel').then((m) => ({ default: m.WorkerPanel }))
);
const AdminPanel = lazy(() =>
  import('./components/AdminPanel').then((m) => ({ default: m.AdminPanel }))
);
const BookingWizard = lazy(() =>
  import('./pages/BookingWizard').then((m) => ({ default: m.BookingWizard }))
);

/** Each panel has its own web address. Service pages live under /services/. */
const PANEL_PATHS: Record<PanelId, string> = {
  general: '/',
  family: '/family',
  worker: '/worker',
  admin: '/admin',
};

function panelFromPath(pathname: string): PanelId {
  if (pathname.startsWith('/family')) return 'family';
  if (pathname.startsWith('/worker')) return 'worker';
  if (pathname.startsWith('/admin')) return 'admin';
  return 'general';
}

/** Scrolls to the top on every new page, or to #section when the link has one. */
function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0 });
      return;
    }
    const id = decodeURIComponent(hash.slice(1));
    let tries = 0;
    const timer = window.setInterval(() => {
      const el = document.getElementById(id);
      tries += 1;
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        window.clearInterval(timer);
      } else if (tries > 20) {
        window.clearInterval(timer);
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [pathname, hash]);
  return null;
}

type LandingSectionId = 'home' | 'services' | 'about' | 'media';

const LANDING_NAV_ITEMS: { id: LandingSectionId; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'services', label: 'Services' },
  { id: 'about', label: 'About Us' },
  { id: 'media', label: 'Media' },
];


function CarepointApp() {
  const location = useLocation();
  const navigate = useNavigate();
  const activePanel = panelFromPath(location.pathname);
  const setActivePanel = (panel: PanelId) => navigate(PANEL_PATHS[panel]);
  const [landingMenuChoice, setActiveLandingMenu] = useState<LandingSectionId>('home');
  // Service pages highlight "Services" in the menu.
  const activeLandingMenu: LandingSectionId = location.pathname.startsWith('/services')
    ? 'services'
    : landingMenuChoice;
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [staffRole, setStaffRole] = useState<StaffRole | null>(null);
  const [hasWorkerProfile, setHasWorkerProfile] = useState(false);
  const [workerInvite, setWorkerInvite] = useState<WorkerInvite | null>(null);
  const [authError, setAuthError] = useState('');
  const [dataError, setDataError] = useState('');

  /** Any Carepoint staff role can open the admin panel. */
  const isAdmin = staffRole !== null;
  /**
   * Nurses and caregivers (registered, or invited by the super admin) see only the Worker Portal.
   * Staff keep access to every panel.
   */
  const isWorker = !isAdmin && (hasWorkerProfile || workerInvite !== null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      // Not ready until this person's staff role is known, so nobody is sent to the wrong panel.
      setAuthReady(false);
      setUser(firebaseUser);
      setStaffRole(null);
      try {
        if (firebaseUser) {
          try {
            await ensureUserAccount(
              firebaseUser.uid,
              firebaseUser.displayName || 'Member',
              firebaseUser.email || ''
            );
          } catch (err) {
            // Not fatal: the person can still use the site.
            reportDataError(err);
          }
          setStaffRole(await resolveStaffRole(firebaseUser));
        }
      } catch (err) {
        reportDataError(err);
      } finally {
        // Always finish loading, even if something above failed.
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, []);

  // Keep the staff role up to date (e.g. if the super admin changes or removes it).
  useEffect(() => {
    if (!user || !authReady) return;
    return subscribeMyStaffRole(user.uid, setStaffRole);
  }, [user, authReady]);

  // Know whether the signed-in person has a nurse/caregiver profile (for the menu label).
  useEffect(() => {
    if (!user) {
      setHasWorkerProfile(false);
      return;
    }
    return subscribeMyWorkerProfile(user.uid, (profile) => setHasWorkerProfile(Boolean(profile)));
  }, [user]);

  // Has the super admin invited this person as a nurse or caregiver?
  useEffect(() => {
    if (!user || !user.emailVerified || !user.email) {
      setWorkerInvite(null);
      return;
    }
    return subscribeMyWorkerInvite(user.email, setWorkerInvite);
  }, [user]);

  // Friendly error banner for problems loading or saving data.
  useEffect(() => {
    const onDataError = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if (detail) setDataError(detail);
    };
    const onUnhandled = (e: PromiseRejectionEvent) => {
      reportDataError(e.reason);
    };
    window.addEventListener(DATA_ERROR_EVENT, onDataError);
    window.addEventListener('unhandledrejection', onUnhandled);
    return () => {
      window.removeEventListener(DATA_ERROR_EVENT, onDataError);
      window.removeEventListener('unhandledrejection', onUnhandled);
    };
  }, []);

  // Portal menu: each person sees only their own panels.
  // - Staff: every panel.
  // - Nurses / caregivers: only the Worker Portal.
  // - Signed-in families: Home and Family Monitor.
  // - Visitors (signed out): Home, Family Monitor and "Join as Nurse / Caregiver".
  const portalNavItems = useMemo(() => {
    const home = { id: 'general' as PanelId, label: 'Home' };
    const family = { id: 'family' as PanelId, label: 'Family Monitor' };
    if (isWorker) return [{ id: 'worker' as PanelId, label: 'Worker Portal' }];
    if (isAdmin) {
      return [
        home,
        family,
        {
          id: 'worker' as PanelId,
          label: hasWorkerProfile ? 'Worker Portal' : 'Join as Nurse / Caregiver',
        },
        { id: 'admin' as PanelId, label: 'Super Admin' },
      ];
    }
    if (user) return [home, family];
    return [home, family, { id: 'worker' as PanelId, label: 'Join as Nurse / Caregiver' }];
  }, [hasWorkerProfile, isAdmin, isWorker, user]);

  // Nurses and caregivers stay in the Worker Portal. (The admin panel itself shows only a
  // sign-in or "staff only" message to anyone who isn't staff.)
  useEffect(() => {
    if (authReady && isWorker && (activePanel === 'admin' || activePanel === 'family')) {
      navigate('/worker', { replace: true });
    }
  }, [authReady, activePanel, isWorker, navigate]);

  // After signing in on the home page, nurses and caregivers go straight to their portal
  // (once per sign-in, so they can still open the public site afterwards).
  const landedWorkerUid = useRef('');
  useEffect(() => {
    if (!user) {
      landedWorkerUid.current = '';
      return;
    }
    if (!authReady || !isWorker || landedWorkerUid.current === user.uid) return;
    landedWorkerUid.current = user.uid;
    if (location.pathname === '/') navigate('/worker');
  }, [user, authReady, isWorker, location.pathname, navigate]);

  const handleSignIn = async () => {
    setAuthError('');
    if (!firebaseConfigured) {
      setAuthError('Sign-in is not available yet: Carepoint is not connected to Firebase.');
      return;
    }
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to complete Google sign-in.';
      setAuthError(msg);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleLandingMenuClick = (section: LandingSectionId) => {
    setActiveLandingMenu(section);
    const scrollTarget = () => {
      if (section === 'home') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const targetId =
        section === 'services'
          ? 'services-section'
          : section === 'about'
          ? 'about-section'
          : 'media-section';
      document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    if (location.pathname !== '/') {
      navigate('/');
      setTimeout(scrollTarget, 150);
    } else {
      scrollTarget();
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F2F6FC] text-slate-900">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#DCE6F7]">
        <div className="max-w-[1320px] mx-auto px-6 h-[72px] flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => handleLandingMenuClick('home')}
            className="font-display text-[22px] font-bold tracking-tight text-[#0B1F52] whitespace-nowrap shrink-0 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E50C8]"
          >
            Carepoint
          </button>

          {/* Zone 2: Landing page menu strictly Home, Services, About Us, Media (portal nav when inside operational panels) */}
          {activePanel === 'general' ? (
            <nav
              aria-label="Primary Navigation"
              className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600"
            >
              {LANDING_NAV_ITEMS.map((item) => {
                const active = activeLandingMenu === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleLandingMenuClick(item.id)}
                    className={`py-1.5 transition-colors whitespace-nowrap shrink-0 border-b-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E50C8] ${
                      active
                        ? 'text-[#0B1F52] border-[#1E50C8] font-semibold'
                        : 'border-transparent hover:text-[#0B1F52] hover:border-[#C9DAFB]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          ) : (
            <nav
              aria-label="Portal Navigation"
              className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600"
            >
              {portalNavItems.map((item) => {
                const active = activePanel === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActivePanel(item.id)}
                    className={`py-1.5 transition-colors whitespace-nowrap shrink-0 border-b-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E50C8] ${
                      active
                        ? 'text-[#0B1F52] border-[#1E50C8] font-semibold'
                        : 'border-transparent hover:text-[#0B1F52] hover:border-[#C9DAFB]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          )}

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            {!authReady ? (
              <span className="text-xs text-slate-500 whitespace-nowrap">Loading...</span>
            ) : user ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="px-4 py-2 text-xs font-semibold text-[#0B1F52] bg-[#EBF2FF] border border-[#C9DAFB] hover:bg-[#DCE9FC] rounded-full transition-colors whitespace-nowrap shrink-0"
              >
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                className="px-5 py-2.5 text-xs font-semibold text-white bg-[#0B1F52] hover:bg-[#132F78] rounded-full transition-colors whitespace-nowrap shrink-0 shadow-sm"
              >
                Sign In
              </button>
            )}
          </div>
        </div>

        {/* Mobile navigation */}
        {activePanel === 'general' ? (
          <nav
            aria-label="Mobile Navigation"
            className="md:hidden border-t border-[#E6EEFA] px-4 py-2 flex items-center gap-5 overflow-x-auto text-xs font-medium"
          >
            {LANDING_NAV_ITEMS.map((item) => {
              const active = activeLandingMenu === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleLandingMenuClick(item.id)}
                  className={`py-1 whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? 'text-[#1E50C8] border-[#1E50C8] font-semibold'
                      : 'text-slate-600 border-transparent'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        ) : (
          <nav
            aria-label="Mobile Portal Navigation"
            className="md:hidden border-t border-[#E6EEFA] px-4 py-2 flex items-center gap-4 overflow-x-auto text-xs font-medium"
          >
            {portalNavItems.map((item) => {
              const active = activePanel === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActivePanel(item.id)}
                  className={`py-1 whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? 'text-[#1E50C8] border-[#1E50C8] font-semibold'
                      : 'text-slate-600 border-transparent'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        )}
      </header>

      {!firebaseConfigured && (
        <div className="max-w-[1320px] mx-auto px-6 pt-4 w-full">
          <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
            Carepoint is not connected to its database yet (Firebase settings are missing). Public
            pages work, but sign-in, bookings and reports are turned off. See docs/FIREBASE_SETUP.md.
          </div>
        </div>
      )}

      {authError && (
        <div className="max-w-[1320px] mx-auto px-6 pt-4 w-full">
          <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800">
            {authError}
          </div>
        </div>
      )}

      {dataError && (
        <div className="max-w-[1320px] mx-auto px-6 pt-4 w-full" role="alert">
          <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="flex-1">{dataError}</span>
            <button
              type="button"
              onClick={() => setDataError('')}
              aria-label="Dismiss message"
              className="shrink-0 text-red-700 hover:text-red-900"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        >
          <Suspense
            fallback={<div className="py-24 text-center text-sm text-slate-500">Loading…</div>}
          >
            <Routes>
              <Route
                path="/"
                element={
                  <GeneralPanel
                    user={user}
                    onSignIn={handleSignIn}
                    onSwitchPanel={(panel) => setActivePanel(panel)}
                  />
                }
              />
              <Route path="/services/:slug" element={<ServicePage />} />
              <Route
                path="/services/:slug/book"
                element={<BookingWizard user={user} onSignIn={handleSignIn} />}
              />
              <Route
                path="/family"
                element={<FamilyPanel user={user} isAdmin={isAdmin} onSignIn={handleSignIn} />}
              />
              <Route
                path="/worker"
                element={
                  <WorkerPanel user={user} workerInvite={workerInvite} onSignIn={handleSignIn} />
                }
              />
              <Route
                path="/admin"
                element={
                  <AdminPanel
                    user={user}
                    isAdmin={isAdmin}
                    staffRole={staffRole}
                    onSignIn={handleSignIn}
                  />
                }
              />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </motion.div>
      </main>

      <footer className="bg-[#08173E] text-white border-t border-white/10 py-11">
        <div className="max-w-[1320px] mx-auto px-6 space-y-6">
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <div>
              <span className="font-display font-bold text-white text-lg">Carepoint</span>
              <p className="text-xs text-blue-200/80 mt-1">
                Care Today. Healthier Tomorrow · Elder, Child &amp; Home Nursing Across Bangladesh
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-6 text-xs text-blue-100/90">
              {LANDING_NAV_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleLandingMenuClick(item.id)}
                  className="hover:text-white hover:underline whitespace-nowrap transition-colors"
                >
                  {item.label}
                </button>
              ))}
              <span aria-hidden="true" className="text-white/25">
                |
              </span>
              {portalNavItems.filter((p) => p.id !== 'general').map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActivePanel(item.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="hover:text-white hover:underline whitespace-nowrap transition-colors text-sky-200"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <nav aria-label="Services" className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-blue-100/90">
            {CARE_SERVICES.map((s) => (
              <Link key={s.slug} to={`/services/${s.slug}`} className="hover:text-white hover:underline">
                {s.name}
              </Link>
            ))}
          </nav>
          <div className="pt-5 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[11px] text-blue-200/65">
            <span>© {new Date().getFullYear()} Carepoint. All rights reserved.</span>
            <span>NID &amp; BNMC Screened Caregiving · Dhaka, Chattogram, Sylhet &amp; Nationwide</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollManager />
      <ErrorBoundary>
        <CarepointApp />
      </ErrorBoundary>
    </BrowserRouter>
  );
}
