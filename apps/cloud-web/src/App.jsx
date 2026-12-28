import React, { useEffect, useMemo, useState } from 'react';
import {
  deleteUser,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase.js';

const CATEGORIES = [
  ['fresh-fruits', 'Fresh Fruits'],
  ['vegetables', 'Vegetables'],
  ['grains-rice', 'Grains & Rice'],
  ['pulses', 'Pulses'],
  ['spices', 'Spices'],
  ['oilseeds', 'Oilseeds'],
  ['nuts', 'Nuts'],
  ['seeds', 'Seeds'],
  ['other', 'Other Agri'],
];

const COMPLIANCE_CHECKLISTS = {
  'IN-AE': [
    'Phytosanitary Certificate from authorized plant quarantine officer',
    'Commercial Invoice & Packing List with net/gross carton weights',
    'Certificate of Origin (verified exporter / chamber record)',
    'Exporter IEC / APEDA RCMC eligibility check (manual verification)',
    'Cold-chain & reefer container temperature log plan (e.g. G9 Cavendish)',
    'Residue / MRL inspection report per buyer specification',
  ],
  'DOMESTIC-IN': [
    'Farm / FPO lot grade sheet & harvest date record',
    'Digital weight slip from collection center',
    'Agreed packaging & crate count disclosure',
    'Farmer-to-FPO member contribution consent record',
    'Transparent rate, deductions & net settlement statement',
  ],
};

function sanitizeCountry(value, fallback = 'IN') {
  const c = (value || fallback).trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2);
  return c.length === 2 ? c : fallback;
}

function sanitizeCurrency(value, fallback = 'USD') {
  const c = (value || fallback).trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
  return c.length === 3 ? c : fallback;
}

