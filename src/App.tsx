import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { motion } from 'motion/react';
import { auth, db, googleProvider } from './firebase';
import { BOOTSTRAPPED_ADMIN_EMAIL, PanelId } from './types/care';
import { ensureUserAccount } from './services/careService';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GeneralPanel } from './components/GeneralPanel';
import { FamilyPanel } from './components/FamilyPanel';
import { WorkerPanel } from './components/WorkerPanel';
import { AdminPanel } from './components/AdminPanel';

type LandingSectionId = 'home' | 'services' | 'about' | 'media';

const LANDING_NAV_ITEMS: { id: LandingSectionId; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'services', label: 'Services' },
  { id: 'about', label: 'About Us' },
  { id: 'media', label: 'Media' },
];

const PORTAL_NAV_ITEMS: { id: PanelId; label: string }[] = [
  { id: 'general', label: 'Home' },
  { id: 'family', label: 'Family Monitor' },
  { id: 'worker', label: 'Worker Portal' },
  { id: 'admin', label: 'Super Admin' },
];

function ShebaCareApp() {
  const [activePanel, setActivePanel] = useState<PanelId>('general');
  const [activeLandingMenu, setActiveLandingMenu] = useState<LandingSectionId>('home');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        await ensureUserAccount(
          firebaseUser.uid,
          firebaseUser.displayName || 'Member',
          firebaseUser.email || ''
        );
        const isOwnerAdmin =
          Boolean(firebaseUser.emailVerified) &&
          firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;
        if (isOwnerAdmin) {
          setIsAdmin(true);
        } else {
          try {
            const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid));
            setIsAdmin(adminSnap.exists());
          } catch {
            setIsAdmin(false);
          }
        }
      } else {
        setIsAdmin(false);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const handleSignIn = async () => {
    setAuthError('');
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

    if (activePanel !== 'general') {
      setActivePanel('general');
      setTimeout(scrollTarget, 80);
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
            ShebaCare BD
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
              {PORTAL_NAV_ITEMS.map((item) => {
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
            {PORTAL_NAV_ITEMS.map((item) => {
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

      {authError && (
        <div className="max-w-[1320px] mx-auto px-6 pt-4 w-full">
          <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800">
            {authError}
          </div>
        </div>
      )}

      <main className="flex-1">
        <motion.div
          key={activePanel}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        >
          {activePanel === 'general' && (
            <GeneralPanel
              user={user}
              onSignIn={handleSignIn}
              onSwitchPanel={(panel) => setActivePanel(panel)}
            />
          )}
          {activePanel === 'family' && (
            <FamilyPanel user={user} isAdmin={isAdmin} onSignIn={handleSignIn} />
          )}
          {activePanel === 'worker' && <WorkerPanel user={user} onSignIn={handleSignIn} />}
          {activePanel === 'admin' && (
            <AdminPanel user={user} isAdmin={isAdmin} onSignIn={handleSignIn} />
          )}
        </motion.div>
      </main>

      <footer className="bg-[#08173E] text-white border-t border-white/10 py-11">
        <div className="max-w-[1320px] mx-auto px-6 space-y-6">
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <div>
              <span className="font-display font-bold text-white text-lg">ShebaCare BD</span>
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
              {PORTAL_NAV_ITEMS.filter((p) => p.id !== 'general').map((item) => (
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
          <div className="pt-5 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[11px] text-blue-200/65">
            <span>© {new Date().getFullYear()} ShebaCare BD. All rights reserved.</span>
            <span>NID &amp; BMDC Screened Caregiving · Dhaka, Chattogram, Sylhet &amp; Nationwide</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ShebaCareApp />
    </ErrorBoundary>
  );
}
