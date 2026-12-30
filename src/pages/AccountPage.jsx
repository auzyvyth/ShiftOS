// The buyer's own page (/account): saved cars, cars they were looking at, chats,
// saved searches and notifications. Redesigned 29 Dec 2026 in the marketplace's light
// look (DESIGN.md): the page leads with the cars, and name and phone moved into a sheet
// so it no longer opens on a form. Styles in AccountPage.css.
import React, { useEffect, useState } from 'react';
import { useModalHistory } from '../hooks/useModalHistory';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { Heart, Bell, ArrowRight, LogOut, Check, X, Clock, PackageCheck, User, MessageSquare, Pencil, Trash2 } from 'lucide-react';
import { supabase } from '../supabaseClient';
import MarketplaceHeader from '../components/MarketplaceHeader';
import MarketplaceFooter from '../components/MarketplaceFooter';
import SectionBoundary from '../components/SectionBoundary';
import DetailsSheet from '../components/account/DetailsSheet';
import ContinueLooking from '../components/account/ContinueLooking';
import MyPosts from '../components/buyer/MyPosts';
import './AccountPage.css';
import '../components/buyer/BuyerPack.css';
import { packFor } from '../utils/buyerPack';
import { initialFor } from '../utils/accountInitial';
import { useSavedCars, useSavedCarsDetails } from '../hooks/useSavedCars';
import { useBuyerGuard } from '../hooks/useBuyerGuard';
import { useBuyerThreads } from '../hooks/useChat';
import { useCTAContext } from '../hooks/useCTAContext';
import { useCompare, MAX as COMPARE_MAX } from '../hooks/useCompare';
import ShowroomCard, { ShowroomCardSkeleton } from '../components/ShowroomCard';
import PushToggle from '../components/PushToggle';
import { POST_SALE_STEPS, STATUS_CONFIG } from '../utils/postSaleSteps';
import ProfileLoadError from "../components/ProfileLoadError";

const STEP_LABEL = Object.fromEntries(POST_SALE_STEPS.map((s) => [s.key, s.label]));

// The buyer-facing purchase/handover tracker is deferred to a future build: it
// needs to connect to the lead cards in Salesman Premium + the dealer account
// so sellers can update each step and the buyer sees it update in realtime.
// Until that wiring exists, keep the UI + fetch fully built but switched OFF —
// flip this to true to light it back up. Nothing below is deleted.
const PURCHASE_TRACKER_ENABLED = false;