export default function App() {
  const [tab, setTab] = useState('home');
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState('');
  const [showOpenInBrowser, setShowOpenInBrowser] = useState(false);
  const [profile, setProfile] = useState(null);
  const [statusMsg, setStatusMsg] = useState('');

  // Live Firestore collections (gated on sign-in per rules)
  const [publicLots, setPublicLots] = useState([]);
  const [myLots, setMyLots] = useState([]);
  const [publicRfqs, setPublicRfqs] = useState([]);
  const [myRfqs, setMyRfqs] = useState([]);
  const [sentQuotes, setSentQuotes] = useState([]);
  const [receivedQuotes, setReceivedQuotes] = useState([]);
  const [myReports, setMyReports] = useState([]);

  // Forms
  const [lotForm, setLotForm] = useState({
    cropName: '',
    variety: '',
    categorySlug: 'fresh-fruits',
    grade: 'Export Grade A',
    quantityAvailable: '5',
    unit: 'mt',
    pricePerUnit: '420',
    currencyCode: 'USD',
    originCountry: 'IN',
    originRegion: 'Maharashtra',
    harvestDate: '',
    packaging: '13kg export cartons',
    isPublic: true,
  });

  const [rfqForm, setRfqForm] = useState({
    cropName: '',
    categorySlug: 'fresh-fruits',
    gradeRequired: 'G9 Cavendish',
    quantity: '20',
    unit: 'mt',
    targetPrice: '450',
    currencyCode: 'USD',
    destinationCountry: 'AE',
    description: '',
    isPublic: true,
  });

  const [quoteModalRfq, setQuoteModalRfq] = useState(null);
  const [quoteForm, setQuoteForm] = useState({ quantity: '5', unit: 'mt', unitPrice: '430', currencyCode: 'USD', notes: '' });

  const [reportModal, setReportModal] = useState(null);
  const [reportForm, setReportForm] = useState({ reason: 'misleading_claim', details: '' });

  // Deterministic Landed Cost Estimator (works offline / before sign-in)
  const [costForm, setCostForm] = useState({
    qty: '20',
    unitPrice: '420',
    freight: '1850',
    packhouse: '600',
    inspection: '250',
    dutyPct: '0',
    currency: 'USD',
    lane: 'IN-AE',
  });

  const [profileForm, setProfileForm] = useState({ displayName: '', orgName: '', countryCode: 'IN', phone: '' });
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [policyPage, setPolicyPage] = useState(null);

  const isEmbedded = typeof window !== 'undefined' && window.self !== window.top;
  const standaloneHref = typeof window !== 'undefined' ? window.location.href : 'https://localhost';

  // Normalize 127.0.0.1 -> localhost so Firebase Google Sign-In popup works in dev
  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.hostname === '127.0.0.1') {
      const next = new URL(window.location.href);
      next.hostname = 'localhost';
      window.location.replace(next.toString());
    }
  }, []);

  // Auth listener + profile bootstrap
  useEffect(() => {
    let unsubs = [];
    const clearListeners = () => {
      unsubs.forEach((u) => u && u());
      unsubs = [];
    };

    const unsubAuth = onAuthStateChanged(auth, async (u) => {
      clearListeners();
      setUser(u);
      setAuthReady(true);

      if (!u) {
        setProfile(null);
        setPublicLots([]);
        setMyLots([]);
        setPublicRfqs([]);
        setMyRfqs([]);
        setSentQuotes([]);
        setReceivedQuotes([]);
        setMyReports([]);
        return;
      }

      try {
        const pubRef = doc(db, 'users', u.uid);
        const pubSnap = await getDoc(pubRef);
        if (!pubSnap.exists()) {
          const initialPub = {
            uid: u.uid,
            displayName: (u.displayName || u.email?.split('@')[0] || 'Farmer Member').slice(0, 100),
            role: 'farmer',
            countryCode: 'IN',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(pubRef, initialPub);
          const privRef = doc(db, 'users_private', u.uid);
          if (u.email) {
            await setDoc(privRef, {
              uid: u.uid,
              email: u.email,
              preferredLang: 'en',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          setProfile(initialPub);
          setProfileForm({ displayName: initialPub.displayName, orgName: '', countryCode: 'IN', phone: '' });
        } else {
          const data = pubSnap.data();
          const privSnap = await getDoc(doc(db, 'users_private', u.uid)).catch(() => null);
          const privData = privSnap && privSnap.exists() ? privSnap.data() : null;
          setProfile(data);
          setProfileForm({
            displayName: data.displayName || '',
            orgName: data.orgName || '',
            countryCode: data.countryCode || 'IN',
            phone: privData?.phone || '',
          });
        }
      } catch (err) {
        setAuthError('Could not initialize profile. Check Firestore permissions.');
        handleFirestoreError(err, OperationType.WRITE, `users/${u.uid}`);
      }

      unsubs.push(
        onSnapshot(
          query(collection(db, 'lots'), where('isPublic', '==', true)),
          (snap) => setPublicLots(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
          (err) => handleFirestoreError(err, OperationType.LIST, 'lots?isPublic=true')
        ),
        onSnapshot(
          query(collection(db, 'lots'), where('ownerId', '==', u.uid)),
          (snap) => setMyLots(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
          (err) => handleFirestoreError(err, OperationType.LIST, 'lots?ownerId=me')
        ),
        onSnapshot(
          query(collection(db, 'rfqs'), where('isPublic', '==', true)),
          (snap) => setPublicRfqs(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
          (err) => handleFirestoreError(err, OperationType.LIST, 'rfqs?isPublic=true')
        ),
        onSnapshot(
          query(collection(db, 'rfqs'), where('ownerId', '==', u.uid)),
          (snap) => setMyRfqs(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
          (err) => handleFirestoreError(err, OperationType.LIST, 'rfqs?ownerId=me')
        ),
        onSnapshot(
          query(collection(db, 'quotes'), where('ownerId', '==', u.uid)),
          (snap) => setSentQuotes(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
          (err) => handleFirestoreError(err, OperationType.LIST, 'quotes?ownerId=me')
        ),
        onSnapshot(
          query(collection(db, 'quotes'), where('rfqOwnerId', '==', u.uid)),
          (snap) => setReceivedQuotes(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
          (err) => handleFirestoreError(err, OperationType.LIST, 'quotes?rfqOwnerId=me')
        ),
        onSnapshot(
          query(collection(db, 'reports'), where('reporterId', '==', u.uid)),
          (snap) => setMyReports(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
          (err) => handleFirestoreError(err, OperationType.LIST, 'reports?reporterId=me')
        )
      );
    });

    return () => {
      clearListeners();
      unsubAuth();
    };
  }, []);

  const flash = (msg) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 4000);
  };

  const handleSignIn = async () => {
    setAuthError('');
    setShowOpenInBrowser(false);
    try {
      await signInWithPopup(auth, googleProvider);
      return true;
    } catch (err) {
      const code = err?.code || '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        code === 'auth/unauthorized-domain'
      ) {
        setShowOpenInBrowser(true);
      }
      setAuthError(err?.message || 'Sign-in failed.');
      return false;
    }
  };

  const ensureSignedIn = async () => {
    if (auth.currentUser) return auth.currentUser;
    const ok = await handleSignIn();
    return ok ? auth.currentUser : null;
  };

  const handleCreateLot = async (e) => {
    e.preventDefault();
    const u = await ensureSignedIn();
    if (!u) return;
    const qty = Number(lotForm.quantityAvailable);
    const price = Number(lotForm.pricePerUnit);
    if (!lotForm.cropName.trim() || !Number.isFinite(qty) || qty <= 0) {
      setAuthError('Enter a crop name and positive quantity.');
      return;
    }
    try {
      await addDoc(collection(db, 'lots'), {
        ownerId: u.uid,
        ...(profile?.displayName ? { ownerName: profile.displayName.slice(0, 100) } : {}),
        cropName: lotForm.cropName.trim().slice(0, 120),
        variety: lotForm.variety.trim().slice(0, 80),
        categorySlug: lotForm.categorySlug,
        grade: (lotForm.grade.trim() || 'Standard').slice(0, 40),
        quantityAvailable: qty,
        unit: lotForm.unit,
        pricePerUnit: Number.isFinite(price) && price >= 0 ? price : 0,
        currencyCode: sanitizeCurrency(lotForm.currencyCode, 'USD'),
        originCountry: sanitizeCountry(lotForm.originCountry, 'IN'),
        originRegion: lotForm.originRegion.trim().slice(0, 100),
        harvestDate: lotForm.harvestDate.trim().slice(0, 20),
        packaging: lotForm.packaging.trim().slice(0, 120),
        isPublic: Boolean(lotForm.isPublic),
        status: lotForm.isPublic ? 'published' : 'draft',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setLotForm((p) => ({ ...p, cropName: '', variety: '' }));
      flash('Crop lot saved to live Firestore.');
    } catch (err) {
      setAuthError('Failed to save crop lot.');
      handleFirestoreError(err, OperationType.CREATE, 'lots');
    }
  };

  const handleDeleteLot = async (id) => {
    try {
      await deleteDoc(doc(db, 'lots', id));
      flash('Crop lot deleted.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `lots/${id}`);
    }
  };

  const handleCreateRfq = async (e) => {
    e.preventDefault();
    const u = await ensureSignedIn();
    if (!u) return;
    const qty = Number(rfqForm.quantity);
    const tp = Number(rfqForm.targetPrice);
    if (rfqForm.cropName.trim().length < 2 || !Number.isFinite(qty) || qty <= 0) {
      setAuthError('Enter a required crop name (at least 2 characters) and positive quantity.');
      return;
    }
    try {
      await addDoc(collection(db, 'rfqs'), {
        ownerId: u.uid,
        ...(profile?.displayName ? { ownerName: profile.displayName.slice(0, 100) } : {}),
        cropName: rfqForm.cropName.trim().slice(0, 120),
        categorySlug: rfqForm.categorySlug,
        gradeRequired: (rfqForm.gradeRequired.trim() || 'Standard').slice(0, 40),
        quantity: qty,
        unit: rfqForm.unit,
        targetPrice: Number.isFinite(tp) && tp >= 0 ? tp : 0,
        currencyCode: sanitizeCurrency(rfqForm.currencyCode, 'USD'),
        destinationCountry: sanitizeCountry(rfqForm.destinationCountry, 'AE'),
        description: rfqForm.description.trim().slice(0, 1000),
        isPublic: Boolean(rfqForm.isPublic),
        status: rfqForm.isPublic ? 'open' : 'draft',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setRfqForm((p) => ({ ...p, cropName: '', description: '' }));
      flash('Buyer RFQ published to live Firestore.');
    } catch (err) {
      setAuthError('Failed to save buyer RFQ.');
      handleFirestoreError(err, OperationType.CREATE, 'rfqs');
    }
  };

  const handleDeleteRfq = async (id) => {
    try {
      await deleteDoc(doc(db, 'rfqs', id));
      flash('RFQ deleted.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `rfqs/${id}`);
    }
  };

  const handleSubmitQuote = async (e) => {
    e.preventDefault();
    const u = await ensureSignedIn();
    if (!u || !quoteModalRfq) return;
    if (quoteModalRfq.ownerId === u.uid) {
      setAuthError('You cannot submit a quote on your own RFQ.');
      return;
    }
    try {
      await addDoc(collection(db, 'quotes'), {
        ownerId: u.uid,
        rfqId: quoteModalRfq.id,
        rfqOwnerId: quoteModalRfq.ownerId,
        quantity: Math.max(0.01, Number(quoteForm.quantity) || 1),
        unit: quoteForm.unit,
        unitPrice: Math.max(0.01, Number(quoteForm.unitPrice) || 1),
        currencyCode: sanitizeCurrency(quoteForm.currencyCode, 'USD'),
        notes: quoteForm.notes.trim().slice(0, 1000),
        status: 'submitted',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setQuoteModalRfq(null);
      flash('Quote submitted (manual negotiation record — no escrow).');
    } catch (err) {
      setAuthError('Failed to submit quote.');
      handleFirestoreError(err, OperationType.CREATE, 'quotes');
    }
  };

  const handleQuoteDecision = async (qItem, nextStatus) => {
    try {
      await updateDoc(doc(db, 'quotes', qItem.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      flash(`Quote marked ${nextStatus}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `quotes/${qItem.id}`);
    }
  };

  const handleSubmitReport = async (e) => {
    e.preventDefault();
    const u = await ensureSignedIn();
    if (!u || !reportModal) return;
    try {
      await addDoc(collection(db, 'reports'), {
        reporterId: u.uid,
        targetType: reportModal.targetType,
        targetId: reportModal.targetId,
        reason: reportForm.reason,
        details: reportForm.details.trim().slice(0, 1000),
        status: 'open',
        createdAt: serverTimestamp(),
      });
      setReportModal(null);
      setReportForm({ reason: 'misleading_claim', details: '' });
      flash('Safety report submitted for moderation review.');
    } catch (err) {
      setAuthError('Failed to submit report.');
      handleFirestoreError(err, OperationType.CREATE, 'reports');
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!user) return;
    const nextDisplayName = (profileForm.displayName.trim() || 'Member').slice(0, 100);
    const nextOrgName = profileForm.orgName.trim().slice(0, 120);
    const nextCountry = sanitizeCountry(profileForm.countryCode, 'IN');
    let failPath = `users/${user.uid}`;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        displayName: nextDisplayName,
        orgName: nextOrgName,
        countryCode: nextCountry,
        updatedAt: serverTimestamp(),
      });
      setProfile((prev) => ({ ...(prev || {}), displayName: nextDisplayName, orgName: nextOrgName, countryCode: nextCountry }));
      if (user.email) {
        failPath = `users_private/${user.uid}`;
        const privRef = doc(db, 'users_private', user.uid);
        const privSnap = await getDoc(privRef);
        if (privSnap.exists()) {
          await updateDoc(privRef, {
            phone: profileForm.phone.trim().slice(0, 32),
            preferredLang: 'en',
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(privRef, {
            uid: user.uid,
            email: user.email,
            phone: profileForm.phone.trim().slice(0, 32),
            preferredLang: 'en',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
      flash('Profile updated.');
    } catch (err) {
      setAuthError('Could not save profile changes.');
      handleFirestoreError(err, OperationType.UPDATE, failPath);
    }
  };

  const handleDeleteAccount = async () => {
    if (!user || deleteConfirm !== 'DELETE') return;
    const uid = user.uid;
    try {
      await Promise.all([
        ...myLots.map((l) => deleteDoc(doc(db, 'lots', l.id)).catch(() => {})),
        ...myRfqs.map((r) => deleteDoc(doc(db, 'rfqs', r.id)).catch(() => {})),
      ]);
      await deleteDoc(doc(db, 'users_private', uid)).catch(() => {});
      await deleteDoc(doc(db, 'users', uid)).catch(() => {});
      await deleteUser(user);
      setDeleteConfirm('');
      flash('Your account, profile data, lots, and RFQs were deleted.');
    } catch (err) {
      setAuthError('To delete your account, please sign out, sign in again freshly, and retry DELETE.');
    }
  };

  const landedCost = useMemo(() => {
    const qty = Math.max(0, Number(costForm.qty) || 0);
    const unit = Math.max(0, Number(costForm.unitPrice) || 0);
    const goods = qty * unit;
    const freight = Math.max(0, Number(costForm.freight) || 0);
    const packhouse = Math.max(0, Number(costForm.packhouse) || 0);
    const inspection = Math.max(0, Number(costForm.inspection) || 0);
    const subtotal = goods + freight + packhouse + inspection;
    const duty = subtotal * (Math.max(0, Number(costForm.dutyPct) || 0) / 100);
    const total = subtotal + duty;
    return { goods, freight, packhouse, inspection, duty, total, perUnit: qty > 0 ? total / qty : 0 };
  }, [costForm]);

  const checklist = COMPLIANCE_CHECKLISTS[costForm.lane] || COMPLIANCE_CHECKLISTS['IN-AE'];

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <img src="/icon-512.png" alt="Farmer-to-World mark" />
          <div>
            <div className="brand-title">Farmer-to-World</div>
            <div className="brand-sub">Live Cloud Preview • No Escrow</div>
          </div>
        </div>
        {user ? (
          <button className="btn btn-light btn-sm" onClick={() => signOut(auth)}>
            Sign out
          </button>
        ) : (
          <button className="btn btn-gold btn-sm" onClick={handleSignIn} disabled={!authReady}>
            Sign in
          </button>
        )}
      </header>

      <main className="main">
        {statusMsg && <div className="alert" role="status">{statusMsg}</div>}
        {authError && (
          <div className="alert alert-err" role="alert">
            {authError}
            {(showOpenInBrowser || isEmbedded) && (
              <div style={{ marginTop: 8 }}>
                <a className="btn btn-outline btn-sm" href={standaloneHref} target="_blank" rel="noopener noreferrer">
                  Open in Browser to Sign In
                </a>
              </div>
            )}
          </div>
        )}

        {tab === 'home' && (
          <>
            <section className="hero">
              <span className="pill">Working Title • Live on Google Cloud</span>
              <h1>Direct farm-to-buyer agricultural marketplace.</h1>
              <p>
                List harvest crop lots, publish genuine buyer RFQs, compare quotes, and use free
                deterministic trade tools. Facilitator only — no payment custody, no escrow, no fake
                government badges.
              </p>
              <div className="row">
                <button className="btn btn-gold" onClick={() => setTab('market')}>
                  Browse / List Crops
                </button>
                <button className="btn btn-light" onClick={() => setTab('tools')}>
                  Landed Cost Tool
                </button>
              </div>
            </section>

            <section className="card">
              <h2>Quick Trade Status</h2>
              <div className="grid-2" style={{ marginTop: 10 }}>
                <div className="metric-box">
                  <div className="metric-label">Mode</div>
                  <div className="metric-value">{user ? 'Signed In' : 'Guest Preview'}</div>
                </div>
                <div className="metric-box">
                  <div className="metric-label">Public Lots Visible</div>
                  <div className="metric-value">{user ? publicLots.length : 'Sign in'}</div>
                </div>
                <div className="metric-box">
                  <div className="metric-label">Open Buyer RFQs</div>
                  <div className="metric-value">{user ? publicRfqs.length : 'Sign in'}</div>
                </div>
                <div className="metric-box">
                  <div className="metric-label">AI API Cost</div>
                  <div className="metric-value">$0 (Local)</div>
                </div>
              </div>
              {!user && (
                <p className="muted" style={{ marginTop: 10, marginBottom: 0 }}>
                  Explore the Landed-Cost Estimator and Compliance Checklist right away. Sign in with
                  Google to browse live Firestore lots, RFQs, and submit listings or quotes.
                </p>
              )}
            </section>

            <section className="card">
              <h2>How Farmer-to-World Works</h2>
              <div className="check-item"><span>1.</span><span><strong>Farmer / FPO:</strong> Registers harvest lot with grade, unit, and origin country.</span></div>
              <div className="check-item"><span>2.</span><span><strong>Buyer:</strong> Posts genuine bulk RFQ requirement with destination country and grade.</span></div>
              <div className="check-item"><span>3.</span><span><strong>Quotes:</strong> Direct seller-to-buyer negotiation record (manual settlement, zero escrow).</span></div>
              <div className="check-item"><span>4.</span><span><strong>Safety:</strong> Report any suspicious listing or RFQ inside the app; delete your account anytime.</span></div>
            </section>

            <section className="card">
              <h2>Policies & Support</h2>
              <div className="row" style={{ marginTop: 8 }}>
                <button className="btn btn-light btn-sm" onClick={() => setPolicyPage('privacy')}>Privacy Policy</button>
                <button className="btn btn-light btn-sm" onClick={() => setPolicyPage('terms')}>Terms</button>
                <button className="btn btn-light btn-sm" onClick={() => setPolicyPage('support')}>Support</button>
                <button className="btn btn-danger btn-sm" onClick={() => setTab('profile')}>Delete Account</button>
              </div>
            </section>
          </>
        )}

        {tab === 'market' && (
          <>
            <section className="card">
              <div className="between">
                <div>
                  <h2>Add Crop Lot</h2>
                  <p className="muted" style={{ margin: 0 }}>Saved live to Firestore (prompts Google Sign-In on save).</p>
                </div>
                <span className="pill pill-green">Free Core</span>
              </div>
              <form onSubmit={handleCreateLot} style={{ marginTop: 12 }}>
                <div className="grid-2">
                  <div className="field">
                    <label>Crop name</label>
                    <input
                      value={lotForm.cropName}
                      onChange={(e) => setLotForm({ ...lotForm, cropName: e.target.value })}
                      placeholder="e.g. Cavendish Banana"
                      required
                    />
                  </div>
                  <div className="field">
                    <label>Category</label>
                    <select value={lotForm.categorySlug} onChange={(e) => setLotForm({ ...lotForm, categorySlug: e.target.value })}>
                      {CATEGORIES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
                    </select>
                  </div>
                  <div className="field">
                    <label>Grade</label>
                    <input value={lotForm.grade} onChange={(e) => setLotForm({ ...lotForm, grade: e.target.value })} />
                  </div>
                  <div className="field">
                    <label>Quantity & Unit</label>
                    <div className="row" style={{ flexWrap: 'nowrap' }}>
                      <input type="number" step="0.01" min="0.01" value={lotForm.quantityAvailable} onChange={(e) => setLotForm({ ...lotForm, quantityAvailable: e.target.value })} />
                      <select style={{ width: 92 }} value={lotForm.unit} onChange={(e) => setLotForm({ ...lotForm, unit: e.target.value })}>
                        <option value="mt">mt</option>
                        <option value="kg">kg</option>
                        <option value="crate">crate</option>
                        <option value="box">box</option>
                      </select>
                    </div>
                  </div>
                  <div className="field">
                    <label>Price per unit</label>
                    <input type="number" step="0.01" min="0" value={lotForm.pricePerUnit} onChange={(e) => setLotForm({ ...lotForm, pricePerUnit: e.target.value })} />
                  </div>
                  <div className="field">
                    <label>Currency / Origin ISO</label>
                    <div className="row" style={{ flexWrap: 'nowrap' }}>
                      <input maxLength={3} value={lotForm.currencyCode} onChange={(e) => setLotForm({ ...lotForm, currencyCode: e.target.value })} />
                      <input maxLength={2} value={lotForm.originCountry} onChange={(e) => setLotForm({ ...lotForm, originCountry: e.target.value })} />
                    </div>
                  </div>
                </div>
                <div className="row" style={{ marginBottom: 10 }}>
                  <input id="lot-public" type="checkbox" checked={lotForm.isPublic} onChange={(e) => setLotForm({ ...lotForm, isPublic: e.target.checked })} />
                  <label htmlFor="lot-public" className="small">Publish publicly to signed-in buyers</label>
                </div>
                <button className="btn btn-primary" type="submit" style={{ width: '100%' }}>
                  {user ? 'Save Crop Lot' : 'Sign in with Google & Save Lot'}
                </button>
              </form>
            </section>

            <section className="card">
              <h2>Live Public Crop Lots</h2>
              {!user ? (
                <div className="alert alert-warn">Sign in with Google to view live marketplace lots.</div>
              ) : publicLots.length === 0 ? (
                <p className="muted">No public crop lots yet. Create the first real lot above.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {publicLots.map((lot) => (
                    <div className="item-card" key={lot.id}>
                      <div className="between">
                        <div>
                          <h3>{lot.cropName}</h3>
                          <div className="small">{lot.grade} • {lot.originRegion || lot.originCountry} • by {lot.ownerName || 'Member'}</div>
                        </div>
                        <span className="pill pill-green">{lot.quantityAvailable} {lot.unit}</span>
                      </div>
                      <div className="between" style={{ alignItems: 'center' }}>
                        <strong>{lot.currencyCode} {lot.pricePerUnit} / {lot.unit}</strong>
                        <div className="row">
                          {lot.ownerId === user.uid ? (
                            <button className="btn btn-danger btn-sm" onClick={() => handleDeleteLot(lot.id)}>Delete</button>
                          ) : (
                            <button className="btn btn-light btn-sm" onClick={() => setReportModal({ targetType: 'lot', targetId: lot.id, label: lot.cropName })}>Report</button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {user && myLots.some((l) => !l.isPublic) && (
              <section className="card">
                <h2>My Private Draft Lots</h2>
                {myLots.filter((l) => !l.isPublic).map((lot) => (
                  <div className="item-card" key={lot.id} style={{ marginTop: 8 }}>
                    <div className="between">
                      <div>
                        <h3>{lot.cropName}</h3>
                        <div className="small">Draft • {lot.quantityAvailable} {lot.unit}</div>
                      </div>
                      <button className="btn btn-danger btn-sm" onClick={() => handleDeleteLot(lot.id)}>Delete</button>
                    </div>
                  </div>
                ))}
              </section>
            )}
          </>
        )}

        {tab === 'rfqs' && (
          <>
            <section className="card">
              <h2>Post Buyer RFQ</h2>
              <form onSubmit={handleCreateRfq} style={{ marginTop: 10 }}>
                <div className="grid-2">
                  <div className="field">
                    <label>Crop required</label>
                    <input value={rfqForm.cropName} onChange={(e) => setRfqForm({ ...rfqForm, cropName: e.target.value })} placeholder="e.g. G9 Cavendish Banana" required />
                  </div>
                  <div className="field">
                    <label>Grade required</label>
                    <input value={rfqForm.gradeRequired} onChange={(e) => setRfqForm({ ...rfqForm, gradeRequired: e.target.value })} />
                  </div>
                  <div className="field">
                    <label>Quantity & Unit</label>
                    <div className="row" style={{ flexWrap: 'nowrap' }}>
                      <input type="number" step="0.01" min="0.01" value={rfqForm.quantity} onChange={(e) => setRfqForm({ ...rfqForm, quantity: e.target.value })} />
                      <select style={{ width: 92 }} value={rfqForm.unit} onChange={(e) => setRfqForm({ ...rfqForm, unit: e.target.value })}>
                        <option value="mt">mt</option>
                        <option value="kg">kg</option>
                        <option value="crate">crate</option>
                        <option value="box">box</option>
                      </select>
                    </div>
                  </div>
                  <div className="field">
                    <label>Destination ISO / Currency</label>
                    <div className="row" style={{ flexWrap: 'nowrap' }}>
                      <input maxLength={2} value={rfqForm.destinationCountry} onChange={(e) => setRfqForm({ ...rfqForm, destinationCountry: e.target.value })} />
                      <input maxLength={3} value={rfqForm.currencyCode} onChange={(e) => setRfqForm({ ...rfqForm, currencyCode: e.target.value })} />
                    </div>
                  </div>
                </div>
                <div className="field">
                  <label>Notes / specs</label>
                  <textarea value={rfqForm.description} onChange={(e) => setRfqForm({ ...rfqForm, description: e.target.value })} placeholder="Delivery window, packaging, inspection requirements..." />
                </div>
                <button className="btn btn-primary" type="submit" style={{ width: '100%' }}>
                  {user ? 'Publish Buyer RFQ' : 'Sign in with Google & Post RFQ'}
                </button>
              </form>
            </section>

            <section className="card">
              <h2>Open Buyer RFQs</h2>
              {!user ? (
                <div className="alert alert-warn">Sign in with Google to view live buyer RFQs and send quotes.</div>
              ) : publicRfqs.length === 0 ? (
                <p className="muted">No open buyer RFQs yet.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {publicRfqs.map((r) => (
                    <div className="item-card" key={r.id}>
                      <div className="between">
                        <div>
                          <h3>{r.cropName}</h3>
                          <div className="small">{r.gradeRequired} • Dest: {r.destinationCountry} • {r.ownerName || 'Buyer'}</div>
                        </div>
                        <span className="pill pill-gold">{r.quantity} {r.unit}</span>
                      </div>
                      {r.description && <p className="small" style={{ margin: 0 }}>{r.description}</p>}
                      <div className="row">
                        {r.ownerId === user.uid ? (
                          <button className="btn btn-danger btn-sm" onClick={() => handleDeleteRfq(r.id)}>Delete</button>
                        ) : (
                          <>
                            <button className="btn btn-primary btn-sm" onClick={() => { setQuoteModalRfq(r); setQuoteForm({ quantity: String(r.quantity), unit: r.unit, unitPrice: String(r.targetPrice || 420), currencyCode: r.currencyCode || 'USD', notes: '' }); }}>Send Quote</button>
                            <button className="btn btn-light btn-sm" onClick={() => setReportModal({ targetType: 'rfq', targetId: r.id, label: r.cropName })}>Report</button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {user && (receivedQuotes.length > 0 || sentQuotes.length > 0) && (
              <section className="card">
                <h2>Quotes (Manual Records • No Escrow)</h2>
                {receivedQuotes.map((qItem) => (
                  <div className="item-card" key={qItem.id} style={{ marginTop: 8 }}>
                    <div className="between">
                      <div>
                        <strong>Incoming: {qItem.quantity} {qItem.unit} @ {qItem.currencyCode} {qItem.unitPrice}</strong>
                        <div className="small">Status: {qItem.status}</div>
                      </div>
                      {qItem.status === 'submitted' && (
                        <div className="row">
                          <button className="btn btn-primary btn-sm" onClick={() => handleQuoteDecision(qItem, 'accepted')}>Accept</button>
                          <button className="btn btn-danger btn-sm" onClick={() => handleQuoteDecision(qItem, 'rejected')}>Reject</button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                {sentQuotes.map((qItem) => (
                  <div className="item-card" key={qItem.id} style={{ marginTop: 8 }}>
                    <div className="between">
                      <div>
                        <strong>Sent: {qItem.quantity} {qItem.unit} @ {qItem.currencyCode} {qItem.unitPrice}</strong>
                        <div className="small">Status: {qItem.status}</div>
                      </div>
                      {qItem.status === 'submitted' && (
                        <button className="btn btn-light btn-sm" onClick={() => handleQuoteDecision(qItem, 'withdrawn')}>Withdraw</button>
                      )}
                    </div>
                  </div>
                ))}
              </section>
            )}
          </>
        )}

        {tab === 'tools' && (
          <>
            <section className="card">
              <div className="between">
                <div>
                  <h2>Landed-Cost Estimator</h2>
                  <p className="muted" style={{ margin: 0 }}>100% deterministic local formula — no paid AI API required.</p>
                </div>
                <span className="pill pill-green">Free Tool</span>
              </div>
              <div className="grid-2" style={{ marginTop: 12 }}>
                <div className="field">
                  <label>Trade Lane</label>
                  <select value={costForm.lane} onChange={(e) => setCostForm({ ...costForm, lane: e.target.value })}>
                    <option value="IN-AE">India → UAE (Export)</option>
                    <option value="DOMESTIC-IN">Domestic India (FPO)</option>
                  </select>
                </div>
                <div className="field">
                  <label>Currency</label>
                  <input maxLength={3} value={costForm.currency} onChange={(e) => setCostForm({ ...costForm, currency: e.target.value.toUpperCase() })} />
                </div>
                <div className="field">
                  <label>Quantity (mt)</label>
                  <input type="number" value={costForm.qty} onChange={(e) => setCostForm({ ...costForm, qty: e.target.value })} />
                </div>
                <div className="field">
                  <label>FOB / Farm Unit Price</label>
                  <input type="number" value={costForm.unitPrice} onChange={(e) => setCostForm({ ...costForm, unitPrice: e.target.value })} />
                </div>
                <div className="field">
                  <label>Freight Total</label>
                  <input type="number" value={costForm.freight} onChange={(e) => setCostForm({ ...costForm, freight: e.target.value })} />
                </div>
                <div className="field">
                  <label>Packhouse / Grading</label>
                  <input type="number" value={costForm.packhouse} onChange={(e) => setCostForm({ ...costForm, packhouse: e.target.value })} />
                </div>
                <div className="field">
                  <label>Inspection / Docs</label>
                  <input type="number" value={costForm.inspection} onChange={(e) => setCostForm({ ...costForm, inspection: e.target.value })} />
                </div>
                <div className="field">
                  <label>Duty % (estimate)</label>
                  <input type="number" value={costForm.dutyPct} onChange={(e) => setCostForm({ ...costForm, dutyPct: e.target.value })} />
                </div>
              </div>
              <div className="grid-2" style={{ marginTop: 8 }}>
                <div className="metric-box">
                  <div className="metric-label">Estimated Total</div>
                  <div className="metric-value">{costForm.currency} {landedCost.total.toLocaleString(undefined, { maximumFractionDigits: 2 })}</div>
                </div>
                <div className="metric-box">
                  <div className="metric-label">Per mt Estimate</div>
                  <div className="metric-value">{costForm.currency} {landedCost.perUnit.toLocaleString(undefined, { maximumFractionDigits: 2 })}</div>
                </div>
              </div>
              <p className="small" style={{ marginTop: 10, marginBottom: 0 }}>
                Formula: `(qty × unitPrice + freight + packhouse + inspection) × (1 + dutyPct/100)`. Estimate only — verify actual customs & shipping rates before any agreement.
              </p>
            </section>

            <section className="card">
              <h2>Compliance Checklist ({costForm.lane})</h2>
              <p className="small" style={{ marginTop: 0 }}>Reference guide only — not legal advice or government endorsement.</p>
              {checklist.map((item) => (
                <div className="check-item" key={item}><span>☐</span><span>{item}</span></div>
              ))}
            </section>
          </>
        )}

        {tab === 'profile' && (
          <>
            {!user ? (
              <section className="card">
                <h2>Sign in to Farmer-to-World</h2>
                <p className="muted">Use Google Sign-In to manage your profile, crop lots, buyer RFQs, quotes, and safety reports on live Firestore.</p>
                <button className="btn btn-primary" style={{ width: '100%' }} onClick={handleSignIn} disabled={!authReady}>
                  Continue with Google
                </button>
              </section>
            ) : (
              <>
                <section className="card">
                  <h2>My Profile</h2>
                  <p className="small" style={{ marginTop: 0 }}>Signed in as {user.email}</p>
                  <form onSubmit={handleSaveProfile}>
                    <div className="field">
                      <label>Display Name</label>
                      <input value={profileForm.displayName} onChange={(e) => setProfileForm({ ...profileForm, displayName: e.target.value })} required />
                    </div>
                    <div className="field">
                      <label>Farm / FPO / Company Name</label>
                      <input value={profileForm.orgName} onChange={(e) => setProfileForm({ ...profileForm, orgName: e.target.value })} />
                    </div>
                    <div className="grid-2">
                      <div className="field">
                        <label>Country ISO</label>
                        <input maxLength={2} value={profileForm.countryCode} onChange={(e) => setProfileForm({ ...profileForm, countryCode: e.target.value })} />
                      </div>
                      <div className="field">
                        <label>Phone (private)</label>
                        <input value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} placeholder="Optional" />
                      </div>
                    </div>
                    <button className="btn btn-primary" type="submit" style={{ width: '100%' }}>Save Profile</button>
                  </form>
                </section>

                <section className="card">
                  <h2>My Safety Reports ({myReports.length})</h2>
                  {myReports.length === 0 ? (
                    <p className="muted" style={{ margin: 0 }}>No reports submitted.</p>
                  ) : myReports.map((rep) => (
                    <div className="check-item" key={rep.id}>
                      <span>{rep.targetType}</span>
                      <span>{rep.reason} — <strong>{rep.status}</strong></span>
                    </div>
                  ))}
                </section>

                <section className="card">
                  <h2>Delete Account</h2>
                  <p className="small">Permanently removes your profile docs (`users`, `users_private`) and deletes your Firebase Auth sign-in.</p>
                  <div className="field">
                    <label>Type DELETE to confirm</label>
                    <input value={deleteConfirm} onChange={(e) => setDeleteConfirm(e.target.value)} placeholder="DELETE" />
                  </div>
                  <button className="btn btn-danger" style={{ width: '100%' }} disabled={deleteConfirm !== 'DELETE'} onClick={handleDeleteAccount}>
                    Permanently Delete My Account
                  </button>
                </section>
              </>
            )}

            <section className="card">
              <h3>Install on Android Home Screen</h3>
              <p className="small" style={{ marginBottom: 0 }}>
                Open this HTTPS URL in Chrome on Android, tap the <strong>⋮ menu</strong>, and choose
                <strong> Install app</strong> / <strong>Add to Home screen</strong> for full-screen mobile access.
              </p>
            </section>
          </>
        )}
      </main>

      <nav className="bottom-nav" aria-label="Primary">
        <div className="bottom-nav-inner">
          {[
            ['home', '⌂', 'Home'],
            ['market', '🌾', 'Market'],
            ['rfqs', '📋', 'RFQs'],
            ['tools', '🧮', 'Tools'],
            ['profile', '👤', 'Profile'],
          ].map(([key, icon, label]) => (
            <button key={key} className={`nav-btn ${tab === key ? 'active' : ''}`} onClick={() => setTab(key)}>
              <span className="nav-icon" aria-hidden="true">{icon}</span>
              <span>{label}</span>
            </button>
          ))}
        </div>
      </nav>

      {quoteModalRfq && (
        <div className="modal-backdrop" onClick={() => setQuoteModalRfq(null)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <h2>Send Quote — {quoteModalRfq.cropName}</h2>
            <p className="small">Manual negotiation record only — no escrow or payment custody.</p>
            <form onSubmit={handleSubmitQuote}>
              <div className="grid-2">
                <div className="field">
                  <label>Quantity ({quoteForm.unit})</label>
                  <input type="number" step="0.01" min="0.01" value={quoteForm.quantity} onChange={(e) => setQuoteForm({ ...quoteForm, quantity: e.target.value })} />
                </div>
                <div className="field">
                  <label>Unit Price ({quoteForm.currencyCode})</label>
                  <input type="number" step="0.01" min="0.01" value={quoteForm.unitPrice} onChange={(e) => setQuoteForm({ ...quoteForm, unitPrice: e.target.value })} />
                </div>
              </div>
              <div className="field">
                <label>Notes</label>
                <textarea value={quoteForm.notes} onChange={(e) => setQuoteForm({ ...quoteForm, notes: e.target.value })} />
              </div>
              <div className="row">
                <button className="btn btn-primary" type="submit">Submit Quote</button>
                <button className="btn btn-light" type="button" onClick={() => setQuoteModalRfq(null)}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {reportModal && (
        <div className="modal-backdrop" onClick={() => setReportModal(null)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <h2>Report {reportModal.label}</h2>
            <form onSubmit={handleSubmitReport}>
              <div className="field">
                <label>Reason</label>
                <select value={reportForm.reason} onChange={(e) => setReportForm({ ...reportForm, reason: e.target.value })}>
                  <option value="misleading_claim">Misleading claim</option>
                  <option value="spam">Spam</option>
                  <option value="fraud">Suspected fraud</option>
                  <option value="inappropriate">Inappropriate content</option>
                  <option value="harassment">Harassment</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="field">
                <label>Details (optional)</label>
                <textarea value={reportForm.details} onChange={(e) => setReportForm({ ...reportForm, details: e.target.value })} />
              </div>
              <div className="row">
                <button className="btn btn-danger" type="submit">Submit Report</button>
                <button className="btn btn-light" type="button" onClick={() => setReportModal(null)}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {policyPage && (
        <div className="modal-backdrop" onClick={() => setPolicyPage(null)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <h2>{policyPage === 'privacy' ? 'Privacy Policy' : policyPage === 'terms' ? 'Terms of Service' : 'Support'}</h2>
            {policyPage === 'privacy' && (
              <p className="small">
                Farmer-to-World collects only Google Sign-In profile info (stored privately in <code>users_private</code>),
                and marketplace data you submit (lots, RFQs, quotes, safety reports). Zero ad SDKs, zero selling of data.
                Delete your account anytime under Profile → Delete Account.
              </p>
            )}
            {policyPage === 'terms' && (
              <p className="small">
                Farmer-to-World (working title) is a marketplace facilitator for agricultural products only. We do not hold
                funds, provide escrow, guarantee pricing, or act as exporter of record. Users must comply with safety and
                honesty rules; abusive listings may be reported and removed.
              </p>
            )}
            {policyPage === 'support' && (
              <p className="small">
                Use the Report button on any listing or RFQ to flag issues, or manage/delete your account from the Profile tab.
                Owner support email placeholder: <code>[OWNER_SUPPORT_EMAIL]</code>.
              </p>
            )}
            <button className="btn btn-primary" onClick={() => setPolicyPage(null)}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
