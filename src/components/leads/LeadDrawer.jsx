import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { BrokerCreditPanel, brokerCreditSummary } from '../brokers/BrokerCredit';
import {
  X, MessageCircle, Phone, Calendar, Trash2, ExternalLink, User,
  Pencil, Check, ChevronRight, ChevronDown, ChevronUp, Send, Search,
  AlertTriangle, FileText, Plus, Package, Link, Copy, Presentation, CreditCard, MapPin,
  MessageSquare,
} from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '../../supabaseClient';
import { canBookCar } from '../../utils/bookingLead.js';
import LeadSourceBadge from './LeadSourceBadge';
import PostSaleChecklist from '../postsale/PostSaleChecklist';
import ChatSheet from '../chat/ChatSheet';
// CHAT-PHOTOS: photos from this lead's chats, shown on the lead.
import LeadChatPhotos from './LeadChatPhotos';
import { useLeadActivities } from '../../hooks/useLeadActivities';
import { defaultEir, loanTotals, RATE_BASIS } from '../../utils/financing';
import { NCD_TIERS, motorPremium, insuranceRegion } from '../../utils/motorInsurance';
import {
  formatWhatsAppURL, calcInstalment, getLeadAgeDays, ageTextColor,
  STAGE_ORDER, STAGE_CONFIG, LOST_REASONS, DEFAULT_WA_TEMPLATES, renderWaTemplate,
  getInitials, avatarGradient,
} from '../../lib/leadsHelpers';
import { useModalHistory } from '../../hooks/useModalHistory';
import { offerUndoSale } from '../../utils/undoSale';
import { isOpenLead, offerAnotherCarMessage, CAR_SOLD_REASON } from '../../utils/carBuyers';
import { SITE_URL } from '../../config/site';
import { localInputToIso } from '../../utils/myDay';
import { REJECTION_CATEGORIES } from '../../utils/loanRejection';
import LeadFindMePin from '../chat/LeadFindMePin';
import DateField from '../popups/DateField';
import Select from '../popups/Select';
import { askConfirm } from '../popups/dialog';

// ─── Shared input style ────────────────────────────────────────────────────────
const inp = {
  width: '100%', background: '#f5f6f8', border: 'none',
  borderRadius: 10, padding: '9px 13px', color: '#111827', fontSize: 13,
  fontFamily: "system-ui, sans-serif", outline: 'none', boxSizing: 'border-box',
};
const focusRed = { borderColor: 'rgba(220,38,38,0.4)' };

// ─── HP / Financing constants ──────────────────────────────────────────────────
const MY_BANKS = ['Maybank','CIMB','Public Bank','RHB','Hong Leong','AmBank','Alliance','Affin','BSN','Bank Rakyat','MBSB','Al Rajhi'];
const TENURES  = [12,24,36,48,60,72,84,96];
const HP_STATUS_CFG = {
  pending:   { label: 'Pending',   color: '#b91c1c' },
  approved:  { label: 'Approved',  color: '#047857' },
  rejected:  { label: 'Rejected',  color: '#b91c1c' },
  disbursed: { label: 'Disbursed', color: '#4b5563' },
};
const calcEIR = (principal, annualRate, months) => {
  if (!principal || !months) return 0;
  const r = annualRate / 100 / 12;
  if (r === 0) return principal / months;
  return principal * r / (1 - Math.pow(1 + r, -months));
};



const EMP_TEMPLATES = {
  employed:         ['ic','payslip','bank_stmt','epf','driving_license','grant','insurance','roadtax'],
  self_employed:    ['ic','bank_stmt','epf','driving_license','grant','insurance','roadtax','ssm','tax_return'],
  commission_based: ['ic','payslip','bank_stmt','epf','driving_license','grant','insurance','roadtax'],
};
const HP_DOCS_MAP = {
  ic: 'IC (Buyer)', payslip: 'Payslip (3mo)', bank_stmt: 'Bank Statement (3mo)',
  epf: 'EPF Statement', driving_license: 'Driving License', grant: 'Vehicle Grant',
  insurance: 'Insurance', roadtax: 'Road Tax', ssm: 'SSM Certificate', tax_return: 'Tax Return (2yr)',
};

// ─── Section label ─────────────────────────────────────────────────────────────
function SLabel({ children }) {
  return (
    <p style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#6b7280', margin: '0 0 10px' }}>
      {children}
    </p>
  );
}

// ─── Divider ──────────────────────────────────────────────────────────────────
function Divider() {
  return <div style={{ height: 1, background: 'rgba(255,255,255,0.05)', margin: '20px 0' }} />;
}

// ─── Activity types for manual logging ────────────────────────────────────────
const ACTIVITY_TYPES = [
  { value: 'called',           label: 'Called' },
  { value: 'whatsapp_sent',    label: 'WhatsApp Sent' },
  { value: 'visited_showroom', label: 'Visited Showroom' },
  { value: 'made_offer',       label: 'Made Offer' },
  { value: 'sent_quote',       label: 'Sent Quote' },
  { value: 'note_added',       label: 'Note / Other' },
];

const ACT_CFG = {
  created:          { color: '#047857', label: 'Lead Created' },
  stage_changed:    { color: '#4b5563', label: 'Stage Changed' },
  note_added:       { color: '#9ca3af', label: 'Note' },
  assigned:         { color: '#4b5563', label: 'Assigned' },
  whatsapp_sent:    { color: '#047857', label: 'WhatsApp Sent' },
  called:           { color: '#4b5563', label: 'Called' },
  visited_showroom: { color: '#b91c1c', label: 'Showroom Visit' },
  made_offer:       { color: '#fb923c', label: 'Made Offer' },
  sent_quote:       { color: '#c084fc', label: 'Quote Sent' },
};

function timeAgo(ts) {
  const d = Math.floor((Date.now() - new Date(ts)) / 1000);
  if (d < 60)    return 'just now';
  if (d < 3600)  return `${Math.floor(d / 60)}m ago`;
  if (d < 86400) return `${Math.floor(d / 3600)}h ago`;
  return `${Math.floor(d / 86400)}d ago`;
}

// ─── Road tax estimate (JPJ, private, Peninsular saloon) ─────────────────────
function calcRoadTaxEst(cc) {
  const c = parseFloat(cc);
  if (!c || c <= 0) return null;
  if (c <= 1000) return 20;
  if (c <= 1200) return 55;
  if (c <= 1400) return 70;
  if (c <= 1600) return 90;
  if (c <= 1800) return Math.round(200 + (c - 1600) * 0.40);
  if (c <= 2000) return Math.round(280 + (c - 1800) * 1.00);
  if (c <= 2500) return Math.round(480 + (c - 2000) * 2.00);
  if (c <= 3000) return Math.round(1480 + (c - 2500) * 3.00);
  return Math.round(2980 + (c - 3000) * 4.00);
}

// Insurance comes from src/utils/motorInsurance.js, the one formula the app
// uses (former motor tariff, by cc + value). The copy that lived here gave about
// half the tariff figure and had a saloon / SUV switch, which is a ROAD TAX
// rule, not an insurance one (owner, 2026-10-18).