export default function AccountPage() {
  const { t, i18n } = useTranslation();
  useEffect(() => { document.title = t('acct.pageTitle'); }, [t, i18n.language]);
  const { session, profile, setProfile, checking, loadFailed } = useBuyerGuard();
  const { savedIds, ready } = useSavedCars();
  const { cars, loading: carsLoading } = useSavedCarsDetails(savedIds, ready);
  const { threads, totalUnread } = useBuyerThreads();
  const ctaCtx = useCTAContext();
  const { compareIds, addToCompare, removeFromCompare, isInCompare } = useCompare();
  const [alerts, setAlerts] = useState([]);

  // Saved searches / price alerts (RLS scopes to the signed-in user)
  useEffect(() => {
    if (!session) return;
    supabase.from('price_alerts').select('*').eq('is_active', true)
      .order('created_at', { ascending: false })
      .then(({ data }) => setAlerts(data || []));
  }, [session]);

  // Purchase tracker — the buyer's cars currently going through handover, grouped
  // by deal. Re-fetches when the tab regains focus so the status stays current.
  const [purchases, setPurchases] = useState([]);
  useEffect(() => {
    if (!PURCHASE_TRACKER_ENABLED || !session) return;
    let active = true;
    const load = async () => {
      const { data } = await supabase.rpc('get_my_purchase_tracker');
      if (!active) return;
      const by = {};
      (data || []).forEach((r) => {
        const g = by[r.lead_id] || (by[r.lead_id] = {
          lead_id: r.lead_id, car_label: r.car_label, plate: r.plate,
          purchase_date: r.purchase_date, selling_price: r.selling_price,
          dealership: r.dealership, steps: [],
        });
        g.steps.push({ step_key: r.step_key, status: r.status, sort_order: r.sort_order, due_date: r.due_date });
      });
      Object.values(by).forEach((g) => g.steps.sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0)));
      setPurchases(Object.values(by));
    };
    load();
    const onFocus = () => load();
    window.addEventListener('focus', onFocus);
    return () => { active = false; window.removeEventListener('focus', onFocus); };
  }, [session]);

  // Name + phone, pre-filled into enquiries. Edited in DetailsSheet.
  const [editOpen, setEditOpen] = useState(false);
  const [pageName, setPageName] = useState(''); // the name on the public page, for the colour pack

  const deleteAlert = async (id) => {
    const { error } = await supabase.from('price_alerts').delete().eq('id', id);
    if (error) { toast.error(t('acct.removeFail')); return; }
    setAlerts(prev => prev.filter(a => a.id !== id));
  };

  const jumpTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const signOut = async () => { await supabase.auth.signOut(); window.location.href = '/'; };

  // Danger Zone — self-service account deletion (MOBILE-7). Soft delete:
  // hides saved cars/alerts and price-alert emails immediately; nothing is
  // destroyed for 30 days (restore_my_account() on next login undoes it).
  // Chat threads survive even the eventual hard purge (migration
  // 20260924j) — a seller keeps their side of the conversation.
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  useModalHistory(deleteConfirmOpen, () => setDeleteConfirmOpen(false));
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  useEffect(() => {
    document.body.style.overflow = deleteConfirmOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [deleteConfirmOpen]);
  const handleDeleteAccount = async () => {
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') return;
    setDeleting(true);
    const { data, error } = await supabase.functions.invoke('delete-account');
    if (error || (data && data.error)) {
      console.error('delete-account:', error || data?.error);
      toast.error(t('acct.deleteFail'));
      setDeleting(false);
      return;
    }
    await supabase.auth.signOut({ scope: 'global' });
    window.location.href = '/';
  };

  // MOBILE-7 follow-up: self-service restore within the 30-day grace window
  // after deleting via the Danger Zone above. Same restore_my_account() RPC
  // as SalesmanLite's own gate — it checks the window server-side.
  const [reactivating, setReactivating] = useState(false);
  const handleReactivate = async () => {
    setReactivating(true);
    const { error } = await supabase.rpc('restore_my_account');
    if (error) {
      console.error('reactivate:', error);
      toast.error(
        error.message?.includes('restore_window_expired')
          ? t('acct.restoreExpired')
          : t('acct.restoreFail'),
      );
      setReactivating(false);
      return;
    }
    window.location.reload();
  };

  if (loadFailed) return <ProfileLoadError />;
  if (checking) {
    return <div style={{ minHeight: '100vh', background: '#F4F6F9', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9ca3af', fontFamily: "system-ui,sans-serif", fontSize: 14 }}>{t('acct.loading')}</div>;
  }

  if (profile?.account_status === 'deleted') {
    const deletedAt = profile.deleted_at ? new Date(profile.deleted_at) : null;
    const daysLeft = deletedAt
      ? Math.max(0, 30 - Math.floor((Date.now() - deletedAt.getTime()) / 86400000))
      : 30;
    return (
      <div style={{ minHeight: '100vh', background: '#F4F6F9', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <div style={{ maxWidth: 400, textAlign: 'center', background: '#fff', border: '1px solid #e5e7eb', borderRadius: 16, padding: 32 }}>
          <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'rgba(220,38,38,0.08)', border: '1px solid rgba(220,38,38,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 18px' }}>
            <Trash2 size={24} color="#dc2626" />
          </div>
          <p style={{ margin: '0 0 8px', fontSize: 17, fontWeight: 700, color: '#111827' }}>{t('acct.scheduled')}</p>
          <p style={{ margin: '0 0 22px', fontSize: 13.5, color: '#6b7280', lineHeight: 1.6 }}>
            {daysLeft > 0 ? t('acct.daysLeft', { count: daysLeft }) : t('acct.windowEnded')}
          </p>
          <button
            onClick={handleReactivate}
            disabled={reactivating}
            style={{ background: '#dc2626', color: '#fff', border: 'none', borderRadius: 10, padding: '11px 24px', fontSize: 13.5, fontWeight: 700, cursor: reactivating ? 'default' : 'pointer', opacity: reactivating ? 0.6 : 1, fontFamily: 'inherit' }}
          >
            {reactivating ? t('acct.restoring') : t('acct.restore')}
          </button>
          <div>
            <button
              onClick={signOut}
              style={{ marginTop: 18, background: 'none', border: 'none', color: '#9ca3af', fontSize: 12, textDecoration: 'underline', cursor: 'pointer' }}
            >
              {t('acct.signOut')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const email = session?.user?.email || t('acct.yourAccount');
  const avatarUrl = profile?.avatar_url || '';
  const name = profile?.full_name || '';
  const loadingCars = !ready || carsLoading;
  // Cars still for sale first; sold ones stay, marked, at the end.
  const savedCars = [...cars].sort((a, b) => (a.status === 'sold') - (b.status === 'sold'));
  const soldCount = cars.filter((c) => c.status === 'sold').length;

  return (
    <div className={`ac-page bp-pack bp-pack--${packFor(pageName || name)}`}>
      <MarketplaceHeader />

      <main className="ac-wrap">
        <header className="ac-head">
          <h1 className="ac-title">{t('acct.title1')} <span>{t('acct.title2')}</span></h1>
          <div className="ac-me">
            {avatarUrl ? (
              <img src={avatarUrl} alt="" referrerPolicy="no-referrer" className="ac-avatar" />
            ) : (
              <span className="ac-avatar ac-avatar-empty bp-initial">{initialFor(name) || <User size={22} />}</span>
            )}
            <div className="ac-me-text">
              <p className="ac-name">{name || t('acct.addName')}</p>
              <p className="ac-email">{email}</p>
            </div>
            <button type="button" className="ac-btn" onClick={() => setEditOpen(true)} aria-label={t('acct.edit')}>
              <Pencil size={14} /> <span>{t('acct.edit')}</span>
            </button>
          </div>
          {!profile?.phone && (
            <button type="button" className="ac-nudge" onClick={() => setEditOpen(true)}>
              {t('acct.nudge')} <ArrowRight size={14} />
            </button>
          )}
        </header>

        <nav className="ac-tiles" aria-label={t('acct.yourAccount')}>
          <Link to="/account/messages" className="ac-tile">
            <MessageSquare size={18} />
            <b>{threads.length}</b>
            <span>{t('acct.chats', { count: threads.length })}</span>
            {totalUnread > 0 && <em>{t('acct.unread', { count: totalUnread })}</em>}
          </Link>
          <button type="button" className="ac-tile" onClick={() => jumpTo('saved')}>
            <Heart size={18} />
            <b>{savedIds.size}</b>
            <span>{t('acct.savedCars', { count: savedIds.size })}</span>
          </button>
          <button type="button" className="ac-tile" onClick={() => jumpTo('searches')}>
            <Bell size={18} />
            <b>{alerts.length}</b>
            <span>{t('acct.searches', { count: alerts.length })}</span>
          </button>
        </nav>

        <div className="ac-cols">
          <div className="ac-main">
        {/* Purchase tracker — deferred (see PURCHASE_TRACKER_ENABLED). */}
        {PURCHASE_TRACKER_ENABLED && purchases.length > 0 && (
          <section style={{ marginBottom: 44 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18 }}>
              <PackageCheck size={18} color="#dc2626" />
              <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0, color: '#111827' }}>Your Purchase{purchases.length > 1 ? 's' : ''}</h2>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              {purchases.map((p) => {
                const steps = p.steps.filter((s) => s.status !== 'na');
                const doneCount = steps.filter((s) => s.status === 'done').length;
                const pct = steps.length ? Math.round((doneCount / steps.length) * 100) : 0;
                const allDone = steps.length > 0 && doneCount === steps.length;
                const currentIdx = steps.findIndex((s) => s.status !== 'done');
                return (
                  <div key={p.lead_id} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 16, padding: 20 }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
                      <div style={{ minWidth: 0 }}>
                        <p style={{ margin: 0, fontSize: 15, fontWeight: 700, color: '#111827' }}>{p.car_label || 'Your car'}</p>
                        <p style={{ margin: '2px 0 0', fontSize: 12, color: '#6b7280' }}>
                          {[p.plate, p.dealership].filter(Boolean).join(' · ')}
                          {p.purchase_date ? ` · bought ${new Date(p.purchase_date).toLocaleDateString('en-MY', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}
                        </p>
                      </div>
                      <span style={{ fontSize: 12, fontWeight: 700, padding: '4px 10px', borderRadius: 99, background: allDone ? 'rgba(5,150,105,0.1)' : 'rgba(220,38,38,0.08)', color: allDone ? '#059669' : '#dc2626' }}>
                        {allDone ? 'Ready for handover' : `${pct}% done`}
                      </span>
                    </div>
                    {/* progress bar */}
                    <div style={{ height: 6, borderRadius: 99, background: '#f3f4f6', overflow: 'hidden', marginBottom: 16 }}>
                      <div style={{ width: `${pct}%`, height: '100%', background: allDone ? '#059669' : '#dc2626', transition: 'width 0.3s' }} />
                    </div>
                    {/* stepper */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
                      {steps.map((s, i) => {
                        const cfg = STATUS_CONFIG[s.status] || STATUS_CONFIG.pending;
                        const isCurrent = i === currentIdx && s.status !== 'done';
                        const done = s.status === 'done';
                        const isLast = i === steps.length - 1;
                        return (
                          <div key={s.step_key} style={{ display: 'flex', gap: 12, alignItems: 'stretch' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                              <div style={{ width: 24, height: 24, borderRadius: '50%', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: done ? '#059669' : isCurrent ? '#dc2626' : '#f3f4f6', color: done || isCurrent ? '#fff' : '#9ca3af', border: done || isCurrent ? 'none' : '1px solid #e5e7eb' }}>
                                {done ? <Check size={13} /> : isCurrent ? <Clock size={12} /> : <span style={{ fontSize: 11, fontWeight: 700 }}>{i + 1}</span>}
                              </div>
                              {!isLast && <div style={{ width: 2, flex: 1, minHeight: 14, background: done ? '#059669' : '#e5e7eb' }} />}
                            </div>
                            <div style={{ paddingBottom: isLast ? 0 : 14, minWidth: 0 }}>
                              <p style={{ margin: 0, fontSize: 13, fontWeight: isCurrent ? 700 : 500, color: done ? '#111827' : isCurrent ? '#dc2626' : '#6b7280' }}>{STEP_LABEL[s.step_key] || s.step_key}</p>
                              <p style={{ margin: '1px 0 0', fontSize: 11, color: cfg.color }}>{isCurrent ? 'In progress now' : cfg.label}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

            {session && (
              <SectionBoundary name="account-posts" silent>
                <MyPosts userId={session.user.id} fullName={name} avatar={avatarUrl} onName={setPageName} />
              </SectionBoundary>
            )}

            <section id="saved" className="ac-section">
              <div className="ac-sec-head">
                <h2>{t('acct.savedTitle')}</h2>
                <Link to="/showroom" className="ac-all">{t('acct.browse')} <ArrowRight size={15} /></Link>
              </div>
              {soldCount > 0 && (
                <p className="ac-note">{t('acct.sold', { count: soldCount })}</p>
              )}
              <SectionBoundary name="account-saved">
                {loadingCars && cars.length === 0 ? (
                  <div className="sc-grid">{[1, 2, 3].map((i) => <ShowroomCardSkeleton key={i} />)}</div>
                ) : savedCars.length === 0 ? (
                  <div className="ac-card ac-empty">
                    <Heart size={26} />
                    <p>{t('acct.noSaved')}</p>
                    <Link to="/showroom" className="ac-btn xd-crimson-fill">{t('acct.browse')} <ArrowRight size={14} /></Link>
                  </div>
                ) : (
                  <div className="sc-grid">
                    {savedCars.map((car) => (
                      <ShowroomCard
                        key={car.id} car={car} ctaContext={ctaCtx}
                        inCompare={isInCompare(car.id)} compareFull={compareIds.length >= COMPARE_MAX}
                        onCompare={() => (isInCompare(car.id) ? removeFromCompare(car.id) : addToCompare(car.id))}
                      />
                    ))}
                  </div>
                )}
              </SectionBoundary>
            </section>

            <SectionBoundary name="account-viewed" silent>
              <ContinueLooking
                skipIds={savedIds} ctaContext={ctaCtx}
                isInCompare={isInCompare} compareFull={compareIds.length >= COMPARE_MAX}
                addToCompare={addToCompare} removeFromCompare={removeFromCompare}
              />
            </SectionBoundary>
          </div>

          <aside className="ac-side">
            <section id="searches" className="ac-card">
              <h3>{t('acct.searchesTitle')}</h3>
              {alerts.length === 0 ? (
                <>
                  <p className="ac-muted">{t('acct.noSearches')}</p>
                  <Link to="/showroom" className="ac-all">{t('acct.searchCars')} <ArrowRight size={15} /></Link>
                </>
              ) : (
                <ul className="ac-searches">
                  {alerts.map((a) => {
                    const parts = [a.keyword && `"${a.keyword}"`, a.brand, a.model, a.variant].filter(Boolean);
                    const tags = [
                      a.state,
                      a.max_price && t('acct.upTo', { k: (a.max_price / 1000).toFixed(0) }),
                      a.min_year && t('acct.fromYear', { year: a.min_year }),
                      a.body_type,
                      a.condition,
                    ].filter(Boolean);
                    return (
                      <li key={a.id}>
                        <div>
                          <p className="ac-strong">{parts.length ? parts.join(' · ') : t('acct.allCars')}</p>
                          {tags.length > 0 && <p className="ac-muted">{tags.join(' · ')}</p>}
                          <p className="ac-on">{t('acct.alertsOn')}</p>
                        </div>
                        <button type="button" className="ac-x" onClick={() => deleteAlert(a.id)} aria-label={t('acct.removeSearch')}>
                          <X size={16} />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <SectionBoundary name="account-push">
              <PushToggle
                userId={session?.user?.id}
                theme="light"
                style={{ borderRadius: 16, boxShadow: '0 1px 3px rgba(15,23,42,0.08), 0 1px 2px rgba(15,23,42,0.05)' }}
                description={t('acct.pushDesc')} />
            </SectionBoundary>

            <section className="ac-card">
              <h3>{t('acct.sellTitle')}</h3>
              <p className="ac-muted">{t('acct.sellBody')}</p>
              <Link to="/salesman-onboarding/lite" className="ac-btn">{t('acct.sellCta')} <ArrowRight size={14} /></Link>
            </section>

            <div className="ac-foot">
              <button type="button" onClick={signOut}><LogOut size={14} /> {t('acct.signOut')}</button>
              <button type="button" onClick={() => { setDeleteConfirmText(''); setDeleteConfirmOpen(true); }}>
                <Trash2 size={14} /> {t('acct.deleteAccount')}
              </button>
            </div>
          </aside>
        </div>
      </main>

      <MarketplaceFooter />

      {editOpen && (
        <SectionBoundary name="account-details" silent onError={() => setEditOpen(false)}>
          <DetailsSheet
            userId={session.user.id}
            profile={profile}
            onSaved={(patch) => setProfile((p) => ({ ...(p || {}), ...patch }))}
            onClose={() => setEditOpen(false)}
          />
        </SectionBoundary>
      )}

      {deleteConfirmOpen && createPortal(
        <div
          onClick={() => !deleting && setDeleteConfirmOpen(false)}
          style={{ position: 'fixed', inset: 0, zIndex: 10000, background: 'rgba(15,23,42,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
        >
          <div onClick={(e) => e.stopPropagation()} style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: 400, padding: 24, border: '1px solid #e5e7eb', boxShadow: '0 20px 60px rgba(15,23,42,0.15)' }}>
            <p style={{ margin: '0 0 6px', fontSize: 16, fontWeight: 700, color: '#111827' }}>{t('acct.deleteTitle')}</p>
            <p style={{ margin: '0 0 16px', fontSize: 13, color: '#6b7280', lineHeight: 1.6 }}>
              {t('acct.deleteBody')}
            </p>
            <label style={{ display: 'block', fontSize: 11, color: '#6b7280', marginBottom: 6 }}>{t('acct.deleteType')}</label>
            <input
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="DELETE"
              autoFocus
              style={{ width: '100%', boxSizing: 'border-box', border: '1px solid #d1d5db', borderRadius: 10, padding: '10px 13px', fontSize: 14, color: '#111827', outline: 'none', fontFamily: 'inherit', letterSpacing: '0.05em', marginBottom: 16 }}
            />
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                onClick={() => setDeleteConfirmOpen(false)}
                disabled={deleting}
                style={{ flex: 1, fontSize: 13, fontWeight: 600, padding: '11px', borderRadius: 10, background: '#f9fafb', border: '1px solid #e5e7eb', color: '#374151', cursor: 'pointer', fontFamily: 'inherit' }}
              >
                {t('acct.cancel')}
              </button>
              <button
                onClick={handleDeleteAccount}
                disabled={deleting || deleteConfirmText.trim().toUpperCase() !== 'DELETE'}
                style={{ flex: 1, fontSize: 13, fontWeight: 700, padding: '11px', borderRadius: 10, background: '#dc2626', border: 'none', color: '#fff', cursor: (deleting || deleteConfirmText.trim().toUpperCase() !== 'DELETE') ? 'not-allowed' : 'pointer', opacity: (deleting || deleteConfirmText.trim().toUpperCase() !== 'DELETE') ? 0.5 : 1, fontFamily: 'inherit' }}
              >
                {deleting ? t('acct.deleting') : t('acct.deleteAccount')}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
