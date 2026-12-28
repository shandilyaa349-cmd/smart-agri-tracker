'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calculator,
  ClipboardCheck,
  FileBarChart2,
  Leaf,
  Mail,
  Scale,
  Search,
  Sparkles,
} from 'lucide-react';
import { apiRequest, ApiError } from '@/lib/api';
import { WorkspaceShell } from '@/components/WorkspaceShell';
import type { DeterministicAiResponse } from '@/lib/types';

export default function IntelligencePage() {
  const [tab, setTab] = useState('landed-cost');
  const [result, setResult] = useState<DeterministicAiResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Crop draft
  const [cropText, setCropText] = useState('20 MT G9 Cavendish Banana Grade A from Jalgaon Maharashtra, 13kg export cartons, target $620/mt FOB.');
  // RFQ assist
  const [rfqText, setRfqText] = useState('Need 20 MT export-grade G9 green banana delivered to Jebel Ali Port Dubai UAE next month, target USD 650/mt.');
  // Match explain
  const [matchRfqId, setMatchRfqId] = useState('');
  const [matchListingId, setMatchListingId] = useState('');
  // Research
  const [researchQuery, setResearchQuery] = useState('APEDA banana export Maharashtra UAE');
  // Compliance checklist
  const [compCrop, setCompCrop] = useState('G9 Cavendish Banana');
  const [compOrig, setCompOrig] = useState('IN');
  const [compDest, setCompDest] = useState('AE');
  // Landed cost
  const [lcQty, setLcQty] = useState('20');
  const [lcUnit, setLcUnit] = useState('mt');
  const [lcFob, setLcFob] = useState('620');
  const [lcCurrency, setLcCurrency] = useState('USD');
  const [lcFreight, setLcFreight] = useState('2800');
  const [lcIns, setLcIns] = useState('250');
  const [lcPack, setLcPack] = useState('900');
  const [lcInsp, setLcInsp] = useState('180');
  const [lcPort, setLcPort] = useState('420');
  const [lcDuty, setLcDuty] = useState('0');
  // Message draft
  const [msgPurpose, setMsgPurpose] = useState('quote_followup');
  const [msgRecipient, setMsgRecipient] = useState('Procurement Team');
  const [msgCrop, setMsgCrop] = useState('G9 Cavendish Banana');
  const [msgQty, setMsgQty] = useState('20');
  const [msgPrice, setMsgPrice] = useState('620');
  // Report generator
  const [repTitle, setRepTitle] = useState('IN → AE G9 Banana Pilot Trade Summary');

  async function runModule(path: string, body: Record<string, unknown>, auth = false) {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await apiRequest<DeterministicAiResponse>(path, { method: 'POST', auth, body });
      setResult(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Intelligence module request failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <WorkspaceShell
      roleTag="Intelligence"
      title="Trade Intelligence & ASK Assistant"
      subtitle="All 8 modules run deterministic local logic (provider: deterministic-local). No paid AI API required, zero auto-publish, and explicit human-review flags on every output."
      activeTab={tab}
      onTabChange={(next) => {
        setTab(next);
        setResult(null);
        setError(null);
      }}
      tabs={[
        { id: 'landed-cost', label: 'Landed-Cost Estimator', icon: <Calculator size={16} aria-hidden="true" /> },
        { id: 'compliance', label: 'Compliance Checklist', icon: <ClipboardCheck size={16} aria-hidden="true" /> },
        { id: 'crop-draft', label: 'Crop Draft', icon: <Leaf size={16} aria-hidden="true" /> },
        { id: 'rfq-assist', label: 'RFQ Assist', icon: <Search size={16} aria-hidden="true" /> },
        { id: 'match-explain', label: 'Match Explainer', icon: <Scale size={16} aria-hidden="true" /> },
        { id: 'research', label: 'Source Research', icon: <BookOpen size={16} aria-hidden="true" /> },
        { id: 'message-draft', label: 'Message Draft', icon: <Mail size={16} aria-hidden="true" /> },
        { id: 'report', label: 'Report Generator', icon: <FileBarChart2 size={16} aria-hidden="true" /> },
      ]}
    >
      <div className="callout callout-ok">
        <Sparkles size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <p className="callout-title">No paid AI API required · Prompt-injection hardened</p>
          <p style={{ margin: 0 }}>
            Every module runs transparent rule-based logic returning <code>ai_used: false</code>, <code>paid_api_required: false</code>, <code>human_review_required: true</code>, and <code>auto_action_taken: false</code>.
          </p>
        </div>
      </div>

      {error ? <div className="callout callout-danger" role="alert">{error}</div> : null}

      <section className="card stack-md">
        {tab === 'landed-cost' ? (
          <form
            className="form-stack"
            onSubmit={(e) => {
              e.preventDefault();
              void runModule('/api/v1/ai/landed-cost', {
                quantity: Number(lcQty),
                unit: lcUnit,
                fob_unit_price: Number(lcFob),
                currency_code: lcCurrency,
                freight_total: Number(lcFreight || 0),
                insurance_total: Number(lcIns || 0),
                packhouse_total: Number(lcPack || 0),
                inspection_total: Number(lcInsp || 0),
                port_handling_total: Number(lcPort || 0),
                duty_pct: Number(lcDuty || 0),
              });
            }}
          >
            <h2 style={{ fontSize: '1.25rem', margin: 0 }}>Landed-Cost Estimator</h2>
            <div className="form-grid-2">
              <div className="field"><label htmlFor="lc-qty">Quantity</label><input id="lc-qty" className="input" type="number" step="any" value={lcQty} onChange={(e) => setLcQty(e.target.value)} required /></div>
              <div className="field"><label htmlFor="lc-unit">Unit</label><select id="lc-unit" className="select" value={lcUnit} onChange={(e) => setLcUnit(e.target.value)}><option value="mt">MT</option><option value="kg">kg</option><option value="box">box</option></select></div>
              <div className="field"><label htmlFor="lc-fob">FOB unit price</label><input id="lc-fob" className="input" type="number" step="any" value={lcFob} onChange={(e) => setLcFob(e.target.value)} required /></div>
              <div className="field"><label htmlFor="lc-curr">Currency</label><select id="lc-curr" className="select" value={lcCurrency} onChange={(e) => setLcCurrency(e.target.value)}><option value="USD">USD</option><option value="AED">AED</option><option value="INR">INR</option></select></div>
              <div className="field"><label htmlFor="lc-fr">Ocean/Air Freight total</label><input id="lc-fr" className="input" type="number" step="any" value={lcFreight} onChange={(e) => setLcFreight(e.target.value)} /></div>
              <div className="field"><label htmlFor="lc-ins">Insurance total</label><input id="lc-ins" className="input" type="number" step="any" value={lcIns} onChange={(e) => setLcIns(e.target.value)} /></div>
              <div className="field"><label htmlFor="lc-pk">Packhouse &amp; cold-chain</label><input id="lc-pk" className="input" type="number" step="any" value={lcPack} onChange={(e) => setLcPack(e.target.value)} /></div>
              <div className="field"><label htmlFor="lc-insp">Inspection &amp; lab</label><input id="lc-insp" className="input" type="number" step="any" value={lcInsp} onChange={(e) => setLcInsp(e.target.value)} /></div>
              <div className="field"><label htmlFor="lc-port">Port handling</label><input id="lc-port" className="input" type="number" step="any" value={lcPort} onChange={(e) => setLcPort(e.target.value)} /></div>
              <div className="field"><label htmlFor="lc-duty">Import duty %</label><input id="lc-duty" className="input" type="number" step="any" value={lcDuty} onChange={(e) => setLcDuty(e.target.value)} /></div>
            </div>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Calculating…' : 'Calculate Landed Cost'}
            </button>
          </form>
        ) : null}

        {tab === 'compliance' ? (
          <form
            className="form-stack"
            onSubmit={(e) => {
              e.preventDefault();
              void runModule('/api/v1/ai/compliance-checklist', {
                crop_name: compCrop,
                origin_country: compOrig.toUpperCase(),
                destination_country: compDest.toUpperCase(),
              });
            }}
          >
            <h2 style={{ fontSize: '1.25rem', margin: 0 }}>Export / Import Compliance Checklist</h2>
            <div className="form-grid-2">
              <div className="field"><label htmlFor="cp-crop">Crop</label><input id="cp-crop" className="input" value={compCrop} onChange={(e) => setCompCrop(e.target.value)} required /></div>
              <div className="field"><label htmlFor="cp-orig">Origin ISO</label><input id="cp-orig" className="input" maxLength={2} value={compOrig} onChange={(e) => setCompOrig(e.target.value.toUpperCase())} required /></div>
              <div className="field"><label htmlFor="cp-dest">Destination ISO</label><input id="cp-dest" className="input" maxLength={2} value={compDest} onChange={(e) => setCompDest(e.target.value.toUpperCase())} required /></div>
            </div>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Generating…' : 'Generate Checklist'}
            </button>
          </form>
        ) : null}

        {tab === 'crop-draft' ? (
          <form
            className="form-stack"
            onSubmit={(e) => {
              e.preventDefault();
              void runModule('/api/v1/ai/crop-draft', { text: cropText, default_country: 'IN' });
            }}
          >
            <h2 style={{ fontSize: '1.25rem', margin: 0 }}>Crop Lot Draft Parser</h2>
            <div className="field">
              <label htmlFor="cd-txt">Describe your harvest in plain text</label>
              <textarea id="cd-txt" className="textarea" value={cropText} onChange={(e) => setCropText(e.target.value)} required />
            </div>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Drafting…' : 'Parse Crop Draft'}
            </button>
          </form>
        ) : null}

        {tab === 'rfq-assist' ? (
          <form
            className="form-stack"
            onSubmit={(e) => {
              e.preventDefault();
              void runModule('/api/v1/ai/rfq-assist', { text: rfqText, default_destination: 'AE' });
            }}
          >
            <h2 style={{ fontSize: '1.25rem', margin: 0 }}>Buyer RFQ Assist</h2>
            <div className="field">
              <label htmlFor="ra-txt">Describe your buying requirement</label>
              <textarea id="ra-txt" className="textarea" value={rfqText} onChange={(e) => setRfqText(e.target.value)} required />
            </div>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Drafting…' : 'Structure RFQ Draft'}
            </button>
          </form>
        ) : null}

        {tab === 'match-explain' ? (
          <form
            className="form-stack"
            onSubmit={(e) => {
              e.preventDefault();
              void runModule('/api/v1/ai/match-explain', {
                rfq_id: matchRfqId.trim(),
                listing_id: matchListingId.trim() || undefined,
              }, true);
            }}
          >
            <h2 style={{ fontSize: '1.25rem', margin: 0 }}>Match Explainer</h2>
            <div className="form-grid-2">
              <div className="field"><label htmlFor="me-rfq">RFQ ID</label><input id="me-rfq" className="input" value={matchRfqId} onChange={(e) => setMatchRfqId(e.target.value)} required /></div>
              <div className="field"><label htmlFor="me-lst">Listing ID (optional)</label><input id="me-lst" className="input" value={matchListingId} onChange={(e) => setMatchListingId(e.target.value)} /></div>
            </div>
            <button type="submit" className="btn btn-primary" disabled={loading}>Explain Match Factors</button>
          </form>
        ) : null}

        {tab === 'research' ? (
          <form
            className="form-stack"
            onSubmit={(e) => {
              e.preventDefault();
              void runModule('/api/v1/ai/research', { query: researchQuery });
            }}
          >
            <h2 style={{ fontSize: '1.25rem', margin: 0 }}>Official Source Research</h2>
            <div className="field"><label htmlFor="rs-q">Research topic</label><input id="rs-q" className="input" value={researchQuery} onChange={(e) => setResearchQuery(e.target.value)} required /></div>
            <button type="submit" className="btn btn-primary" disabled={loading}>Search Registered Sources</button>
          </form>
        ) : null}

        {tab === 'message-draft' ? (
          <form
            className="form-stack"
            onSubmit={(e) => {
              e.preventDefault();
              void runModule('/api/v1/ai/message-draft', {
                purpose: msgPurpose,
                recipient_name: msgRecipient,
                crop_name: msgCrop,
                quantity: Number(msgQty),
                unit: 'mt',
                price_per_unit: Number(msgPrice),
                currency_code: 'USD',
              });
            }}
          >
            <h2 style={{ fontSize: '1.25rem', margin: 0 }}>Message Draft Helper</h2>
            <div className="form-grid-2">
              <div className="field"><label htmlFor="md-p">Purpose</label><select id="md-p" className="select" value={msgPurpose} onChange={(e) => setMsgPurpose(e.target.value)}><option value="quote_followup">Quote follow-up</option><option value="sample_request">Sample request</option><option value="inspection_schedule">Inspection schedule</option></select></div>
              <div className="field"><label htmlFor="md-r">Recipient</label><input id="md-r" className="input" value={msgRecipient} onChange={(e) => setMsgRecipient(e.target.value)} /></div>
              <div className="field"><label htmlFor="md-c">Crop</label><input id="md-c" className="input" value={msgCrop} onChange={(e) => setMsgCrop(e.target.value)} /></div>
              <div className="field"><label htmlFor="md-q">Qty (MT)</label><input id="md-q" className="input" type="number" value={msgQty} onChange={(e) => setMsgQty(e.target.value)} /></div>
              <div className="field"><label htmlFor="md-pr">Price (USD)</label><input id="md-pr" className="input" type="number" value={msgPrice} onChange={(e) => setMsgPrice(e.target.value)} /></div>
            </div>
            <button type="submit" className="btn btn-primary" disabled={loading}>Generate Draft (Review Before Sending)</button>
          </form>
        ) : null}

        {tab === 'report' ? (
          <form
            className="form-stack"
            onSubmit={(e) => {
              e.preventDefault();
              void runModule('/api/v1/ai/report', { title: repTitle });
            }}
          >
            <h2 style={{ fontSize: '1.25rem', margin: 0 }}>Trade Report Generator</h2>
            <div className="field"><label htmlFor="rp-t">Report title</label><input id="rp-t" className="input" value={repTitle} onChange={(e) => setRepTitle(e.target.value)} required /></div>
            <button type="submit" className="btn btn-primary" disabled={loading}>Generate Summary Report</button>
          </form>
        ) : null}
      </section>

      {result ? (
        <section className="card stack-md" aria-live="polite">
          <div className="row-between">
            <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Deterministic Output</h2>
            <div className="row-wrap">
              <span className="badge badge-ok">{result.provider}</span>
              <span className="badge badge-info">No paid AI API required</span>
              {result.human_review_required ? <span className="badge badge-warn">Human Review Required</span> : null}
            </div>
          </div>
          {Array.isArray(result.prompt_injection_warnings) && result.prompt_injection_warnings.length > 0 ? (
            <div className="callout callout-warn">
              <AlertTriangle size={18} aria-hidden="true" />
              <div>
                <strong>Input safety warning:</strong> {result.prompt_injection_warnings.join('; ')}
              </div>
            </div>
          ) : null}
          <pre style={{ margin: 0, padding: 14, borderRadius: 10, background: 'var(--bg-subtle)', overflowX: 'auto', fontSize: '0.84rem' }}>
            {JSON.stringify(result, null, 2)}
          </pre>
        </section>
      ) : null}
    </WorkspaceShell>
  );
}