// ─── Main Drawer ──────────────────────────────────────────────────────────────
export default function LeadDrawer({ lead: initialLead, onClose, onUpdate, onDelete, teamMembers = [], onOpenDoc }) {
  useModalHistory(true, onClose);
  const [lead, setLead]               = useState(initialLead);
  const [brokerDeciding, setBrokerDeciding] = useState(false); // BROKER-4
  const [editingField, setEditingField] = useState(null); // 'name' | 'phone'
  // The in-app conversation behind this lead, if there is one. The dealer
  // dashboard has no Inbox tab, so this drawer is the only place a dealer can
  // read or answer a buyer who chose 'chat here' on a car page. RLS already
  // allows it: chat_thread_role() returns 'seller' for the thread's dealer_id.
  const [chatThread, setChatThread] = useState(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [editVal, setEditVal]         = useState('');
  const [followUpDate, setFollowUpDate] = useState(initialLead?.follow_up_at || '');
  const [savingFollowUp, setSavingFollowUp] = useState(false);
  const [assignedTo, setAssignedTo]   = useState(initialLead?.assigned_to || '');
  const [notes, setNotes]             = useState(initialLead?.notes || '');
  const [notesSaved, setNotesSaved]   = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [deleting, setDeleting]       = useState(false);

  const [showLossPanel, setShowLossPanel] = useState(false);
  const [selectedLossReason, setSelectedLossReason] = useState('');
  const [lossNotes, setLossNotes]     = useState('');
  const [savingLoss, setSavingLoss]   = useState(false);
  const [pendingStage, setPendingStage] = useState(null);

  const [showHandover, setShowHandover] = useState(false);
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [selectedCloser, setSelectedCloser] = useState('');
  const [closeSaving, setCloseSaving] = useState(false);
  // Batch 6a: the agreed price, and a discount over the dealer's limit waits for
  // the dealer or a manager (close_deal_at_price / decide_deal_price, migration 20261109g).
  const [agreedPrice, setAgreedPrice] = useState('');
  const [priceRequest, setPriceRequest] = useState(null);
  const [canApprove, setCanApprove] = useState(false);
  const [deciding, setDeciding] = useState(false);
  const [carSearch, setCarSearch]     = useState('');
  const [carResults, setCarResults]   = useState([]);
  const [carSearching, setCarSearching] = useState(false);
  const [showCarSearch, setShowCarSearch] = useState(false);
  const [logType, setLogType]         = useState('note_added');
  const [logNote, setLogNote]         = useState('');
  const [logging, setLogging]         = useState(false);
  const [focusedInp, setFocusedInp]   = useState(null);

  // Add-ons state
  const [dealAddons, setDealAddons]         = useState([]);
  const [catalogueProducts, setCatalogueProducts] = useState([]);
  const [addonsLoading, setAddonsLoading]   = useState(false);
  const [addonsOpen, setAddonsOpen]         = useState(false);
  const [showAttach, setShowAttach]         = useState(false);
  const [addonForm, setAddonForm]           = useState({ product_id: '', sold_price: '', notes: '' });
  const [attachSaving, setAttachSaving]     = useState(false);

  // Deal sheet state
  const [dealLink, setDealLink]             = useState(null);
  const [generatingLink, setGeneratingLink] = useState(false);
  const [dealLinkCopied, setDealLinkCopied] = useState(false);
  const [minsLeft, setMinsLeft]             = useState(null);
  // RATE-ONE: the rate starts where this car's does everywhere else (4.8% new Proton/Perodua, else 6.5%); still editable.
  const [calcState, setCalcState]           = useState(() => ({ dpPct: 10, loanTerm: 7, intRate: defaultEir(initialLead?.car_listing), engineCc: '', insNcd: 55 }));

  // HP / Financing state
  const [hpRows, setHpRows]     = useState([]);
  const [hpOpen, setHpOpen]     = useState(false);
  const [showAddHP, setShowAddHP] = useState(false);
  const [hpForm, setHpForm]     = useState({ bank: '', amount: '', tenure: 84, rate: 3.5, notes: '' });
  const [hpSaving, setHpSaving] = useState(false);
  const [rejectingRowId, setRejectingRowId] = useState(null);
  const [rejectCategory, setRejectCategory] = useState('');
  const [nextBankPrompt, setNextBankPrompt] = useState(false);
  const [nextBank, setNextBank] = useState('');
  const [nextBankSaving, setNextBankSaving] = useState(false);
  const [hpEmpType, setHpEmpType] = useState('employed');
  const [hpDocCheck, setHpDocCheck] = useState({});

  // Editable WhatsApp templates (SET-1): dealer's own, else defaults
  const [waTemplates, setWaTemplates] = useState(DEFAULT_WA_TEMPLATES);

  // Trade-in state
  const [tradeIn, setTradeIn]       = useState(null);
  const [tradeInOpen, setTradeInOpen] = useState(false);
  const [tiForm, setTiForm]         = useState({ plate_number: '', brand: '', model: '', year: '', mileage: '', colour: '', condition: 'good', valuation: '', agreed_price: '', notes: '' });
  const [tiSaving, setTiSaving]     = useState(false);

  // Appointments state
  const [apptRows, setApptRows]       = useState([]);
  const [apptLoading, setApptLoading] = useState(false);
  const [showAddAppt, setShowAddAppt] = useState(false);
  const [apptForm, setApptForm]       = useState({ appointment_date: '', booking_type: 'viewing', notes: '' });
  const [apptSaving, setApptSaving]   = useState(false);

  // Deposit state
  const [depositAmount, setDepositAmount]       = useState(initialLead?.deposit_amount ?? '');
  const [depositDate, setDepositDate]           = useState(initialLead?.deposit_date || '');
  const [depositMethod, setDepositMethod]       = useState(initialLead?.deposit_method || '');
  const [depositReceiptNo, setDepositReceiptNo] = useState(initialLead?.deposit_receipt_no || '');
  const [depositBalanceDue, setDepositBalanceDue] = useState(initialLead?.deposit_balance_due ?? '');
  const [depositSaving, setDepositSaving]       = useState(false);

  const notesDebounce = useRef(null);
  const { activities, loading: actLoading, addActivity } = useLeadActivities(lead?.id, lead?.dealer_id);

  useEffect(() => {
    if (!minsLeft) return;
    const id = setInterval(() => setMinsLeft(m => (m > 0 ? m - 1 : 0)), 60000);
    return () => clearInterval(id);
  }, [!!minsLeft]);

  // Sync when parent updates
  useEffect(() => {
    setLead(initialLead);
    setFollowUpDate(initialLead?.follow_up_at || '');
    setAssignedTo(initialLead?.assigned_to || '');
    setNotes(initialLead?.notes || '');
  }, [initialLead]);

  // ESC to close
  useEffect(() => {
    const h = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  // Fetch catalogue, attached add-ons, HP submissions, and engine CC
  useEffect(() => {
    if (!lead?.id || !lead?.dealer_id) return;
    const fetch = async () => {
      setAddonsLoading(true);
      const [catRes, dealRes, hpRes, carRes, dealerRes] = await Promise.all([
        supabase.from('dealer_products').select('id, name, category, selling_price').eq('dealer_id', lead.dealer_id).eq('is_active', true).order('name'),
        supabase.from('deal_products').select('id, sold_price, notes, product_id, dealer_products(name, category)').eq('lead_id', lead.id),
        supabase.from('deal_financing').select('*').eq('lead_id', lead.id).order('submitted_at', { ascending: false }),
        lead?.car_listing?.id
          ? supabase.from('car_listings').select('engine_cc').eq('id', lead.car_listing.id).maybeSingle()
          : Promise.resolve({ data: null }),
        supabase.from('profiles').select('handles_roadtax_insurance').eq('id', lead.dealer_id).maybeSingle(),
      ]);
      // Dealers that outsource road tax & insurance don't sell them as add-ons —
      // hide those categories from the picker. Already-attached rows still show.
      const handlesRti = dealerRes.data?.handles_roadtax_insurance !== false;
      const catalogue = handlesRti
        ? (catRes.data || [])
        : (catRes.data || []).filter((p) => p.category !== 'road_tax' && p.category !== 'insurance');
      setCatalogueProducts(catalogue);
      setDealAddons(dealRes.data || []);
      setHpRows(hpRes.data || []);
      if (carRes.data?.engine_cc) {
        setCalcState(s => ({ ...s, engineCc: String(carRes.data.engine_cc) }));
      }
      setAddonsLoading(false);
    };
    fetch();
  }, [lead?.id, lead?.dealer_id]);

  // Does this lead have an in-app conversation? chat_threads.lead_id is set by
  // the DB trigger when a buyer's first message creates the lead, so this is one
  // indexed read per drawer open. It runs for EVERY lead, not just lead_source
  // 'chat': a buyer who first came in on WhatsApp can start a chat later, and
  // that thread links to the same lead.
  useEffect(() => {
    if (!lead?.id) { setChatThread(null); return; }
    let cancelled = false;
    (async () => {
      // A buyer who chats about a second car gets a second thread that dedups
      // onto the SAME lead, so lead_id is not unique — maybeSingle() would throw
      // PGRST116 and silently hide the button. Take the live conversation.
      const { data, error } = await supabase
        .from('chat_threads')
        .select('id, seller_unread')
        .eq('lead_id', lead.id)
        .order('last_message_at', { ascending: false, nullsFirst: false })
        .limit(1);
      if (cancelled) return;
      if (error) { console.error('LeadDrawer chat thread:', error); setChatThread(null); return; }
      setChatThread(data?.[0] || null);
    })();
    return () => { cancelled = true; };
  }, [lead?.id]);

  // Fetch appointments for this lead
  useEffect(() => {
    if (!lead?.id || !lead?.dealer_id) return;
    const fetchAppts = async () => {
      setApptLoading(true);
      const { data } = await supabase
        .from('appointments')
        .select('id, appointment_date, booking_type, notes, status, buyer_name, buyer_phone')
        .eq('lead_id', lead.id)
        .eq('dealer_id', lead.dealer_id)
        .order('appointment_date', { ascending: true });
      setApptRows(data || []);
      setApptLoading(false);
    };
    fetchAppts();
  }, [lead?.id, lead?.dealer_id]);

  const handleAddAppt = async () => {
    const apptAt = localInputToIso(apptForm.appointment_date);
    if (!apptAt) return;
    if (!(await canBookCar(supabase, lead.car_listing?.id || lead.car_listing_id))) {
      toast.error('This car is sold. Link another car to this buyer before booking a viewing.');
      return;
    }
    setApptSaving(true);
    const { data, error } = await supabase.from('appointments').insert({
      dealer_id: lead.dealer_id,
      lead_id: lead.id,
      car_listing_id: lead.car_listing?.id || null,
      buyer_name: lead.buyer_name || null,
      buyer_phone: lead.phone || null,
      appointment_date: apptAt,
      booking_type: apptForm.booking_type || 'viewing',
      notes: apptForm.notes || null,
      status: 'scheduled',
    }).select().single();
    if (!error && data) {
      setApptRows(r => [...r, data].sort((a, b) => new Date(a.appointment_date) - new Date(b.appointment_date)));
      setApptForm({ appointment_date: '', booking_type: 'viewing', notes: '' });
      setShowAddAppt(false);
      toast.success('Appointment scheduled');
    } else {
      toast.error('Failed to schedule appointment');
    }
    setApptSaving(false);
  };

  const handleCancelAppt = async (id) => {
    const { error } = await supabase.from('appointments').update({ status: 'cancelled' }).eq('id', id);
    if (!error) setApptRows(r => r.map(a => a.id === id ? { ...a, status: 'cancelled' } : a));
  };

  const handleAttachAddon = async () => {
    if (!addonForm.product_id || !addonForm.sold_price) { return; }
    setAttachSaving(true);
    try {
      const { data, error } = await supabase.from('deal_products').insert({
        dealer_id:  lead.dealer_id,
        lead_id:    lead.id,
        listing_id: lead.car_listing_id || null,
        product_id: addonForm.product_id,
        sold_price: Number(addonForm.sold_price),
        notes:      addonForm.notes.trim() || null,
      }).select('id, sold_price, notes, product_id, dealer_products(name, category)').single();
      if (error) throw error;
      if (data) setDealAddons(p => [...p, data]);
      setAddonForm({ product_id: '', sold_price: '', notes: '' });
      setShowAttach(false);
      toast.success('Add-on attached');
    } catch (err) {
      if (err?.message?.includes('Out of stock')) {
        toast.error('This product is out of stock');
      } else {
        toast.error('Failed to attach add-on');
      }
    }
    setAttachSaving(false);
  };

  const handleRemoveAddon = async (id) => {
    await supabase.from('deal_products').delete().eq('id', id);
    setDealAddons(p => p.filter(a => a.id !== id));
    toast.success('Removed');
  };

  const hpInstalment = useMemo(() => calcEIR(Number(hpForm.amount), hpForm.rate, hpForm.tenure), [hpForm.amount, hpForm.rate, hpForm.tenure]);

  const handleAddHP = async () => {
    if (!hpForm.bank || !hpForm.amount || Number(hpForm.amount) <= 0) { toast.error('Bank and loan amount required'); return; }
    const requiredDocs = EMP_TEMPLATES[hpEmpType] || EMP_TEMPLATES.employed;
    const missingDocs = requiredDocs.filter(k => !hpDocCheck[k]);
    if (missingDocs.length > 0) {
      toast.error(`${missingDocs.length} required doc(s) missing — tick all before submitting`);
      return;
    }
    setHpSaving(true);
    const car = lead?.car_listing;
    const prefilledDocs = Object.fromEntries(requiredDocs.map(k => [k, !!hpDocCheck[k]]));
    const { data, error } = await supabase.from('deal_financing').insert({
      dealer_id: lead.dealer_id, lead_id: lead.id, listing_id: lead.car_listing_id || null,
      bank_name: hpForm.bank, loan_amount: Number(hpForm.amount), tenure_months: hpForm.tenure,
      annual_rate_pct: hpForm.rate, monthly_install: Math.round(hpInstalment),
      margin_pct: car?.selling_price ? Number(((Number(hpForm.amount) / car.selling_price) * 100).toFixed(1)) : null,
      notes: hpForm.notes.trim() || null, submitted_at: new Date().toISOString(),
      queue_order: hpRows.length + 1,
      attempt_number: hpRows.length + 1,
      employment_type: hpEmpType,
      hp_docs: prefilledDocs,
    }).select().single();
    if (error) { toast.error('Failed to add HP submission'); } else {
      setHpRows(p => [data, ...p]);
      setShowAddHP(false);
      setHpForm({ bank: '', amount: '', tenure: 84, rate: 3.5, notes: '' });
      setHpDocCheck({});
      setHpEmpType('employed');
      toast.success('HP submission added');
    }
    setHpSaving(false);
  };

  const handleUpdateHPStatus = async (id, status, category) => {
    const patch = { status };
    if (status === 'approved') patch.approved_at = new Date().toISOString();
    if (status === 'disbursed') patch.disbursed_at = new Date().toISOString();
    if (status === 'rejected' && category) patch.rejection_reason_category = category;
    const { error } = await supabase.from('deal_financing').update(patch).eq('id', id);
    if (!error) {
      setHpRows(p => p.map(r => r.id === id ? { ...r, ...patch } : r));
      if (status === 'rejected') { setRejectingRowId(null); setRejectCategory(''); setNextBankPrompt(true); setNextBank(''); }
    }
  };

  const handleSubmitNextBank = async () => {
    if (!nextBank) return;
    setNextBankSaving(true);
    const car = lead?.car_listing;
    const prevRow = hpRows.find(r => r.status === 'rejected') || hpRows[0];
    const { data, error } = await supabase.from('deal_financing').insert({
      dealer_id: lead.dealer_id, lead_id: lead.id, listing_id: lead.car_listing_id || null,
      bank_name: nextBank,
      loan_amount: prevRow?.loan_amount || 0,
      tenure_months: prevRow?.tenure_months || 84,
      annual_rate_pct: prevRow?.annual_rate_pct || 3.5,
      monthly_install: prevRow?.monthly_install || 0,
      margin_pct: prevRow?.margin_pct || null,
      submitted_at: new Date().toISOString(),
      attempt_number: hpRows.length + 1,
      queue_order: hpRows.length + 1,
    }).select().single();
    if (error) { toast.error('Failed'); } else {
      setHpRows(p => [data, ...p]);
      setNextBankPrompt(false);
      setNextBank('');
      toast.success(`Submitted to ${nextBank}`);
    }
    setNextBankSaving(false);
  };

  const handleToggleDoc = async (rowId, docKey, current) => {
    const row = hpRows.find(r => r.id === rowId);
    const updated = { ...(row?.hp_docs || {}), [docKey]: !current };
    const { error } = await supabase.from('deal_financing').update({ hp_docs: updated }).eq('id', rowId);
    if (!error) setHpRows(p => p.map(r => r.id === rowId ? { ...r, hp_docs: updated } : r));
  };

  // HP-5: JPJ transfer tracking
  const handleJPJStatus = async (newStatus) => {
    const patch = { jpj_status: newStatus };
    if (newStatus === 'submitted') patch.jpj_submitted_at = new Date().toISOString();
    if (newStatus === 'completed') patch.jpj_completed_at = new Date().toISOString();
    const { error } = await supabase.from('leads').update(patch).eq('id', lead.id);
    if (!error) {
      setLead(p => ({ ...p, ...patch }));
      toast.success(newStatus === 'submitted' ? 'JPJ submitted' : newStatus === 'completed' ? 'JPJ completed' : 'JPJ reset');
    }
  };

  // HP-4: LOU tracking — LOU typically valid 7-14 days
  const handleSetLOU = async (rowId) => {
    const today = new Date().toISOString().slice(0, 10);
    const expires = new Date();
    expires.setDate(expires.getDate() + 14);
    const expiresStr = expires.toISOString().slice(0, 10);
    const patch = { lou_received_at: new Date().toISOString(), lou_expires_at: expiresStr };
    const { error } = await supabase.from('deal_financing').update(patch).eq('id', rowId);
    if (!error) {
      setHpRows(p => p.map(r => r.id === rowId ? { ...r, ...patch } : r));
      toast.success('LOU logged — expires in 14 days');
    }
  };

  const handleGenerateDealLink = async () => {
    if (!car || !lead?.dealer_id) return;
    setGeneratingLink(true);
    try {
      const { data: { user: currentUser } } = await supabase.auth.getUser();
      const [dealerRes, salesmanRes] = await Promise.all([
        supabase.from('profiles').select('site_name, brand_color, whatsapp_number, site_logo_url, deal_disclaimer').eq('id', lead.dealer_id).maybeSingle(),
        currentUser ? supabase.from('profiles').select('full_name, whatsapp_number').eq('id', currentUser.id).maybeSingle() : Promise.resolve({ data: null }),
      ]);
      const dealerProfile  = dealerRes.data;
      const salesmanProfile = salesmanRes.data;

      const { data: fullCar } = await supabase
        .from('car_listings')
        .select('brand, model, year, selling_price, images, city, state, mileage, transmission, fuel_type, included_services, engine_cc')
        .eq('id', car.id)
        .maybeSingle();

      const carPrice   = Number(fullCar?.selling_price || car.selling_price || 0);
      const ccToUse    = calcState.engineCc || (fullCar?.engine_cc ? String(fullCar.engine_cc) : '');
      const loanAmt    = Math.max(0, carPrice - carPrice * calcState.dpPct / 100);
      // intRate IS the EIR now (reducing balance). The old line here guessed
      // an "EIR" as flat x 1.85 and put that guess on the buyer's deal sheet.
      const loan       = loanTotals(loanAmt, calcState.intRate, calcState.loanTerm * 12);
      const monthly    = loan.monthly;
      const eir        = calcState.intRate;
      const roadTax    = calcRoadTaxEst(ccToUse);
      const insCalc    = motorPremium({ sumInsured: carPrice, cc: ccToUse, ncd: calcState.insNcd, region: insuranceRegion(fullCar?.state) });
      const addonsTotal = dealAddons.reduce((s, a) => s + Number(a.sold_price), 0);
      const feesTotal  = (roadTax || 0) + (insCalc?.total || 0) + 150;
      const token      = crypto.randomUUID();
      const expiresAt  = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

      const snapshot = {
        buyer_name: lead.buyer_name || null,
        salesman: salesmanProfile ? {
          name:     salesmanProfile.full_name || null,
          whatsapp: salesmanProfile.whatsapp_number || null,
        } : null,
        car: {
          brand: fullCar?.brand || car.brand,
          model: fullCar?.model || car.model,
          year:  fullCar?.year  || car.year,
          selling_price: carPrice,
          images: fullCar?.images || car.images || [],
          city:   fullCar?.city  || car.city,
          state:  fullCar?.state || car.state,
          mileage: fullCar?.mileage,
          transmission: fullCar?.transmission,
          fuel_type: fullCar?.fuel_type,
          included_services: fullCar?.included_services || [],
          engine_cc: fullCar?.engine_cc || null,
        },
        dealer: {
          name:        dealerProfile?.site_name    || 'Dealership',
          brand_color: dealerProfile?.brand_color  || '#dc2626',
          whatsapp:    dealerProfile?.whatsapp_number || null,
          logo_url:    dealerProfile?.site_logo_url || null,
          disclaimer:  dealerProfile?.deal_disclaimer || null,
        },
        addons: dealAddons.map(a => ({
          name:     a.dealer_products?.name || '',
          category: a.dealer_products?.category || 'other',
          price:    Number(a.sold_price),
        })),
        financing_calc: {
          dp_pct:         calcState.dpPct,
          loan_amount:    Math.round(loanAmt),
          tenure_years:   calcState.loanTerm,
          interest_rate:  calcState.intRate,
          rate_basis:     RATE_BASIS,
          monthly_install: Math.round(monthly),
          eir,
          total_interest:  Math.round(loan.totalInterest),
          total_repayment: Math.round(loan.totalRepayment),
        },
        fees: {
          road_tax:  roadTax || 0,
          insurance: insCalc?.total || 0,
          insurance_breakdown: insCalc || null,
          puspakom:  150,
          engine_cc: ccToUse || null,
          ncd: calcState.insNcd,
        },
        car_price:    carPrice,
        addons_total: addonsTotal,
        fees_total:   feesTotal,
        grand_total:  carPrice + addonsTotal + feesTotal,
        generated_at: new Date().toISOString(),
        expires_at:   expiresAt,
      };

      const { error } = await supabase
        .from('leads')
        .update({ deal_token: token, deal_token_expires_at: expiresAt, deal_snapshot: snapshot })
        .eq('id', lead.id);

      if (error) { toast.error('Failed to generate link'); return; }

      const url = `${window.location.origin}/deal/${token}`;
      setDealLink(url);
      setMinsLeft(60);
      toast.success('Deal sheet ready');
    } finally {
      setGeneratingLink(false);
    }
  };

  // ── WhatsApp templates load (SET-1) ──────────────────────────────────────────
  useEffect(() => {
    if (!lead?.dealer_id) return;
    supabase.from('profiles').select('whatsapp_templates').eq('id', lead.dealer_id).maybeSingle()
      .then(({ data }) => {
        const t = data?.whatsapp_templates;
        if (Array.isArray(t) && t.length > 0) setWaTemplates(t);
      });
  }, [lead?.dealer_id]);

  // ── Trade-in load ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!lead?.id) return;
    supabase.from('trade_ins').select('*').eq('lead_id', lead.id).maybeSingle()
      .then(({ data }) => {
        if (data) {
          setTradeIn(data);
          setTiForm({ plate_number: data.plate_number || '', brand: data.brand || '', model: data.model || '', year: data.year ? String(data.year) : '', mileage: data.mileage ? String(data.mileage) : '', colour: data.colour || '', condition: data.condition || 'good', valuation: data.valuation ? String(data.valuation) : '', agreed_price: data.agreed_price ? String(data.agreed_price) : '', notes: data.notes || '' });
        }
      });
  }, [lead?.id]);

  // A price waiting for approval on this lead (read fails quietly until the table exists).
  const loadPriceRequest = useCallback(async () => {
    if (!lead?.id) return;
    const { data } = await supabase.from('deal_price_approvals')
      .select('id, asking_price, agreed_price, created_at, requester:requested_by(full_name)')
      .eq('lead_id', lead.id).eq('status', 'pending').maybeSingle();
    setPriceRequest(data || null);
  }, [lead?.id]);
  useEffect(() => { loadPriceRequest(); }, [loadPriceRequest]);
  useEffect(() => {
    if (!lead?.dealer_id) return;
    supabase.rpc('can_approve_dealer_discount', { p_dealer: lead.dealer_id })
      .then(({ data }) => setCanApprove(data === true));
  }, [lead?.dealer_id]);

  if (!lead) return null;

  const days     = getLeadAgeDays(lead.created_at);
  const ageCls   = ageTextColor(days);
  const car      = lead.car_listing;
  const carLabel = car ? `${car.year || ''} ${car.brand || ''} ${car.model || ''}`.trim() : null;
  const instalment = car?.selling_price ? calcInstalment(car.selling_price, car) : null;
  const carThumb   = car?.images?.[0] || null;
  const initials   = getInitials(lead.buyer_name);
  const avatarBg   = '#374151';
  const stageCfg   = STAGE_CONFIG[lead.stage] || STAGE_CONFIG.new;
  const currentStageIdx = STAGE_ORDER.indexOf(lead.stage);
  const nextStage  = currentStageIdx < STAGE_ORDER.length - 1 ? STAGE_ORDER[currentStageIdx + 1] : null;
  const isTerminal = lead.stage === 'won' || lead.stage === 'lost' || lead.stage === 'closed_won' || lead.stage === 'closed_lost';

  // ── Inline deal calculator ────────────────────────────────────────────────────
  const carPriceNum    = car?.selling_price ? Number(car.selling_price) : 0;
  const dealLoanAmt    = Math.max(0, carPriceNum - carPriceNum * calcState.dpPct / 100);
  const dealMonthly    = loanTotals(dealLoanAmt, calcState.intRate, calcState.loanTerm * 12).monthly;
  const dealRoadTax    = calcRoadTaxEst(calcState.engineCc);
  const dealInsCalc    = motorPremium({ sumInsured: carPriceNum, cc: calcState.engineCc, ncd: calcState.insNcd, region: insuranceRegion(car?.state) });
  const dealAddonsAmt  = dealAddons.reduce((s, a) => s + Number(a.sold_price), 0);
  const dealOnRoad     = carPriceNum + dealAddonsAmt + (dealRoadTax || 0) + (dealInsCalc?.total || 0) + 150;

  // ── Inline edit ──────────────────────────────────────────────────────────────
  function startEdit(field) {
    setEditingField(field);
    setEditVal((field === 'name' ? lead.buyer_name : lead.phone) || '');
  }

  async function saveEdit() {
    if (!(editVal || '').trim() || editingField === null) { setEditingField(null); return; }
    const field = editingField;
    // A phone shorter than this is junk ('601', '1212112') and produces a
    // wa.me link that goes nowhere.
    if (field === 'phone' && editVal.replace(/\D/g, '').length < 9) {
      toast.error('That does not look like a full phone number');
      return;
    }
    const payload = field === 'name' ? { buyer_name: editVal.trim() } : { phone: editVal.trim() };
    setEditingField(null);
    try {
      const updated = await onUpdate(lead.id, payload);
      setLead(p => ({ ...p, ...payload, ...(updated || {}) }));
    } catch { toast.error('Failed to save'); }
  }

  // ── Stage change ──────────────────────────────────────────────────────────────
  function handleStageChange(newStage) {
    if (newStage === lead.stage) return;
    // A closed deal has a customer, handover steps and a sold car. Moving the lead
    // backward would orphan them, so the only way out is Undo sale (undo_car_sale).
    if (lead.stage === 'won' || lead.stage === 'closed_won') {
      if (lead.car_listing_id) offerUndoSale(lead.car_listing_id, () => { window.location.reload(); });
      else toast.error('This deal is closed. It cannot be moved back.');
      return;
    }
    if (newStage === 'lost') {
      setPendingStage('lost');
      setShowLossPanel(true);
      return;
    }
    if (newStage === 'won') {
      setSelectedCloser(lead.salesman_id || lead.assigned_to || '');
      setAgreedPrice(lead.car_listing?.selling_price ? String(lead.car_listing.selling_price) : '');
      setShowCloseModal(true);
      return;
    }
    const oldStage = lead.stage;
    setLead(p => ({ ...p, stage: newStage }));
    onUpdate(lead.id, { stage: newStage })
      .then(updated => {
        if (updated) setLead(updated);
        addActivity({ activity_type: 'stage_changed', from_stage: oldStage, to_stage: newStage }).catch(() => {});
      })
      .catch(() => {
        setLead(p => ({ ...p, stage: oldStage }));
        toast.error('Error saving — please try again');
      });
  }

  async function confirmCloseSale() {
    setCloseSaving(true);
    const oldStage = lead.stage;
    try {
      // The closer goes on the LEAD: the won trigger (auto_create_customer_on_won) marks the
      // car sold and credits COALESCE(car.assigned_to, lead.salesman_id), and
      // fn_sync_stock_unit_on_sale moves the stock unit. This used to write the car and stock
      // here as well, after the trigger, which let a second "Won" on a sold car re-stamp
      // sold_at and hand the first salesman's credit to someone else.
      const price = Number(agreedPrice) || null;
      const { data: res, error: rpcErr } = await supabase.rpc('close_deal_at_price', {
        p_lead: lead.id, p_agreed: price, p_closer: selectedCloser || null,
      });
      if (rpcErr && rpcErr.code !== 'PGRST202') throw rpcErr;
      if (res?.status === 'pending') {
        setShowCloseModal(false);
        loadPriceRequest();
        toast.success('Sent to the dealer to approve the price. The deal closes once they say yes.');
        return;
      }
      let updated;
      if (rpcErr) {
        // close_deal_at_price is not on the database yet (queued migration): close the old way.
        const patch = { stage: 'won', ...(selectedCloser ? { salesman_id: selectedCloser } : {}) };
        updated = await onUpdate(lead.id, patch);
        setLead(p => ({ ...p, ...patch, ...(updated || {}) }));
      } else {
        updated = await onUpdate(lead.id, {}); // re-read the row the function wrote
        setLead(p => ({ ...p, stage: 'won', ...(updated || {}) }));
      }
      addActivity({ activity_type: 'stage_changed', from_stage: oldStage, to_stage: 'won' }).catch(() => {});

      // The car's OTHER open leads keep their stage (owner, SOLD-1): each shows
      // "sold by another seller" with Offer another car / Mark lost, here and in
      // the linked salesman panel. They used to be marked lost here without a word.

      setShowCloseModal(false);
      toast.success('Sale closed — inventory updated');
    } catch (e) {
      const msg = String(e?.message || '');
      if (msg.includes('car_already_won')) toast.error('This car is already sold to another buyer. Undo that sale first.');
      else if (msg.includes('bad_price')) toast.error('Enter the price agreed with the buyer.');
      else if (msg.includes('discount_needs_approval')) toast.error('This price is over the discount limit and needs the dealer to approve it.');
      else toast.error('Error saving — please try again');
    } finally {
      setCloseSaving(false);
    }
  }

  async function decidePrice(approve) {
    if (!priceRequest) return;
    setDeciding(true);
    const { data, error } = await supabase.rpc('decide_deal_price', { p_approval: priceRequest.id, p_approve: approve });
    setDeciding(false);
    if (error) { toast.error('Could not save your answer. Try again.'); return; }
    setPriceRequest(null);
    if (data?.status === 'approved') {
      const updated = await onUpdate(lead.id, {}).catch(() => null);
      setLead(p => ({ ...p, stage: 'won', ...(updated || {}) }));
      toast.success('Price approved. The deal is closed.');
    } else if (data?.status === 'expired') {
      toast('This lead was already closed, so the request was dropped.');
    } else {
      toast.success('Not approved. The salesman has been told.');
    }
  }

  // BROKER-4: the broker pressed Won on this buyer; the dealer confirms or rejects (migration 20261117b).
  async function decideBrokerWon(approve) {
    setBrokerDeciding(true);
    const { data, error } = await supabase.rpc('dealer_decide_broker_won', { p_lead: lead.id, p_approve: approve });
    setBrokerDeciding(false);
    if (error) {
      toast.error(error.code === 'PGRST202' ? 'This goes live with tonight\'s update.' : 'Could not save your answer. Try again.');
      return;
    }
    if (!data?.ok) {
      const why = { car_already_won: 'This car is already sold to another buyer.', no_car: 'Link a car to this lead first.', forbidden: 'Only the dealership owner can confirm a broker\'s sale.', no_request: 'The broker has since changed this lead. Nothing to confirm.' };
      toast.error(why[data?.reason] || 'Could not save your answer. Try again.');
      if (data?.reason === 'no_request') setLead(p => ({ ...p, won_requested_at: null }));
      return;
    }
    const updated = await onUpdate(lead.id, {}).catch(() => null);
    setLead(p => ({ ...p, won_requested_at: null, ...(approve ? { stage: 'won' } : {}), ...(updated || {}) }));
    toast.success(approve ? 'Sale confirmed. The car is sold and the broker\'s lead is Won.' : 'Not confirmed. The broker has been told.');
  }

  async function confirmLoss() {
    if (!selectedLossReason) { toast.error('Please select a reason'); return; }
    setSavingLoss(true);
    const oldStage = lead.stage;
    try {
      const updated = await onUpdate(lead.id, { stage: 'lost', loss_reason: selectedLossReason, loss_notes: lossNotes || null });
      setLead(p => ({ ...p, stage: 'lost', ...(updated || {}) }));
      await addActivity({ activity_type: 'stage_changed', from_stage: oldStage, to_stage: 'lost', note: `Lost: ${selectedLossReason}` });
      setShowLossPanel(false);
      toast.success('Lead marked as lost');
    } catch { toast.error('Error saving'); }
    finally { setSavingLoss(false); }
  }

  // ── Follow-up ────────────────────────────────────────────────────────────────
  async function saveFollowUp(val) {
    setFollowUpDate(val);
    setSavingFollowUp(true);
    try {
      const updated = await onUpdate(lead.id, { follow_up_at: val || null });
      if (updated) setLead(updated);
      toast.success('Follow-up saved');
    } catch { toast.error('Error saving'); }
    finally { setSavingFollowUp(false); }
  }

  // ── Assign salesman ──────────────────────────────────────────────────────────
  async function handleAssign(uid) {
    // BROKER-1: a lead an outside broker brought is theirs for commission. Moving it to a team member
    // never silently erases that: the dealer must say so, and the history keeps who it came from.
    const credit = initialLead?.broker_credit;
    if (credit && uid && !await askConfirm(`${brokerCreditSummary(credit)}\n\nGive it to a team member anyway? The broker's claim does not go away.`, { confirmLabel: "Assign anyway" })) return;
    setAssignedTo(uid);
    try {
      const updated = await onUpdate(lead.id, { assigned_to: uid || null, salesman_id: uid || null });
      if (updated) setLead(updated);
      const name = teamMembers.find(m => m.id === uid)?.full_name || 'nobody';
      await addActivity({ activity_type: 'assigned', note: `Assigned to ${name}${credit ? ` (credited to broker ${credit.owner.name || 'outside seller'} via ${credit.owner.via === 'registration' ? 'registration' : 'their page'})` : ''}` });
      toast.success('Assigned');
    } catch { toast.error('Error saving'); }
  }

  // ── Notes auto-save ──────────────────────────────────────────────────────────
  function handleNotesChange(val) {
    setNotes(val);
    setNotesSaved(false);
    if (notesDebounce.current) clearTimeout(notesDebounce.current);
    notesDebounce.current = setTimeout(async () => {
      try {
        await onUpdate(lead.id, { notes: val });
        setNotesSaved(true);
        setTimeout(() => setNotesSaved(false), 1500);
      } catch { /* silent */ }
    }, 800);
  }

  async function saveTradeIn() {
    setTiSaving(true);
    const payload = {
      dealer_id: lead.dealer_id, lead_id: lead.id,
      plate_number: tiForm.plate_number || null, brand: tiForm.brand || null, model: tiForm.model || null,
      year: tiForm.year ? Number(tiForm.year) : null, mileage: tiForm.mileage ? Number(tiForm.mileage) : null,
      colour: tiForm.colour || null, condition: tiForm.condition || null,
      valuation: tiForm.valuation ? Number(tiForm.valuation) : null,
      agreed_price: tiForm.agreed_price ? Number(tiForm.agreed_price) : null,
      notes: tiForm.notes || null,
    };
    try {
      if (tradeIn?.id) {
        const { error } = await supabase.from('trade_ins').update(payload).eq('id', tradeIn.id);
        if (error) throw error;
        setTradeIn(t => ({ ...t, ...payload }));
      } else {
        const { data, error } = await supabase.from('trade_ins').insert(payload).select().single();
        if (error) throw error;
        setTradeIn(data);
      }
      toast.success('Trade-in saved');
      setTradeInOpen(false);
    } catch { toast.error('Error saving trade-in'); }
    finally { setTiSaving(false); }
  }

  // ── Deposit save ─────────────────────────────────────────────────────────────
  async function saveDeposit() {
    setDepositSaving(true);
    try {
      const payload = {
        deposit_amount:     depositAmount !== '' ? Number(depositAmount) : null,
        deposit_date:       depositDate || null,
        deposit_method:     depositMethod || null,
        deposit_receipt_no: depositReceiptNo || null,
        deposit_balance_due: depositBalanceDue !== '' ? Number(depositBalanceDue) : null,
      };
      const updated = await onUpdate(lead.id, payload);
      if (updated) setLead(updated);
      toast.success('Deposit saved');
    } catch { toast.error('Error saving deposit'); }
    finally { setDepositSaving(false); }
  }

  // ── Car search & link ────────────────────────────────────────────────────────
  async function searchCars(q) {
    if (!lead?.dealer_id) return;
    // Strip LIKE wildcards (% _ \) and PostgREST filter delimiters ( , ( ) ) so a
    // typed search term can't corrupt the .or() filter or act as a wildcard.
    const s = String(q || '').replace(/[%_\\(),]/g, '').trim();
    if (!s) { setCarResults([]); return; }
    setCarSearching(true);
    const { data } = await supabase
      .from('car_listings')
      .select('id, brand, model, year, selling_price, images, city, state, slug')
      .eq('dealer_id', lead.dealer_id)
      .in('status', ['available', 'reserved'])
      .or(`brand.ilike.%${s}%,model.ilike.%${s}%`)
      .limit(8);
    setCarResults(data || []);
    setCarSearching(false);
  }

  async function linkCar(carId) {
    const before = lead;
    const offering = before?.car_listing?.status === 'sold';
    try {
      const picked = carResults.find(c => c.id === carId) || null;
      const updated = await onUpdate(lead.id, { car_listing_id: carId });
      if (updated) setLead(updated);
      else {
        // Fetch the car to display it
        const { data } = await supabase.from('car_listings').select('id,brand,model,year,selling_price,images,city,state,slug,status').eq('id', carId).maybeSingle();
        setLead(p => ({ ...p, car_listing_id: carId, car_listing: data }));
      }
      setShowCarSearch(false);
      setCarSearch('');
      // Replacing a car another seller sold: offer the WhatsApp draft. A person sends it.
      const digits = String(before?.phone || '').replace(/\D/g, '');
      if (offering && picked && digits.length >= 9) {
        const sold = before.car_listing;
        const msg = offerAnotherCarMessage({
          buyer: before.buyer_name,
          seller: null,
          soldCar: [sold.year, sold.brand, sold.model].filter(Boolean).join(' '),
          newCar: [picked.year, picked.brand, picked.model].filter(Boolean).join(' '),
          price: picked.selling_price,
          link: picked.slug ? `${SITE_URL}/showroom/${picked.slug}` : null,
          lang: 'ms',
        });
        toast.success('Car linked', {
          duration: 12000,
          action: { label: 'Send on WhatsApp', onClick: () => window.open(`https://wa.me/${digits}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener') },
        });
      } else toast.success('Car linked');
    } catch { toast.error('Error linking car'); }
  }

  async function markCarSoldLost() {
    const oldStage = lead.stage;
    try {
      const updated = await onUpdate(lead.id, { stage: 'lost', loss_reason: CAR_SOLD_REASON });
      setLead(p => ({ ...p, stage: 'lost', loss_reason: CAR_SOLD_REASON, ...(updated || {}) }));
      addActivity({ activity_type: 'stage_changed', from_stage: oldStage, to_stage: 'lost', note: 'Lost: car sold by another seller' }).catch(() => {});
      toast.success('Lead marked as lost');
    } catch { toast.error('Error saving'); }
  }

  // ── Manual activity log ──────────────────────────────────────────────────────
  async function handleLog() {
    if (!logNote.trim()) { toast.error('Enter a note'); return; }
    setLogging(true);
    try {
      await addActivity({ activity_type: logType, note: logNote.trim() });
      setLogNote('');
      toast.success('Activity logged');
    } catch { toast.error('Error logging'); }
    finally { setLogging(false); }
  }

  // ── Delete ───────────────────────────────────────────────────────────────────
  async function handleDelete() {
    setDeleting(true);
    try {
      await onDelete(lead.id);
      toast.success('Lead deleted');
      onClose();
    } catch {
      toast.error('Error deleting');
      setDeleting(false);
    }
  }

  // ── WhatsApp template open ────────────────────────────────────────────────────
  function openTemplate(tpl) {
    const msg = renderWaTemplate(tpl.message, lead, car);
    window.open(`https://wa.me/${formatWhatsAppURL(lead.phone).replace('https://wa.me/', '')}?text=${encodeURIComponent(msg)}`, '_blank');
    addActivity({ activity_type: 'whatsapp_sent', note: `Sent: ${tpl.label}` }).catch(() => {});
  }

  // ── Follow-up overdue calc ────────────────────────────────────────────────────
  let fuOverdueDays = 0;
  if (followUpDate) {
    const today = new Date(); today.setHours(0,0,0,0);
    const fd    = new Date(followUpDate); fd.setHours(0,0,0,0);
    fuOverdueDays = Math.round((today - fd) / 86400000);
  }

  // ── White modal styles ──────────────────────────────────────────────────────
  const w = {
    inp: { width: '100%', background: '#f5f6f8', border: 'none', borderRadius: 10, padding: '9px 13px', color: '#111827', fontSize: 13, fontFamily: "system-ui, sans-serif", outline: 'none', boxSizing: 'border-box' },
    label: { fontSize: 10, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#9ca3af', margin: '0 0 8px', display: 'block' },
    section: { background: '#fff', border: 'none', borderRadius: 16, padding: '16px 18px', marginBottom: 12, boxShadow: '0 1px 2px rgba(17,24,39,0.06), 0 4px 14px rgba(17,24,39,0.08)' },
    divider: { height: 1, background: 'rgba(17,24,39,0.06)', margin: '16px 0' },
  };

  // One car search, used to link a first car and to offer another after a sale.
  const carSearchBox = (
                    <div>
                      <div style={{ position: 'relative', marginBottom: 6 }}>
                        <Search style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', width: 13, height: 13, color: '#9ca3af', pointerEvents: 'none' }} />
                        <input autoFocus value={carSearch} onChange={e => { setCarSearch(e.target.value); if (e.target.value.length > 0) searchCars(e.target.value); }}
                          placeholder="Search brand or model…" style={{ ...w.inp, paddingLeft: 32 }} className="ld-inp" />
                      </div>
                      {carSearching && <p style={{ fontSize: 11, color: '#9ca3af' }}>Searching…</p>}
                      {carResults.map(c => (
                        <button key={c.id} onClick={() => linkCar(c.id)}
                          style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 10px', marginBottom: 4, background: '#f5f6f8', border: 'none', borderRadius: 6, cursor: 'pointer', textAlign: 'left' }}>
                          <span style={{ fontSize: 12, color: '#111827' }}>{c.year} {c.brand} {c.model}</span>
                          {c.selling_price && <span style={{ fontSize: 11, color: '#dc2626', fontWeight: 600 }}>RM {c.selling_price.toLocaleString()}</span>}
                        </button>
                      ))}
                    </div>
  );


  return (
    <>
      {/* The conversation, over this drawer. ChatSheet portals to document.body
          so it clears this drawer's stacking context; it deliberately layers ON
          TOP rather than replacing the drawer, so closing the chat puts the
          seller back on the lead they were reading. */}
      {chatOpen && chatThread && (
        <ChatSheet
          threadId={chatThread.id}
          buyerName={lead.buyer_name || 'Buyer'}
          carLabel={carLabel}
          theme="light"
          onClose={() => { setChatOpen(false); setChatThread(t => (t ? { ...t, seller_unread: 0 } : t)); }}
        />
      )}

      {/* Backdrop */}
      <div style={{ position: 'fixed', inset: 0, zIndex: 40, background: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(4px)', WebkitBackdropFilter: 'blur(4px)' }} onClick={onClose} />

      {/* Centered modal */}
      <div style={{ position: 'fixed', inset: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, pointerEvents: 'none' }}>
        <div style={{ width: '100%', maxWidth: 700, maxHeight: '92vh', background: '#ffffff', border: 'none', borderRadius: 20, boxShadow: '0 24px 80px rgba(17,24,39,0.22)', display: 'flex', flexDirection: 'column', overflow: 'hidden', fontFamily: "system-ui, sans-serif", animation: 'ldPop 0.16s ease', pointerEvents: 'auto' }}>
          <style>{`
            @keyframes ldPop { from { transform: scale(0.97); opacity:0; } to { transform:scale(1); opacity:1; } }
            .ld-inp:focus { box-shadow: 0 0 0 2px rgba(17,24,39,0.18); outline: none; }
          `}</style>

          {/* ── HEADER ── */}
          <div style={{ padding: '20px 20px 0', background: '#fff', flexShrink: 0 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, marginBottom: 14 }}>
              {/* Avatar */}
              <div style={{ width: 50, height: 50, borderRadius: '50%', background: avatarBg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, fontWeight: 800, color: 'white', flexShrink: 0, letterSpacing: '-0.5px' }}>
                {initials}
              </div>

              {/* Name + phone + badges */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
                  {editingField === 'name' ? (
                    <input autoFocus value={editVal} onChange={e => setEditVal(e.target.value)} onBlur={saveEdit}
                      onKeyDown={e => { if (e.key === 'Enter') saveEdit(); if (e.key === 'Escape') setEditingField(null); }}
                      style={{ ...w.inp, padding: '3px 8px', fontSize: 17, fontWeight: 600, flex: 1 }} className="ld-inp" />
                  ) : (
                    <>
                      <h2 style={{ fontSize: 18, fontWeight: 700, color: '#111827', margin: 0 }}>{lead.buyer_name}</h2>
                      <button onClick={() => startEdit('name')} style={{ background: 'none', border: 'none', padding: 2, cursor: 'pointer', color: '#d1d5db', flexShrink: 0 }}>
                        <Pencil style={{ width: 12, height: 12 }} />
                      </button>
                    </>
                  )}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  {editingField === 'phone' ? (
                    <input autoFocus value={editVal} onChange={e => setEditVal(e.target.value)} onBlur={saveEdit}
                      onKeyDown={e => { if (e.key === 'Enter') saveEdit(); if (e.key === 'Escape') setEditingField(null); }}
                      style={{ ...w.inp, padding: '2px 8px', fontSize: 13, width: 180 }} className="ld-inp" />
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <a href={`tel:${lead.phone}`} style={{ fontSize: 13, color: '#6b7280', textDecoration: 'none' }}>{lead.phone || '—'}</a>
                      <button onClick={() => startEdit('phone')} style={{ background: 'none', border: 'none', padding: 2, cursor: 'pointer', color: '#d1d5db' }}>
                        <Pencil style={{ width: 10, height: 10 }} />
                      </button>
                    </div>
                  )}
                  <LeadSourceBadge source={lead.lead_source} />
                  {lead.buyer_state && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 11, color: '#6b7280', background: '#f5f6f8', border: 'none', borderRadius: 20, padding: '1px 8px', fontWeight: 600 }}>
                      <MapPin style={{ width: 10, height: 10 }} />{lead.buyer_state}
                    </span>
                  )}
                  <span style={{ fontSize: 11, color: '#9ca3af' }}>{days === 0 ? 'Today' : `${days}d ago`}</span>
                </div>
              </div>

              {/* Close */}
              <button onClick={onClose} style={{ background: '#f5f6f8', border: 'none', borderRadius: 8, width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#6b7280', flexShrink: 0 }}>
                <X style={{ width: 14, height: 14 }} />
              </button>
            </div>

            {/* CHAT-CRM: the buyer's Find me answers (budget, cash or loan, trade-in, when). */}
            {chatThread && <div style={{ marginBottom: 12 }}><LeadFindMePin threadId={chatThread.id} theme="light" /></div>}

            {/* Action buttons */}
            <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
              {/* A lead from the in-app chat can have no phone at all — a guest
                  buyer never gave one. Rendering the two buttons anyway sends
                  the seller to wa.me/ and tel: with nothing after them. */}
              {/* The in-app chat. For a guest buyer this is the ONLY channel that
                  exists — they never gave a phone — so it leads. Neutral on
                  purpose: WhatsApp and Call already own a colour each and a
                  fourth accent in one row is noise. */}
              {chatThread && (
                <button onClick={() => setChatOpen(true)}
                  style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '8px', borderRadius: 8, background: '#fff', border: 'none', color: '#111827', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
                  <MessageSquare style={{ width: 13, height: 13 }} />Chat
                  {chatThread.seller_unread > 0 && (
                    <span style={{ minWidth: 16, height: 16, borderRadius: 99, background: '#dc2626', color: '#fff', fontSize: 9, fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '0 4px' }}>
                      {chatThread.seller_unread}
                    </span>
                  )}
                </button>
              )}
              {lead.phone ? (
                <>
                  <a href={formatWhatsAppURL(lead.phone)} target="_blank" rel="noopener noreferrer"
                    style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '8px', borderRadius: 8, background: '#f5f6f8', border: 'none', color: '#047857', fontSize: 12, fontWeight: 600, textDecoration: 'none' }}>
                    <MessageCircle style={{ width: 13, height: 13 }} />WhatsApp
                  </a>
                  <a href={`tel:${lead.phone}`}
                    style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '8px', borderRadius: 8, background: '#f5f6f8', border: 'none', color: '#4b5563', fontSize: 12, fontWeight: 600, textDecoration: 'none' }}>
                    <Phone style={{ width: 13, height: 13 }} />Call
                  </a>
                </>
              ) : (
                /* This used to be a dead grey label reading "reply in Inbox" —
                   advice that pointed at a tab the dealer dashboard does not
                   have. It is the control that puts the number on the lead the
                   moment the buyer shares it in the chat. */
                <button onClick={() => startEdit('phone')}
                  style={{ flex: chatThread ? 1 : 2, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '8px', borderRadius: 8, background: '#fff', border: 'none', color: '#6b7280', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
                  <Plus style={{ width: 13, height: 13 }} />Add phone
                </button>
              )}
              {nextStage && !isTerminal && (
                <button onClick={() => handleStageChange(nextStage)}
                  style={{ flex: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '8px', borderRadius: 8, background: '#dc2626', border: 'none', color: '#fff', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
                  <ChevronRight style={{ width: 13, height: 13 }} />Move to {STAGE_CONFIG[nextStage]?.label}
                </button>
              )}
            </div>

            {/* Photos from the in-app chat (trade-in, damage). Refreshes when the chat closes. */}
            {chatThread && <LeadChatPhotos leadId={lead.id} refreshKey={chatOpen ? 1 : 0} />}

            {/* Stage progress bar */}
            <div style={{ display: 'flex', alignItems: 'center', padding: '10px 0 16px', borderTop: '1px solid rgba(17,24,39,0.06)', overflowX: 'auto', gap: 0, scrollbarWidth: 'none' }}>
              {STAGE_ORDER.filter(s => s !== 'lost').map((s, i, arr) => {
                const cfg = STAGE_CONFIG[s];
                const active = s === lead.stage;
                const past = STAGE_ORDER.indexOf(s) < STAGE_ORDER.indexOf(lead.stage) && lead.stage !== 'lost';
                const isLast = i === arr.length - 1;
                return (
                  <React.Fragment key={s}>
                    <button onClick={() => handleStageChange(s)} title={cfg.label}
                      style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, minWidth: 60, background: 'none', border: 'none', cursor: 'pointer', padding: '0 4px', flexShrink: 0 }}>
                      <div style={{ width: 24, height: 24, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', border: `2px solid ${active ? cfg.headerBorder : past ? '#d1d5db' : '#e5e7eb'}`, background: active ? cfg.headerBorder : past ? '#f5f6f8' : '#fff', transition: 'all 0.15s' }}>
                        {active && <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#fff' }} />}
                        {past && <Check style={{ width: 11, height: 11, color: '#9ca3af' }} />}
                      </div>
                      <span style={{ fontSize: 9, fontWeight: active ? 700 : 500, color: active ? cfg.headerBorder : '#9ca3af', whiteSpace: 'nowrap', letterSpacing: '0.02em' }}>{cfg.label}</span>
                    </button>
                    {!isLast && <div style={{ flex: 1, height: 1, background: past ? '#d1d5db' : '#e5e7eb', minWidth: 8, marginBottom: 18 }} />}
                  </React.Fragment>
                );
              })}
              {/* Lost pill */}
              <button onClick={() => handleStageChange('lost')}
                style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, minWidth: 48, background: 'none', border: 'none', cursor: 'pointer', padding: '0 4px', flexShrink: 0 }}>
                <div style={{ width: 24, height: 24, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', border: `2px solid ${lead.stage === 'lost' ? '#dc2626' : '#f5f6f8'}`, background: lead.stage === 'lost' ? '#dc2626' : '#fff' }}>
                  {lead.stage === 'lost' && <X style={{ width: 10, height: 10, color: '#fff' }} />}
                </div>
                <span style={{ fontSize: 9, fontWeight: lead.stage === 'lost' ? 700 : 500, color: lead.stage === 'lost' ? '#dc2626' : 'transparent', whiteSpace: 'nowrap' }}>Lost</span>
              </button>
            </div>
          </div>

          {/* ── SCROLLABLE BODY ── */}
          <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', padding: '16px 20px 24px', background: '#eef0f4' }}>

            {/* Loss reason panel */}
            {priceRequest && (
              <div style={{ background: '#fff', border: 'none', borderRadius: 16, padding: 16, marginBottom: 12, boxShadow: '0 1px 2px rgba(17,24,39,0.06), 0 4px 14px rgba(17,24,39,0.08)' }}>
                <p style={{ fontSize: 13, fontWeight: 700, color: '#111827', margin: '0 0 4px' }}>Price waiting for approval</p>
                <p style={{ fontSize: 12, color: '#374151', margin: '0 0 10px' }}>
                  RM {Number(priceRequest.agreed_price).toLocaleString()} agreed, asking RM {Number(priceRequest.asking_price).toLocaleString()}
                  {' '}(RM {(Number(priceRequest.asking_price) - Number(priceRequest.agreed_price)).toLocaleString()} off)
                  {priceRequest.requester?.full_name ? `. Asked by ${priceRequest.requester.full_name}.` : '.'}
                </p>
                {canApprove ? (
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button onClick={() => decidePrice(false)} disabled={deciding}
                      style={{ flex: 1, padding: '8px', borderRadius: 6, background: '#f5f6f8', border: 'none', color: '#374151', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>Not approved</button>
                    <button onClick={() => decidePrice(true)} disabled={deciding}
                      style={{ flex: 1, padding: '8px', borderRadius: 6, background: '#dc2626', border: 'none', color: 'white', fontSize: 12, fontWeight: 600, cursor: 'pointer', opacity: deciding ? 0.6 : 1 }}>Approve and close the deal</button>
                  </div>
                ) : (
                  <p style={{ fontSize: 11, color: '#6b7280', margin: 0 }}>The dealer or a manager decides. The deal closes when they approve.</p>
                )}
              </div>
            )}

            {showCloseModal && (
              <div style={{ background: '#fff', border: 'none', borderRadius: 16, padding: 16, marginBottom: 12, boxShadow: '0 1px 2px rgba(17,24,39,0.06), 0 4px 14px rgba(17,24,39,0.08)' }}>
                <p style={{ fontSize: 13, fontWeight: 700, color: '#111827', margin: '0 0 4px' }}>Who closed this sale?</p>
                <p style={{ fontSize: 11, color: '#6b7280', margin: '0 0 12px' }}>
                  {lead.car_listing ? `${lead.car_listing.year || ''} ${lead.car_listing.brand || ''} ${lead.car_listing.model || ''}`.trim() || 'This car' : 'This car'} will be marked as sold.
                </p>
                <Select
                  value={selectedCloser}
                  onChange={e => setSelectedCloser(e.target.value)}
                  style={{ width: '100%', background: '#f5f6f8', border: 'none', borderRadius: 6, padding: '9px 13px', color: '#111827', fontSize: 13, fontFamily: "system-ui,sans-serif", outline: 'none', marginBottom: 12, cursor: 'pointer', appearance: 'none' }}
                >
                  <option value="">— Unassigned —</option>
                  {teamMembers.map(m => (
                    <option key={m.id} value={m.id}>{m.full_name}</option>
                  ))}
                </Select>
                <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: '#374151', margin: '0 0 4px' }}>Agreed price (RM)</label>
                <input
                  type="number" inputMode="numeric" min="1"
                  value={agreedPrice}
                  onChange={e => setAgreedPrice(e.target.value)}
                  style={{ width: '100%', boxSizing: 'border-box', background: '#f5f6f8', border: 'none', borderRadius: 6, padding: '9px 13px', color: '#111827', fontSize: 13, outline: 'none', marginBottom: 4 }}
                />
                {(() => {
                  const ask = Number(lead.car_listing?.selling_price) || 0;
                  const off = ask - (Number(agreedPrice) || 0);
                  return ask > 0 && Number(agreedPrice) > 0 && off > 0
                    ? <p style={{ fontSize: 11, color: '#6b7280', margin: '0 0 12px' }}>RM {off.toLocaleString()} off the asking price of RM {ask.toLocaleString()}. Over the dealer's limit, it waits for approval.</p>
                    : <div style={{ height: 8 }} />;
                })()}
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    onClick={() => setShowCloseModal(false)}
                    style={{ flex: 1, padding: '8px', borderRadius: 10, background: '#f5f6f8', border: 'none', color: '#4b5563', fontWeight: 600, fontSize: 12, cursor: 'pointer' }}
                  >
                    Cancel
                  </button>
                  <button
                    onClick={confirmCloseSale}
                    disabled={closeSaving}
                    style={{ flex: 1, padding: '8px', borderRadius: 6, background: '#111827', border: 'none', color: 'white', fontSize: 12, fontWeight: 600, cursor: 'pointer', opacity: closeSaving ? 0.6 : 1 }}
                  >
                    {closeSaving ? 'Saving…' : 'Confirm Sale'}
                  </button>
                </div>
              </div>
            )}

            {showLossPanel && (
              <div style={{ background: '#fff', border: 'none', borderRadius: 16, padding: 16, marginBottom: 12, boxShadow: '0 1px 2px rgba(17,24,39,0.06), 0 4px 14px rgba(17,24,39,0.08)' }}>
                <p style={{ fontSize: 13, fontWeight: 600, color: '#dc2626', marginBottom: 12 }}>Why was this lead lost?</p>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 12 }}>
                  {LOST_REASONS.map(r => (
                    <button key={r} onClick={() => setSelectedLossReason(r)}
                      style={{ padding: '7px 10px', borderRadius: 6, fontSize: 11, fontWeight: 500, textAlign: 'left', cursor: 'pointer', background: selectedLossReason === r ? '#111827' : '#f5f6f8', border: 'none', color: selectedLossReason === r ? '#fff' : '#374151' }}>
                      {r}
                    </button>
                  ))}
                </div>
                <textarea placeholder="Optional notes…" value={lossNotes} onChange={e => setLossNotes(e.target.value)} rows={2} style={{ ...w.inp, resize: 'none', marginBottom: 10 }} className="ld-inp" />
                <div style={{ display: 'flex', gap: 8 }}>
                  <button onClick={() => { setShowLossPanel(false); setPendingStage(null); setSelectedLossReason(''); }} style={{ flex: 1, padding: '8px', borderRadius: 10, background: '#f5f6f8', border: 'none', color: '#4b5563', fontWeight: 600, fontSize: 12, cursor: 'pointer' }}>Cancel</button>
                  <button onClick={confirmLoss} disabled={savingLoss || !selectedLossReason} style={{ flex: 1, padding: '8px', borderRadius: 6, background: '#dc2626', border: 'none', color: 'white', fontSize: 12, fontWeight: 600, cursor: 'pointer', opacity: !selectedLossReason ? 0.5 : 1 }}>
                    {savingLoss ? 'Saving…' : 'Confirm Loss'}
                  </button>
                </div>
              </div>
            )}

            <BrokerCreditPanel credit={initialLead?.broker_credit} />

            {lead.won_requested_at && lead.stage !== 'won' && lead.stage !== 'closed_won' && (
              <div className="pl-note" style={{ marginBottom: 12, padding: '12px 14px', borderRadius: 12 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#111827', marginBottom: 4 }}>The broker says this buyer bought the car</div>
                <div style={{ fontSize: 12, color: '#4b5563', lineHeight: 1.5, marginBottom: 10 }}>
                  Confirm and this lead is Won: the car is marked sold, the buyer goes to Customers and the broker's commission is owed. Nothing changes until you answer.
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="pl-btn-grey" disabled={brokerDeciding} onClick={() => decideBrokerWon(false)} style={{ flex: 1, padding: '9px', borderRadius: 10, border: 'none', fontSize: 12, fontWeight: 600, cursor: 'pointer', color: '#374151' }}>Not sold</button>
                  <button type="button" disabled={brokerDeciding} onClick={() => decideBrokerWon(true)} style={{ flex: 1, padding: '9px', borderRadius: 10, background: '#dc2626', border: 'none', color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>{brokerDeciding ? 'Saving...' : 'Confirm sale'}</button>
                </div>
              </div>
            )}
            {lead.via_broker_id && !lead.won_requested_at && (
              <div style={{ fontSize: 11, color: '#6b7280', marginBottom: 12 }}>This lead moves with the broker's stage. A Won from the broker waits for your confirmation.</div>
            )}

            {/* ── Info strip: Assign + Follow-up ── */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
              {teamMembers.length > 0 && (
                <div style={{ flex: '1 1 140px', minWidth: 0 }}>
                  <p style={w.label}>Assigned To</p>
                  <div style={{ position: 'relative' }}>
                    <User style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', width: 12, height: 12, color: '#9ca3af', pointerEvents: 'none' }} />
                    <Select value={assignedTo} onChange={e => handleAssign(e.target.value)} style={{ ...w.inp, paddingLeft: 30, appearance: 'none', cursor: 'pointer' }} className="ld-inp">
                      <option value="">— Unassigned —</option>
                      {teamMembers.map(m => <option key={m.id} value={m.id}>{m.full_name}</option>)}
                    </Select>
                  </div>
                </div>
              )}
              <div style={{ flex: '2 1 240px', minWidth: 0 }}>
                <p style={w.label}>Follow-up</p>
                <div style={{ display: 'flex', gap: 6 }}>
                  <DateField type="datetime-local" value={followUpDate ? followUpDate.slice(0, 16) : ''} onChange={e => setFollowUpDate(e.target.value)}
                    style={{ ...w.inp, flex: 1, minWidth: 0, colorScheme: 'light' }} className="ld-inp" />
                  <button onClick={() => saveFollowUp(followUpDate)} disabled={savingFollowUp}
                    style={{ padding: '9px 14px', borderRadius: 10, background: '#dc2626', color: 'white', border: 'none', fontSize: 12, fontWeight: 600, cursor: 'pointer', flexShrink: 0, opacity: savingFollowUp ? 0.6 : 1 }}>
                    {savingFollowUp ? '…' : 'Set'}
                  </button>
                  {followUpDate && <button onClick={() => saveFollowUp('')} style={{ fontSize: 11, color: '#9ca3af', background: 'none', border: 'none', cursor: 'pointer', padding: '0 2px' }}>✕</button>}
                </div>
                {fuOverdueDays > 0 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 5, padding: '5px 9px', borderRadius: 6, background: '#f5f6f8', border: 'none' }}>
                    <AlertTriangle style={{ width: 11, height: 11, color: '#dc2626' }} />
                    <span style={{ fontSize: 11, color: '#dc2626' }}>Overdue by {fuOverdueDays}d</span>
                  </div>
                )}
              </div>
            </div>

            {/* ── Car of Interest ── */}
            <div style={w.section}>
              <p style={w.label}>Car of Interest</p>
              {car?.status === 'sold' && isOpenLead(lead) && (
                <div style={{ background: '#f5f6f8', border: 'none', borderRadius: 8, padding: '10px 12px', marginBottom: 10 }}>
                  <p style={{ fontSize: 13, color: '#111827', margin: '0 0 8px', lineHeight: 1.45 }}>This car was sold by another seller. Offer them another car.</p>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button onClick={() => setShowCarSearch(true)} style={{ fontSize: 12, fontWeight: 600, color: '#fff', background: '#dc2626', border: 'none', borderRadius: 6, padding: '6px 12px', cursor: 'pointer' }}>Offer another car</button>
                    <button onClick={markCarSoldLost} style={{ fontSize: 12, fontWeight: 600, color: '#6b7280', background: 'transparent', border: 'none', padding: '6px 8px', cursor: 'pointer' }}>Mark lost</button>
                  </div>
                </div>
              )}
              {car && showCarSearch && carSearchBox}
              {car ? (
                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  {carThumb && <img src={carThumb} alt={carLabel} loading="lazy" style={{ width: 64, height: 48, objectFit: 'cover', borderRadius: 6, flexShrink: 0 }} />}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontSize: 14, fontWeight: 600, color: '#111827', margin: '0 0 2px' }}>{carLabel}</p>
                    {car.selling_price && <p style={{ fontSize: 13, fontWeight: 700, color: '#dc2626', margin: 0 }}>RM {Number(car.selling_price).toLocaleString()}</p>}
                    {instalment && <p style={{ fontSize: 11, color: '#9ca3af', margin: '2px 0 0' }}>Est. RM {instalment.toLocaleString()}/mo (est.)</p>}
                    {(lead.stage === 'deposit_taken') && (
                      <p style={{ display: 'inline-block', fontSize: 10, fontWeight: 700, color: '#047857', background: '#f5f6f8', border: 'none', borderRadius: 6, padding: '2px 7px', margin: '5px 0 0' }}>
                        Reserved{(lead.salesman_profile?.full_name || lead.assigned_profile?.full_name) ? ` by ${(lead.salesman_profile?.full_name || lead.assigned_profile?.full_name).split(' ')[0]}` : ''}
                      </p>
                    )}
                  </div>
                  {car.slug && <a href={`/cars/${car.slug}`} target="_blank" rel="noopener noreferrer" style={{ color: '#9ca3af', flexShrink: 0 }}><ExternalLink style={{ width: 14, height: 14 }} /></a>}
                </div>
              ) : (
                <>
                  {!showCarSearch ? (
                    <button onClick={() => setShowCarSearch(true)} style={{ fontSize: 12, color: '#dc2626', background: '#f5f6f8', border: 'none', borderRadius: 6, padding: '7px 14px', cursor: 'pointer' }}>
                      + Link a car
                    </button>
                  ) : (
                    carSearchBox
                  )}
                </>
              )}
            </div>

            {/* ── Notes ── */}
            <div style={w.section}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <p style={{ ...w.label, margin: 0 }}>Notes</p>
                {notesSaved && <span style={{ fontSize: 10, color: '#047857', display: 'flex', alignItems: 'center', gap: 3 }}><Check style={{ width: 10, height: 10 }} />Saved</span>}
              </div>
              <textarea value={notes} onChange={e => handleNotesChange(e.target.value)} placeholder="Add notes about this lead…" rows={3}
                style={{ ...w.inp, resize: 'vertical', minHeight: 72 }} className="ld-inp" />
            </div>

            {/* ── Appointments ── */}
            <div style={w.section}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <p style={{ ...w.label, margin: 0 }}>Appointments</p>
                <button onClick={() => setShowAddAppt(s => !s)}
                  style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 600, color: '#dc2626', background: '#f5f6f8', border: 'none', borderRadius: 6, padding: '4px 10px', cursor: 'pointer' }}>
                  <Plus style={{ width: 11, height: 11 }} />{showAddAppt ? 'Cancel' : 'Schedule'}
                </button>
              </div>

              {showAddAppt && (
                <div style={{ background: '#fff', border: 'none', borderRadius: 14, padding: 14, marginBottom: 12, boxShadow: '0 1px 2px rgba(17,24,39,0.06), 0 4px 14px rgba(17,24,39,0.08)' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
                    <div>
                      <p style={w.label}>Date & Time</p>
                      <DateField type="datetime-local" value={apptForm.appointment_date}
                        onChange={e => setApptForm(p => ({ ...p, appointment_date: e.target.value }))}
                        style={{ ...w.inp, colorScheme: 'light' }} className="ld-inp" />
                    </div>
                    <div>
                      <p style={w.label}>Type</p>
                      <Select value={apptForm.booking_type} onChange={e => setApptForm(p => ({ ...p, booking_type: e.target.value }))}
                        style={{ ...w.inp, appearance: 'none' }} className="ld-inp">
                        <option value="viewing">Viewing</option>
                        <option value="test_drive">Test Drive</option>
                        <option value="handover">Handover</option>
                        <option value="other">Other</option>
                      </Select>
                    </div>
                  </div>
                  <input value={apptForm.notes} onChange={e => setApptForm(p => ({ ...p, notes: e.target.value }))}
                    placeholder="Notes (optional)" style={{ ...w.inp, marginBottom: 8 }} className="ld-inp" />
                  <button onClick={handleAddAppt} disabled={apptSaving || !apptForm.appointment_date}
                    style={{ fontSize: 12, fontWeight: 600, color: 'white', background: '#111827', border: 'none', borderRadius: 6, padding: '7px 16px', cursor: 'pointer', opacity: (!apptForm.appointment_date || apptSaving) ? 0.5 : 1 }}>
                    {apptSaving ? 'Saving…' : 'Confirm Appointment'}
                  </button>
                </div>
              )}

              {apptLoading ? (
                <p style={{ fontSize: 12, color: '#9ca3af' }}>Loading…</p>
              ) : apptRows.length === 0 ? (
                <p style={{ fontSize: 12, color: '#9ca3af' }}>No appointments scheduled.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {apptRows.map(a => {
                    const dt = new Date(a.appointment_date);
                    const isPast = dt < new Date();
                    const isCancelled = a.status === 'cancelled';
                    const typeLabel = { viewing: 'Viewing', test_drive: 'Test Drive', handover: 'Handover', other: 'Other' }[a.booking_type] || a.booking_type;
                    return (
                      <div key={a.id} style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, padding: '8px 10px', background: isCancelled ? '#fafafa' : isPast ? '#f9fafb' : 'rgba(17,24,39,0.06)', border: `1px solid ${isCancelled ? '#f3f4f6' : isPast ? '#e5e7eb' : 'rgba(17,24,39,0.06)'}`, borderRadius: 7, opacity: isCancelled ? 0.5 : 1 }}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <span style={{ fontSize: 12, fontWeight: 600, color: '#111827' }}>
                              {dt.toLocaleDateString('en-MY', { day: '2-digit', month: 'short', year: 'numeric' })}{' '}
                              <span style={{ color: '#6b7280' }}>{dt.toLocaleTimeString('en-MY', { hour: '2-digit', minute: '2-digit' })}</span>
                            </span>
                            <span style={{ fontSize: 10, fontWeight: 600, color: '#dc2626', background: '#f5f6f8', border: 'none', borderRadius: 4, padding: '1px 6px' }}>{typeLabel}</span>
                            {isCancelled && <span style={{ fontSize: 10, color: '#9ca3af' }}>Cancelled</span>}
                          </div>
                          {a.notes && <p style={{ fontSize: 11, color: '#6b7280', margin: '4px 0 0' }}>{a.notes}</p>}
                        </div>
                        {!isCancelled && (
                          <button onClick={() => handleCancelAppt(a.id)} style={{ fontSize: 10, color: '#9ca3af', background: 'none', border: 'none', cursor: 'pointer', padding: '2px 4px', flexShrink: 0 }}>✕</button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div style={w.divider} />

            {/* ── Trade-In ── */}
            <div style={w.section}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: tradeIn ? 10 : 0 }}>
                <p style={{ ...w.label, margin: 0 }}>Trade-In Vehicle</p>
                <button onClick={() => setTradeInOpen(o => !o)} style={{ fontSize: 11, color: '#6b7280', background: 'none', border: 'none', borderRadius: 6, padding: '3px 10px', cursor: 'pointer' }}>
                  {tradeInOpen ? 'Collapse' : tradeIn ? 'Edit' : '+ Add'}
                </button>
              </div>
              {tradeIn && !tradeInOpen && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: '#111827' }}>{[tradeIn.year, tradeIn.brand, tradeIn.model].filter(Boolean).join(' ') || 'Vehicle'}</span>
                  {tradeIn.plate_number && <span style={{ fontSize: 11, fontWeight: 700, color: '#374151', background: '#f5f6f8', border: 'none', borderRadius: 4, padding: '1px 6px' }}>{tradeIn.plate_number.toUpperCase()}</span>}
                  {tradeIn.agreed_price && <span style={{ fontSize: 12, fontWeight: 700, color: '#dc2626' }}>RM {Number(tradeIn.agreed_price).toLocaleString()} agreed</span>}
                </div>
              )}
              {tradeInOpen && (
                <div style={{ marginTop: 10 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <input value={tiForm.plate_number} onChange={e => setTiForm(f => ({ ...f, plate_number: e.target.value }))} placeholder="Plate no." style={w.inp} className="ld-inp" />
                    <Select value={tiForm.condition} onChange={e => setTiForm(f => ({ ...f, condition: e.target.value }))} style={{ ...w.inp, appearance: 'none' }} className="ld-inp">
                      <option value="excellent">Excellent</option>
                      <option value="good">Good</option>
                      <option value="fair">Fair</option>
                      <option value="poor">Poor</option>
                    </Select>
                    <input value={tiForm.brand} onChange={e => setTiForm(f => ({ ...f, brand: e.target.value }))} placeholder="Brand" style={w.inp} className="ld-inp" />
                    <input value={tiForm.model} onChange={e => setTiForm(f => ({ ...f, model: e.target.value }))} placeholder="Model" style={w.inp} className="ld-inp" />
                    <input type="number" value={tiForm.year} onChange={e => setTiForm(f => ({ ...f, year: e.target.value }))} placeholder="Year" style={w.inp} className="ld-inp" />
                    <input type="number" value={tiForm.mileage} onChange={e => setTiForm(f => ({ ...f, mileage: e.target.value }))} placeholder="Mileage (km)" style={w.inp} className="ld-inp" />
                    <input type="number" value={tiForm.valuation} onChange={e => setTiForm(f => ({ ...f, valuation: e.target.value }))} placeholder="Valuation (RM)" style={w.inp} className="ld-inp" />
                    <input type="number" value={tiForm.agreed_price} onChange={e => setTiForm(f => ({ ...f, agreed_price: e.target.value }))} placeholder="Agreed price (RM)" style={w.inp} className="ld-inp" />
                  </div>
                  <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                    <button onClick={() => setTradeInOpen(false)} style={{ flex: 1, padding: '8px', borderRadius: 10, background: '#f5f6f8', border: 'none', color: '#4b5563', fontWeight: 600, fontSize: 12, cursor: 'pointer' }}>Cancel</button>
                    <button onClick={saveTradeIn} disabled={tiSaving} style={{ flex: 1, padding: '8px', borderRadius: 6, background: '#dc2626', border: 'none', color: 'white', fontSize: 12, fontWeight: 600, cursor: 'pointer', opacity: tiSaving ? 0.6 : 1 }}>
                      {tiSaving ? 'Saving…' : 'Save Trade-In'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* ── Add-ons & Deal Sheet ── */}
            <div style={w.section}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <p style={{ ...w.label, margin: 0 }}>Add-ons & Deal</p>
                {!addonsLoading && dealAddons.length > 0 && (
                  <span style={{ fontSize: 12, fontWeight: 700, color: '#dc2626' }}>RM {dealAddons.reduce((s, a) => s + Number(a.sold_price), 0).toLocaleString()}</span>
                )}
              </div>
              {addonsLoading ? <p style={{ fontSize: 12, color: '#9ca3af' }}>Loading…</p> : (
                <>
                  {dealAddons.map(a => (
                    <div key={a.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '8px 10px', marginBottom: 4, background: '#fff', border: 'none', borderRadius: 7 }}>
                      <span style={{ fontSize: 13, color: '#374151', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.dealer_products?.name || '—'}</span>
                      <span style={{ fontSize: 12, fontWeight: 600, color: '#dc2626', flexShrink: 0 }}>RM {Number(a.sold_price).toLocaleString()}</span>
                      <button onClick={() => handleRemoveAddon(a.id)} style={{ color: '#d1d5db', background: 'none', border: 'none', cursor: 'pointer', padding: 2, flexShrink: 0, display: 'flex' }}>
                        <X style={{ width: 13, height: 13 }} />
                      </button>
                    </div>
                  ))}
                  {!showAttach ? (
                    <button onClick={() => { setShowAttach(true); setAddonForm({ product_id: '', sold_price: '', notes: '' }); }}
                      style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, color: '#dc2626', background: '#f5f6f8', border: 'none', borderRadius: 7, padding: '7px 12px', cursor: 'pointer', width: '100%', justifyContent: 'center', fontWeight: 600, marginBottom: car ? 8 : 0 }}>
                      <Plus style={{ width: 12, height: 12 }} />Add Add-on
                    </button>
                  ) : (
                    <div style={{ background: '#f5f6f8', border: 'none', borderRadius: 12, padding: 12, marginBottom: car ? 8 : 0 }}>
                      {catalogueProducts.length === 0 ? (
                        <p style={{ fontSize: 12, color: '#9ca3af', marginBottom: 8 }}>No active products configured. Add them in Services & Add-ons.</p>
                      ) : (
                        <>
                          <Select value={addonForm.product_id} onChange={e => { const sel = catalogueProducts.find(p => p.id === e.target.value); setAddonForm(f => ({ ...f, product_id: e.target.value, sold_price: sel ? String(sel.selling_price) : f.sold_price })); }}
                            style={{ ...w.inp, marginBottom: 6, appearance: 'none' }} className="ld-inp">
                            <option value="">— Select product —</option>
                            {catalogueProducts.map(p => <option key={p.id} value={p.id}>{p.name} — RM {Number(p.selling_price).toLocaleString()}</option>)}
                          </Select>
                          <input type="number" value={addonForm.sold_price} onChange={e => setAddonForm(f => ({ ...f, sold_price: e.target.value }))}
                            placeholder="Sold price (RM)" style={{ ...w.inp, marginBottom: 6 }} className="ld-inp" min="0" />
                        </>
                      )}
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button onClick={() => setShowAttach(false)} style={{ flex: 1, padding: '7px', borderRadius: 10, background: '#f5f6f8', border: 'none', color: '#4b5563', fontWeight: 600, fontSize: 12, cursor: 'pointer' }}>Cancel</button>
                        {catalogueProducts.length > 0 && (
                          <button onClick={handleAttachAddon} disabled={attachSaving || !addonForm.product_id || !addonForm.sold_price}
                            style={{ flex: 1, padding: '7px', borderRadius: 7, background: '#dc2626', border: 'none', color: 'white', fontSize: 12, fontWeight: 600, cursor: 'pointer', opacity: (!addonForm.product_id || !addonForm.sold_price || attachSaving) ? 0.5 : 1 }}>
                            {attachSaving ? 'Adding…' : 'Add'}
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                  {/* ── Inline deal calculator ── */}
                  {car && carPriceNum > 0 && (
                    <div style={{ margin: '8px 0', padding: '14px', background: '#f5f6f8', border: 'none', borderRadius: 12 }}>
                      <p style={{ fontSize: 10, fontWeight: 700, color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 10 }}>Financing & On-Road Calculator</p>

                      {/* Car price read-only */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 10px', background: '#f5f6f8', borderRadius: 7, border: 'none', marginBottom: 10 }}>
                        <span style={{ fontSize: 12, color: '#6b7280' }}>Car Price</span>
                        <span style={{ fontSize: 13, fontWeight: 700, color: '#111827' }}>RM {carPriceNum.toLocaleString()}</span>
                      </div>

                      {/* HP inputs */}
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
                        <div>
                          <p style={{ fontSize: 10, color: '#9ca3af', marginBottom: 3 }}>Down Payment %</p>
                          <input type="number" value={calcState.dpPct} min="0" max="50"
                            onChange={e => setCalcState(s => ({ ...s, dpPct: Number(e.target.value) }))}
                            style={{ ...w.inp, padding: '7px 10px', fontSize: 12 }} className="ld-inp" />
                        </div>
                        <div>
                          <p style={{ fontSize: 10, color: '#9ca3af', marginBottom: 3 }}>Tenure (years)</p>
                          <Select value={calcState.loanTerm} onChange={e => setCalcState(s => ({ ...s, loanTerm: Number(e.target.value) }))}
                            style={{ ...w.inp, padding: '7px 10px', fontSize: 12, appearance: 'none' }} className="ld-inp">
                            {[3, 5, 7, 9].map(y => <option key={y} value={y}>{y} years</option>)}
                          </Select>
                        </div>
                        <div>
                          <p style={{ fontSize: 10, color: '#9ca3af', marginBottom: 3 }}>Interest % EIR</p>
                          <input type="number" step="0.1" value={calcState.intRate}
                            onChange={e => setCalcState(s => ({ ...s, intRate: Number(e.target.value) }))}
                            style={{ ...w.inp, padding: '7px 10px', fontSize: 12 }} className="ld-inp" />
                        </div>
                        <div>
                          <p style={{ fontSize: 10, color: '#9ca3af', marginBottom: 3 }}>Engine CC</p>
                          <input type="number" placeholder="e.g. 1500" value={calcState.engineCc}
                            onChange={e => setCalcState(s => ({ ...s, engineCc: e.target.value }))}
                            style={{ ...w.inp, padding: '7px 10px', fontSize: 12 }} className="ld-inp" />
                        </div>
                      </div>

                      {/* NCD (insurance estimate, motorInsurance.js) */}
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 12 }}>
                        <span style={{ fontSize: 10, color: '#9ca3af', alignSelf: 'center', marginRight: 2 }}>NCD</span>
                        {NCD_TIERS.map(n => (
                          <button key={n} onClick={() => setCalcState(s => ({ ...s, insNcd: n }))}
                            style={{ padding: '3px 8px', borderRadius: 5, fontSize: 10, fontWeight: 600, cursor: 'pointer', border: 'none', background: calcState.insNcd === n ? '#111827' : '#f5f6f8', color: calcState.insNcd === n ? '#fff' : '#6b7280' }}>
                            {n === 38.33 ? '38%' : `${n}%`}
                          </button>
                        ))}
                      </div>

                      {/* Results */}
                      <div style={{ background: '#f5f6f8', border: 'none', borderRadius: 8, padding: '10px 12px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, paddingBottom: 8, borderBottom: '1px solid rgba(17,24,39,0.06)' }}>
                          <span style={{ fontSize: 12, color: '#6b7280' }}>Monthly Instalment (est., EIR)</span>
                          <span style={{ fontSize: 15, fontWeight: 800, color: '#4b5563' }}>RM {Math.round(dealMonthly).toLocaleString()}/mo</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                          <span style={{ fontSize: 11, color: '#9ca3af' }}>Loan Amount ({calcState.dpPct}% down)</span>
                          <span style={{ fontSize: 11, color: '#374151', fontWeight: 600 }}>RM {Math.round(dealLoanAmt).toLocaleString()}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                          <span style={{ fontSize: 11, color: '#9ca3af' }}>Road Tax (annual)</span>
                          <span style={{ fontSize: 11, color: '#374151', fontWeight: 600 }}>{dealRoadTax ? `RM ${dealRoadTax.toLocaleString()}` : <span style={{ color: '#d1d5db' }}>Enter CC</span>}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                          <span style={{ fontSize: 11, color: '#9ca3af' }}>Insurance est. (NCD {calcState.insNcd}%)</span>
                          <span style={{ fontSize: 11, color: '#374151', fontWeight: 600 }}>{dealInsCalc ? `RM ${dealInsCalc.total.toLocaleString()}` : <span style={{ color: '#d1d5db' }}>Enter CC</span>}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                          <span style={{ fontSize: 11, color: '#9ca3af' }}>Puspakom</span>
                          <span style={{ fontSize: 11, color: '#374151', fontWeight: 600 }}>RM 150</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 8, borderTop: '1px solid rgba(17,24,39,0.06)' }}>
                          <span style={{ fontSize: 12, fontWeight: 700, color: '#111827' }}>On-Road Total</span>
                          <span style={{ fontSize: 13, fontWeight: 800, color: '#dc2626' }}>RM {dealOnRoad.toLocaleString()}</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {car && (
                    !dealLink ? (
                      <button onClick={handleGenerateDealLink} disabled={generatingLink}
                        style={{ display: 'flex', alignItems: 'center', gap: 7, width: '100%', padding: '9px 14px', borderRadius: 8, background: '#f5f6f8', border: 'none', color: '#111827', fontSize: 12, fontWeight: 600, cursor: 'pointer', justifyContent: 'center', opacity: generatingLink ? 0.6 : 1 }}>
                        <Presentation style={{ width: 13, height: 13 }} />{generatingLink ? 'Generating…' : 'Generate Deal Sheet'}
                      </button>
                    ) : (
                      <div style={{ background: '#f5f6f8', border: 'none', borderRadius: 12, padding: 12 }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <Presentation style={{ width: 12, height: 12, color: '#4338ca' }} />
                            <span style={{ fontSize: 12, fontWeight: 600, color: '#374151' }}>Deal Sheet ready</span>
                          </div>
                          {minsLeft !== null && <span style={{ fontSize: 10, color: '#9ca3af' }}>Valid 7 days</span>}
                        </div>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button onClick={() => { navigator.clipboard.writeText(dealLink); setDealLinkCopied(true); setTimeout(() => setDealLinkCopied(false), 2000); }}
                            style={{ flex: 1, padding: '7px', borderRadius: 6, background: '#f5f6f8', border: 'none', color: dealLinkCopied ? '#047857' : '#6b7280', fontSize: 11, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}>
                            <Copy style={{ width: 11, height: 11 }} />{dealLinkCopied ? 'Copied!' : 'Copy Link'}
                          </button>
                          <button onClick={() => window.open(dealLink, '_blank')}
                            style={{ flex: 1, padding: '7px', borderRadius: 6, background: '#f5f6f8', border: 'none', color: '#111827', fontSize: 11, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}>
                            <ExternalLink style={{ width: 11, height: 11 }} />Open
                          </button>
                          <button onClick={handleGenerateDealLink} disabled={generatingLink}
                            style={{ padding: '7px 10px', borderRadius: 6, background: '#f5f6f8', border: 'none', color: '#9ca3af', fontSize: 11, cursor: 'pointer', opacity: generatingLink ? 0.5 : 1 }}>
                            Regenerate
                          </button>
                        </div>
                      </div>
                    )
                  )}
                </>
              )}
            </div>

            {/* ── Deposit / Booking Fee ── */}
            {(['deposit_taken','won','closed_won'].includes(lead.stage) || depositAmount !== '') && (
              <div style={{ ...w.section }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                  <p style={{ ...w.label, margin: 0 }}>Deposit / Booking Fee</p>
                  <button onClick={saveDeposit} disabled={depositSaving}
                    style={{ fontSize: 11, fontWeight: 600, color: '#047857', background: '#f5f6f8', border: 'none', borderRadius: 6, padding: '3px 12px', cursor: 'pointer', opacity: depositSaving ? 0.6 : 1 }}>
                    {depositSaving ? 'Saving…' : 'Save'}
                  </button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <p style={w.label}>Amount (RM)</p>
                    <input type="number" value={depositAmount} onChange={e => setDepositAmount(e.target.value)} placeholder="e.g. 2000"
                      style={{ ...w.inp }} className="ld-inp" />
                  </div>
                  <div>
                    <p style={w.label}>Date</p>
                    <DateField type="date" value={depositDate} onChange={e => setDepositDate(e.target.value)}
                      style={{ ...w.inp, colorScheme: 'light' }} className="ld-inp" />
                  </div>
                  <div>
                    <p style={w.label}>Method</p>
                    <Select value={depositMethod} onChange={e => setDepositMethod(e.target.value)}
                      style={{ ...w.inp, appearance: 'none', cursor: 'pointer' }} className="ld-inp">
                      <option value="">— Select —</option>
                      <option value="cash">Cash</option>
                      <option value="transfer">Bank Transfer</option>
                      <option value="online">Online Payment</option>
                      <option value="cheque">Cheque</option>
                    </Select>
                  </div>
                  <div>
                    <p style={w.label}>Receipt No.</p>
                    <input value={depositReceiptNo} onChange={e => setDepositReceiptNo(e.target.value)} placeholder="e.g. REC-0042"
                      style={{ ...w.inp }} className="ld-inp" />
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <p style={w.label}>Balance Due (RM)</p>
                    <input type="number" value={depositBalanceDue} onChange={e => setDepositBalanceDue(e.target.value)}
                      placeholder="Remaining amount after deposit"
                      style={{ ...w.inp }} className="ld-inp" />
                  </div>
                </div>
                {/* Opens Documents with this buyer + car filled in. Closes the
                    drawer first (overlay rule 3). */}
                {onOpenDoc && (
                  <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                    {['Deposit Receipt', 'Sales Agreement'].map(docType => (
                      <button key={docType}
                        onClick={() => {
                          const data = { doc_type: docType, buyer_name: lead.buyer_name || '', buyer_phone: lead.phone || '', listing_id: lead.car_listing_id || '' };
                          onClose();
                          onOpenDoc(data);
                        }}
                        style={{ fontSize: 12, fontWeight: 600, color: '#111827', background: '#fff', border: 'none', borderRadius: 6, padding: '6px 12px', cursor: 'pointer' }}>
                        Make {docType.toLowerCase()}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ── HP / Financing ── */}
            <div style={w.section}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <p style={{ ...w.label, margin: 0 }}>HP / Financing</p>
                {hpRows.some(r => r.status === 'pending') && (
                  <span style={{ fontSize: 10, fontWeight: 600, color: '#b91c1c', background: '#f5f6f8', border: 'none', borderRadius: 4, padding: '1px 7px' }}>
                    {hpRows.filter(r => r.status === 'pending').length} pending
                  </span>
                )}
              </div>
              {/* HP-2: submission count + CCRIS warnings */}
              {hpRows.length >= 3 && (
                <div style={{ background: '#f5f6f8', border: 'none', borderRadius: 8, padding: '8px 12px', marginBottom: 8, display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                  <AlertTriangle style={{ width: 13, height: 13, color: '#b91c1c', flexShrink: 0, marginTop: 1 }} />
                  <p style={{ fontSize: 11, color: '#b91c1c', lineHeight: 1.5, margin: 0 }}>
                    <strong>{hpRows.length} bank attempts</strong> — further applications may affect the buyer's CCRIS score.
                  </p>
                </div>
              )}
              {hpRows.some(r => r.rejection_reason_category === 'ccris_issue') && (
                <div style={{ background: '#f5f6f8', border: 'none', borderRadius: 8, padding: '10px 12px', marginBottom: 10 }}>
                  <p style={{ fontSize: 12, fontWeight: 700, color: '#dc2626', marginBottom: 2 }}>CCRIS Issue Detected</p>
                  <p style={{ fontSize: 11, color: '#b91c1c', lineHeight: 1.5 }}>
                    This buyer has a CCRIS rejection. Other banks are likely to reject too. Advise the customer to check their CCRIS report before submitting further applications.
                  </p>
                </div>
              )}
              {addonsLoading ? <p style={{ fontSize: 12, color: '#9ca3af' }}>Loading…</p> : (
                <>
                  {hpRows.map((row, idx) => {
                    const cfg = HP_STATUS_CFG[row.status] || HP_STATUS_CFG.pending;
                    const docs = row.hp_docs || {};
                    const HP_DOCS = [
                      { key: 'ic', label: 'IC (Buyer)' },
                      { key: 'payslip', label: 'Payslip (3mo)' },
                      { key: 'bank_stmt', label: 'Bank Statement (3mo)' },
                      { key: 'epf', label: 'EPF Statement' },
                      { key: 'driving_license', label: 'Driving License' },
                      { key: 'grant', label: 'Vehicle Grant' },
                      { key: 'insurance', label: 'Insurance' },
                      { key: 'roadtax', label: 'Road Tax' },
                    ];
                    const docsCollected = HP_DOCS.filter(d => docs[d.key]).length;
                    return (
                      <div key={row.id} style={{ marginBottom: 8, padding: '10px 12px', background: '#f5f6f8', border: 'none', borderRadius: 12 }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                          <span style={{ fontSize: 12, color: '#9ca3af', marginRight: 6 }}>#{idx + 1}</span>
                          <span style={{ fontSize: 13, fontWeight: 600, color: '#111827', flex: 1 }}>{row.bank_name}</span>
                          <span style={{ fontSize: 10, fontWeight: 600, color: cfg.color, background: '#eceef1', border: 'none', borderRadius: 4, padding: '2px 8px' }}>{cfg.label}</span>
                        </div>
                        <div style={{ display: 'flex', gap: 14, fontSize: 12, color: '#6b7280', marginBottom: 8 }}>
                          <span>RM {Number(row.loan_amount).toLocaleString()}</span>
                          <span>{row.tenure_months}mo</span>
                          <span>{row.annual_rate_pct}% p.a.</span>
                          {row.monthly_install && <span style={{ color: '#4b5563', fontWeight: 600 }}>RM {Number(row.monthly_install).toLocaleString()}/mo</span>}
                        </div>
                        {/* HP-6: Document checklist */}
                        <details style={{ marginBottom: 8 }}>
                          <summary style={{ fontSize: 11, color: '#6b7280', cursor: 'pointer', userSelect: 'none', marginBottom: 6 }}>
                            Docs {docsCollected}/{HP_DOCS.length}
                            <span style={{ marginLeft: 6, color: docsCollected === HP_DOCS.length ? '#047857' : '#b91c1c' }}>
                              {docsCollected === HP_DOCS.length ? '✓ Complete' : `${HP_DOCS.length - docsCollected} missing`}
                            </span>
                          </summary>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, marginTop: 6 }}>
                            {HP_DOCS.map(d => (
                              <label key={d.key} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: docs[d.key] ? '#047857' : '#6b7280', cursor: 'pointer' }}>
                                <input type="checkbox" checked={!!docs[d.key]} onChange={() => handleToggleDoc(row.id, d.key, docs[d.key])} style={{ accentColor: '#dc2626' }} />
                                {d.label}
                              </label>
                            ))}
                          </div>
                        </details>
                        {row.status === 'pending' && rejectingRowId !== row.id && (
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button onClick={() => handleUpdateHPStatus(row.id, 'approved')} style={{ flex: 1, fontSize: 11, padding: '5px', borderRadius: 6, cursor: 'pointer', background: '#f5f6f8', border: 'none', color: '#047857', fontWeight: 600 }}>
                              Approve
                            </button>
                            <button onClick={() => { setRejectingRowId(row.id); setRejectCategory(''); }} style={{ flex: 1, fontSize: 11, padding: '5px', borderRadius: 6, cursor: 'pointer', background: '#f5f6f8', border: 'none', color: '#dc2626', fontWeight: 600 }}>
                              Reject
                            </button>
                          </div>
                        )}
                        {rejectingRowId === row.id && (
                          <div style={{ marginTop: 6, background: '#f5f6f8', border: 'none', borderRadius: 8, padding: '10px 12px' }}>
                            <p style={{ fontSize: 11, fontWeight: 600, color: '#dc2626', marginBottom: 8 }}>Rejection reason</p>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, marginBottom: 8 }}>
                              {REJECTION_CATEGORIES.map(c => (
                                <button key={c.value} onClick={() => setRejectCategory(c.value)} style={{ padding: '5px 8px', borderRadius: 5, fontSize: 10, fontWeight: 600, cursor: 'pointer', textAlign: 'left', background: rejectCategory === c.value ? '#f5f6f8' : '#fff', border: `1px solid ${rejectCategory === c.value ? 'transparent' : '#e5e7eb'}`, color: rejectCategory === c.value ? '#dc2626' : '#6b7280' }}>
                                  {c.label}
                                </button>
                              ))}
                            </div>
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button onClick={() => setRejectingRowId(null)} style={{ flex: 1, padding: '6px', borderRadius: 10, background: '#f5f6f8', border: 'none', color: '#4b5563', fontWeight: 600, fontSize: 11, cursor: 'pointer' }}>Cancel</button>
                              <button onClick={() => handleUpdateHPStatus(row.id, 'rejected', rejectCategory)} disabled={!rejectCategory} style={{ flex: 1, padding: '6px', borderRadius: 6, background: '#dc2626', border: 'none', color: 'white', fontSize: 11, fontWeight: 600, cursor: 'pointer', opacity: !rejectCategory ? 0.5 : 1 }}>
                                Confirm Rejection
                              </button>
                            </div>
                          </div>
                        )}
                        {row.status === 'approved' && (() => {
                          const louDaysLeft = row.lou_expires_at
                            ? Math.floor((new Date(row.lou_expires_at) - Date.now()) / 86400000)
                            : null;
                          const louExpired = louDaysLeft !== null && louDaysLeft < 0;
                          const louUrgent = louDaysLeft !== null && louDaysLeft <= 3;
                          return (
                            <>
                              {/* HP-4: LOU tracking */}
                              {!row.lou_received_at ? (
                                <button onClick={() => handleSetLOU(row.id)} style={{ width: '100%', fontSize: 11, padding: '5px', borderRadius: 6, cursor: 'pointer', background: '#f5f6f8', border: 'none', color: '#b91c1c', fontWeight: 600, marginBottom: 6 }}>
                                  Log LOU Received
                                </button>
                              ) : (
                                <div style={{ fontSize: 10, color: louExpired ? '#dc2626' : louUrgent ? '#b91c1c' : '#047857', background: louExpired ? '#f5f6f8' : louUrgent ? '#f5f6f8' : '#f5f6f8', border: `1px solid ${louExpired ? 'transparent' : louUrgent ? 'transparent' : 'transparent'}`, borderRadius: 4, padding: '4px 8px', marginBottom: 6, fontWeight: 600 }}>
                                  LOU {louExpired ? `expired ${-louDaysLeft}d ago` : `expires in ${louDaysLeft}d`} ({new Date(row.lou_expires_at).toLocaleDateString('en-MY')})
                                </div>
                              )}
                              <button onClick={() => handleUpdateHPStatus(row.id, 'disbursed')} style={{ width: '100%', fontSize: 11, padding: '5px', borderRadius: 6, cursor: 'pointer', background: '#f5f6f8', border: 'none', color: '#4b5563', fontWeight: 600 }}>
                                Mark Disbursed
                              </button>
                            </>
                          );
                        })()}
                      </div>
                    );
                  })}
                  {/* Parallel bank submission — available whenever submissions exist */}
                  {hpRows.length > 0 && !nextBankPrompt && !showAddHP && (
                    <button onClick={() => setNextBankPrompt(true)}
                      style={{ display: 'flex', alignItems: 'center', gap: 5, width: '100%', justifyContent: 'center', fontSize: 11, fontWeight: 600, color: '#4b5563', background: '#f5f6f8', border: 'none', borderRadius: 7, padding: '7px 12px', cursor: 'pointer', marginBottom: 6 }}>
                      <Plus style={{ width: 11, height: 11 }} />Submit to another bank
                    </button>
                  )}

                  {/* HP-2: Try next bank prompt */}
                  {nextBankPrompt && !showAddHP && (() => {
                    const triedBanks = new Set(hpRows.map(r => r.bank_name));
                    const remainingBanks = MY_BANKS.filter(b => !triedBanks.has(b));
                    return (
                      <div style={{ background: '#f5f6f8', border: 'none', borderRadius: 8, padding: '12px', marginBottom: 8 }}>
                        <p style={{ fontSize: 12, fontWeight: 600, color: '#b91c1c', marginBottom: 8 }}>Try next bank?</p>
                        {remainingBanks.length === 0 ? (
                          <p style={{ fontSize: 11, color: '#b91c1c' }}>All banks have been attempted.</p>
                        ) : (
                          <>
                            <Select value={nextBank} onChange={e => setNextBank(e.target.value)} style={{ ...w.inp, marginBottom: 8, appearance: 'none' }} className="ld-inp">
                              <option value="">— Select bank —</option>
                              {remainingBanks.map(b => <option key={b} value={b}>{b}</option>)}
                            </Select>
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button onClick={() => setNextBankPrompt(false)} style={{ flex: 1, padding: '7px', borderRadius: 10, background: '#f5f6f8', border: 'none', color: '#4b5563', fontWeight: 600, fontSize: 11, cursor: 'pointer' }}>Dismiss</button>
                              <button onClick={handleSubmitNextBank} disabled={nextBankSaving || !nextBank} style={{ flex: 1, padding: '7px', borderRadius: 6, background: '#111827', border: 'none', color: 'white', fontSize: 11, fontWeight: 600, cursor: 'pointer', opacity: (!nextBank || nextBankSaving) ? 0.5 : 1 }}>
                                {nextBankSaving ? 'Submitting…' : `Submit to ${nextBank || 'bank'}`}
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })()}
                  {!showAddHP ? (
                    <button onClick={() => setShowAddHP(true)} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, color: '#4b5563', background: '#f5f6f8', border: 'none', borderRadius: 7, padding: '7px 12px', cursor: 'pointer', width: '100%', justifyContent: 'center', fontWeight: 600 }}>
                      <Plus style={{ width: 12, height: 12 }} />Add HP Submission
                    </button>
                  ) : (
                    <div style={{ background: '#f5f6f8', border: 'none', borderRadius: 12, padding: 12 }}>
                      <p style={{ fontSize: 10, fontWeight: 700, color: '#4b5563', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 10 }}>New HP Submission</p>
                      {/* HP-6: employment type */}
                      <div style={{ display: 'flex', gap: 4, marginBottom: 8 }}>
                        {[['employed','Employed'],['self_employed','Self-Employed'],['commission_based','Commission']].map(([val, label]) => (
                          <button key={val} onClick={() => { setHpEmpType(val); setHpDocCheck({}); }} style={{ flex: 1, padding: '5px 4px', borderRadius: 6, fontSize: 10, fontWeight: 600, cursor: 'pointer', background: hpEmpType === val ? '#111827' : '#f5f6f8', border: 'none', color: hpEmpType === val ? '#fff' : '#6b7280' }}>
                            {label}
                          </button>
                        ))}
                      </div>
                      {/* HP-6: doc checklist */}
                      {(() => {
                        const required = EMP_TEMPLATES[hpEmpType] || EMP_TEMPLATES.employed;
                        const collected = required.filter(k => hpDocCheck[k]).length;
                        return (
                          <div style={{ background: '#f5f6f8', border: 'none', borderRadius: 7, padding: '10px 12px', marginBottom: 8 }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                              <span style={{ fontSize: 10, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Required Docs</span>
                              <span style={{ fontSize: 10, fontWeight: 600, color: collected === required.length ? '#047857' : '#b91c1c' }}>{collected}/{required.length}</span>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
                              {required.map(k => (
                                <label key={k} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: hpDocCheck[k] ? '#047857' : '#6b7280', cursor: 'pointer' }}>
                                  <input type="checkbox" checked={!!hpDocCheck[k]} onChange={() => setHpDocCheck(d => ({ ...d, [k]: !d[k] }))} style={{ accentColor: '#4b5563' }} />
                                  {HP_DOCS_MAP[k]}
                                </label>
                              ))}
                            </div>
                          </div>
                        );
                      })()}
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 6 }}>
                        <Select value={hpForm.bank} onChange={e => setHpForm(f => ({ ...f, bank: e.target.value }))} style={{ ...w.inp, gridColumn: '1/-1', appearance: 'none' }} className="ld-inp">
                          <option value="">— Select bank —</option>
                          {MY_BANKS.map(b => <option key={b} value={b}>{b}</option>)}
                        </Select>
                        <input value={hpForm.amount} onChange={e => setHpForm(f => ({ ...f, amount: e.target.value }))} placeholder="Loan amount (RM)" type="number" style={w.inp} className="ld-inp" />
                        <Select value={hpForm.tenure} onChange={e => setHpForm(f => ({ ...f, tenure: Number(e.target.value) }))} style={{ ...w.inp, appearance: 'none' }} className="ld-inp">
                          {TENURES.map(t => <option key={t} value={t}>{t}mo ({(t/12).toFixed(0)}yr)</option>)}
                        </Select>
                        <input value={hpForm.rate} onChange={e => setHpForm(f => ({ ...f, rate: Number(e.target.value) }))} placeholder="Rate % p.a." type="number" step="0.1" style={w.inp} className="ld-inp" />
                      </div>
                      {hpInstalment > 0 && (
                        <div style={{ display: 'flex', gap: 16, marginBottom: 8, padding: '7px 10px', background: '#f5f6f8', borderRadius: 6 }}>
                          <span style={{ fontSize: 12, color: '#4b5563' }}>EIR: <strong>RM {Math.round(hpInstalment).toLocaleString()}/mo</strong></span>
                          {lead?.car_listing?.selling_price && hpForm.amount && (
                            <span style={{ fontSize: 12, color: '#9ca3af' }}>Margin: {((Number(hpForm.amount) / lead.car_listing.selling_price) * 100).toFixed(1)}%</span>
                          )}
                        </div>
                      )}
                      <input value={hpForm.notes} onChange={e => setHpForm(f => ({ ...f, notes: e.target.value }))} placeholder="Notes (optional)" style={{ ...w.inp, marginBottom: 8 }} className="ld-inp" />
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button onClick={() => { setShowAddHP(false); setHpDocCheck({}); setHpEmpType('employed'); }} style={{ flex: 1, padding: '8px', borderRadius: 10, background: '#f5f6f8', border: 'none', color: '#4b5563', fontWeight: 600, fontSize: 12, cursor: 'pointer' }}>Cancel</button>
                        <button onClick={handleAddHP} disabled={hpSaving || !hpForm.bank || !hpForm.amount} style={{ flex: 1, padding: '8px', borderRadius: 7, background: '#111827', border: 'none', color: 'white', fontSize: 12, fontWeight: 600, cursor: 'pointer', opacity: (hpSaving || !hpForm.bank || !hpForm.amount) ? 0.5 : 1 }}>
                          {hpSaving ? 'Submitting…' : (() => { const req = EMP_TEMPLATES[hpEmpType] || []; const missing = req.filter(k => !hpDocCheck[k]).length; return missing > 0 ? `${missing} doc(s) missing` : 'Submit'; })()}
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* ── HP-5: JPJ Transfer ── */}
            {hpRows.some(r => r.status === 'disbursed') && (
              <div style={w.section}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                  <p style={{ ...w.label, margin: 0 }}>JPJ Transfer</p>
                  <span style={{ fontSize: 10, fontWeight: 600, color: '#6b7280' }}>
                    {lead.jpj_status === 'completed' ? 'Done' : lead.jpj_status === 'submitted' ? 'In progress' : 'Pending'}
                  </span>
                </div>
                {(() => {
                  const jpj = lead.jpj_status || 'pending';
                  const daysAtJPJ = lead.jpj_submitted_at && jpj === 'submitted'
                    ? Math.floor((Date.now() - new Date(lead.jpj_submitted_at)) / 86400000)
                    : null;
                  const jpjOverdue = daysAtJPJ !== null && daysAtJPJ > 7;
                  return (
                    <div style={{ background: '#f5f6f8', border: 'none', borderRadius: 12, padding: '10px 12px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                        {['pending', 'submitted', 'completed'].map((s, i) => (
                          <React.Fragment key={s}>
                            <div style={{
                              width: 22, height: 22, borderRadius: 11,
                              background: ['pending','submitted','completed'].indexOf(jpj) >= i ? '#111827' : '#e5e7eb',
                              color: ['pending','submitted','completed'].indexOf(jpj) >= i ? '#fff' : '#9ca3af',
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              fontSize: 11, fontWeight: 700,
                            }}>{i + 1}</div>
                            <span style={{ fontSize: 11, color: jpj === s ? '#111827' : '#9ca3af', fontWeight: jpj === s ? 600 : 400, textTransform: 'capitalize' }}>{s}</span>
                            {i < 2 && <div style={{ flex: 1, height: 1, background: '#e5e7eb' }} />}
                          </React.Fragment>
                        ))}
                      </div>
                      {jpj === 'submitted' && daysAtJPJ !== null && (
                        <p style={{ fontSize: 11, color: jpjOverdue ? '#dc2626' : '#6b7280', marginBottom: 8 }}>
                          {daysAtJPJ}d at JPJ {jpjOverdue ? '— follow up' : ''}
                        </p>
                      )}
                      <div style={{ display: 'flex', gap: 6 }}>
                        {jpj === 'pending' && (
                          <button onClick={() => handleJPJStatus('submitted')} style={{ flex: 1, fontSize: 11, padding: '6px', borderRadius: 6, cursor: 'pointer', background: '#f5f6f8', border: 'none', color: '#4b5563', fontWeight: 600 }}>
                            Mark Submitted
                          </button>
                        )}
                        {jpj === 'submitted' && (
                          <button onClick={() => handleJPJStatus('completed')} style={{ flex: 1, fontSize: 11, padding: '6px', borderRadius: 6, cursor: 'pointer', background: '#f5f6f8', border: 'none', color: '#047857', fontWeight: 600 }}>
                            Mark Completed
                          </button>
                        )}
                        {jpj === 'completed' && lead.jpj_completed_at && (
                          <p style={{ flex: 1, fontSize: 11, color: '#047857', margin: 0, padding: '6px 0' }}>
                            Completed {new Date(lead.jpj_completed_at).toLocaleDateString('en-MY')}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* ── Handover process (won deals) — buyer sees this live ── */}
            {['won','closed_won'].includes(lead.stage) && (
              <div style={w.section}>
                <button onClick={() => setShowHandover(v => !v)}
                  style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit' }}>
                  <span style={{ ...w.label, margin: 0, display: 'flex', alignItems: 'center', gap: 7 }}><Package style={{ width: 13, height: 13 }} /> Handover process</span>
                  {showHandover ? <ChevronUp style={{ width: 15, height: 15, color: '#9ca3af' }} /> : <ChevronDown style={{ width: 15, height: 15, color: '#9ca3af' }} />}
                </button>
                {showHandover && (
                  <div style={{ marginTop: 12 }}>
                    <p style={{ margin: '0 0 10px', fontSize: 11, color: '#047857' }}>Update steps — the buyer sees this live on their account.</p>
                    <PostSaleChecklist lead={lead} />
                  </div>
                )}
              </div>
            )}

            {/* ── Quick Messages ── */}
            <div style={w.section}>
              <p style={w.label}>Quick Messages</p>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {waTemplates.map((tpl, i) => (
                  <button key={i} onClick={() => openTemplate(tpl)}
                    style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '6px 12px', borderRadius: 20, background: '#f5f6f8', border: 'none', color: '#047857', fontSize: 11, fontWeight: 600, cursor: 'pointer' }}>
                    <MessageCircle style={{ width: 11, height: 11 }} />{tpl.label}
                  </button>
                ))}
              </div>
            </div>

            {/* ── Activity ── */}
            <div style={w.section}>
              <p style={w.label}>Activity</p>
              {actLoading ? <p style={{ fontSize: 12, color: '#9ca3af' }}>Loading…</p> : activities.length === 0 ? (
                <p style={{ fontSize: 12, color: '#9ca3af', marginBottom: 12 }}>No activity yet.</p>
              ) : (
                <div style={{ marginBottom: 16 }}>
                  {[...activities].reverse().map((a, idx) => {
                    const cfg = ACT_CFG[a.activity_type] || ACT_CFG.note_added;
                    let desc = a.note || '';
                    if (a.activity_type === 'stage_changed') {
                      const from = STAGE_CONFIG[a.from_stage]?.label || a.from_stage;
                      const to   = STAGE_CONFIG[a.to_stage]?.label   || a.to_stage;
                      desc = `${from} → ${to}${a.note ? ` · ${a.note}` : ''}`;
                    }
                    if (a.activity_type === 'created' && !desc) desc = 'Lead created';
                    return (
                      <div key={a.id} style={{ display: 'flex', gap: 10, marginBottom: 12 }}>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flexShrink: 0 }}>
                          <div style={{ width: 8, height: 8, borderRadius: '50%', background: cfg.color, marginTop: 4, flexShrink: 0 }} />
                          {idx < activities.length - 1 && <div style={{ width: 1, flex: 1, background: '#e5e7eb', marginTop: 4 }} />}
                        </div>
                        <div style={{ flex: 1, minWidth: 0, paddingBottom: 4 }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 2 }}>
                            <span style={{ fontSize: 11, fontWeight: 600, color: cfg.color }}>{cfg.label}</span>
                            <span style={{ fontSize: 10, color: '#9ca3af', flexShrink: 0 }}>{timeAgo(a.created_at)}</span>
                          </div>
                          {desc && <p style={{ fontSize: 12, color: '#374151', margin: 0, lineHeight: 1.5 }}>{desc}</p>}
                          {a.creator?.full_name && <p style={{ fontSize: 10, color: '#9ca3af', margin: '2px 0 0' }}>by {a.creator.full_name}</p>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Log form */}
              <div style={{ borderTop: '1px solid rgba(17,24,39,0.06)', paddingTop: 12 }}>
                <p style={{ ...w.label, marginBottom: 8 }}>Log Activity</p>
                <div style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
                  <Select value={logType} onChange={e => setLogType(e.target.value)} style={{ ...w.inp, appearance: 'none', flex: 1 }} className="ld-inp">
                    {ACTIVITY_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </Select>
                </div>
                <textarea value={logNote} onChange={e => setLogNote(e.target.value)} placeholder="What happened?…" rows={2} style={{ ...w.inp, resize: 'none', marginBottom: 8 }} className="ld-inp" />
                <button onClick={handleLog} disabled={logging || !logNote.trim()}
                  style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 7, background: '#111827', border: 'none', color: 'white', fontSize: 12, fontWeight: 600, cursor: 'pointer', opacity: (!logNote.trim() || logging) ? 0.4 : 1 }}>
                  <FileText style={{ width: 12, height: 12 }} />{logging ? 'Logging…' : 'Log Activity'}
                </button>
              </div>
            </div>

            <div style={w.divider} />

          {/* ── Danger Zone ── */}
          <div style={{ background: '#f5f6f8', border: 'none', borderRadius: 8, padding: 14 }}>
            <p style={{ fontSize: 10, fontWeight: 600, color: 'rgba(248,113,113,0.6)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 10 }}>Danger Zone</p>
            {deleteConfirm ? (
              <div>
                <p style={{ fontSize: 12, color: '#9ca3af', marginBottom: 10 }}>Permanently delete this lead?</p>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button onClick={() => setDeleteConfirm(false)} style={{ flex: 1, padding: '8px', borderRadius: 10, background: '#f5f6f8', border: 'none', color: '#4b5563', fontWeight: 600, fontSize: 12, cursor: 'pointer' }}>Cancel</button>
                  <button onClick={handleDelete} disabled={deleting} style={{ flex: 1, padding: '8px', borderRadius: 6, background: '#f5f6f8', border: 'none', color: '#b91c1c', fontSize: 12, fontWeight: 600, cursor: 'pointer', opacity: deleting ? 0.6 : 1 }}>
                    {deleting ? 'Deleting…' : 'Yes, Delete'}
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setDeleteConfirm(true)}
                style={{ display: 'flex', alignItems: 'center', gap: 6, width: '100%', padding: '8px 10px', borderRadius: 6, background: 'none', border: 'none', color: '#ef4444', fontSize: 12, cursor: 'pointer' }}
              >
                <Trash2 style={{ width: 13, height: 13 }} />Delete Lead
              </button>
            )}
          </div>

          {/* Bottom spacer */}
          <div style={{ height: 24 }} />
        </div>
      </div>
      </div>
    </>
  );
}
