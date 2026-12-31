import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  api,
  post,
  ugx,
  type Balance,
  type CredentialsProfile,
  type PaymentMethod,
  type Payout,
  type Provider,
  type ReviewerApplicationResponse,
} from "../api";
import { useAuth } from "../auth";

const REVIEWER_DIAGNOSTIC_PROMPTS = [
  {
    id: "diag-1",
    label: "Pediatric Emergency",
    english: "Has the child had convulsive seizures or vomited everything they drink?",
  },
  {
    id: "diag-2",
    label: "Cardiology & Triage",
    english: "Do you experience sharp, stabbing pain in your chest when inhaling deeply?",
  },
  {
    id: "diag-3",
    label: "Medication Dosage",
    english: "Take one tablet three times a day after eating food, and drink plenty of water.",
  },
];

const BACKGROUND_OPTIONS = [
  "Medical Student (MBChB)",
  "Nursing / Midwifery Student or Nurse",
  "Doctor / Clinical Officer / Pharmacist",
  "Luganda / Linguistics Specialist",
  "Village Health Team (VHT) / Health Worker",
  "Fluent Bilingual Community Validator",
];

// Accepts 07XXXXXXXX, 2567XXXXXXXX or +2567XXXXXXXX and returns +256XXXXXXXXX (Ugandan mobile numbers).
export function normalisePhone(v: string): string | null {
  const d = v.replace(/[\s-]/g, "");
  if (/^\+2567\d{8}$/.test(d)) return d;
  if (/^2567\d{8}$/.test(d)) return "+" + d;
  if (/^07\d{8}$/.test(d)) return "+256" + d.slice(1);
  return null;
}
const NAMES: Record<Provider, string> = { mtn: "MTN MoMo", airtel: "Airtel Money" };
const STATUS = { pending: "Awaiting payment", paid: "Paid", rejected: "Rejected", cancelled: "Cancelled" } as const;

export default function Profile() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const reviewerSectionRef = useRef<HTMLDivElement | null>(null);
  const autoOpenReviewer = searchParams.get("apply_reviewer") === "1";

  const [bal, setBal] = useState<Balance | null>(null);
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [credentials, setCredentials] = useState<CredentialsProfile | null>(null);
  const [chosen, setChosen] = useState("");
  const [customAmount, setCustomAmount] = useState<string>("");
  const [form, setForm] = useState({ provider: "mtn" as Provider, phone: "", name: "" });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  // Reviewer qualification form state
  const [showReviewerForm, setShowReviewerForm] = useState(autoOpenReviewer);
  const [appPathway, setAppPathway] = useState<"fast_track" | "diagnostic_quiz">("diagnostic_quiz");
  const [appBackground, setAppBackground] = useState(BACKGROUND_OPTIONS[0]);
  const [appAnswers, setAppAnswers] = useState<string[]>(["", "", ""]);
  const [appNotes, setAppNotes] = useState("");
  const [appBusy, setAppBusy] = useState(false);
  const [appError, setAppError] = useState("");
  const [appSuccess, setAppSuccess] = useState("");
  const [copiedCertCode, setCopiedCertCode] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError("");
    const [bRes, mRes, pRes, cRes] = await Promise.allSettled([
      api<Balance>("/me/balance"),
      api<PaymentMethod[]>("/me/payment-methods"),
      api<Payout[]>("/payouts"),
      api<CredentialsProfile>("/me/credentials"),
    ]);

    if (bRes.status === "fulfilled") {
      setBal(bRes.value);
    } else {
      setBal({
        total_earned_ugx: 0,
        available_ugx: 0,
        pending_ugx: 0,
        paid_out_ugx: 0,
        validated_count: 0,
        verified_count: 0,
        pending_review_count: 0,
        pending_review_ugx: 0,
        min_cashout_ugx: 5000,
      });
    }

    if (mRes.status === "fulfilled") {
      const m = mRes.value;
      setMethods(m);
      setChosen((c) => (m.some((x) => x.id === c) ? c : m.find((x) => x.is_default)?.id ?? m[0]?.id ?? ""));
    } else {
      setMethods([]);
    }

    if (pRes.status === "fulfilled") {
      setPayouts(pRes.value);
    } else {
      setPayouts([]);
    }

    if (cRes.status === "fulfilled") {
      setCredentials(cRes.value);
      if (cRes.value.reviewer_ladder.is_eligible) {
        setAppPathway("fast_track");
      }
    }

    if (bRes.status === "rejected" && mRes.status === "rejected" && pRes.status === "rejected") {
      setError(bRes.reason?.message || "Failed to load account data.");
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (autoOpenReviewer) {
      setShowReviewerForm(true);
      setTimeout(() => {
        reviewerSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 150);
    }
  }, [autoOpenReviewer]);

  const handleCopyCertLink = async (code: string) => {
    const url = `${window.location.origin}/verify-cert/${encodeURIComponent(code)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedCertCode(code);
      setTimeout(() => setCopiedCertCode(null), 2500);
    } catch {
      setCopiedCertCode(null);
    }
  };

  const submitReviewerApplication = async (e: FormEvent) => {
    e.preventDefault();
    setAppBusy(true);
    setAppError("");
    setAppSuccess("");
    try {
      const res = await post<ReviewerApplicationResponse>("/me/reviewer-apply", {
        pathway: appPathway,
        background: appBackground,
        diagnostic_answers: appPathway === "diagnostic_quiz" ? appAnswers : [],
        notes: appNotes.trim() || undefined,
      });
      setAppSuccess(res.message);
      setShowReviewerForm(false);
      await load();
    } catch (err) {
      setAppError((err as Error).message);
    } finally {
      setAppBusy(false);
    }
  };

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setError(""); setNotice("");
    try { await fn(); await load(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const addMethod = (e: FormEvent) => {
    e.preventDefault();
    const phone = normalisePhone(form.phone);
    if (!phone) { setError("Enter a Ugandan number, like 0772 123456."); return; }
    run(async () => { await post("/me/payment-methods", { provider: form.provider, phone_number: phone, account_name: form.name.trim() }); setForm({ ...form, phone: "", name: "" }); });
  };

  const hasPending = payouts.some((p) => p.status === "pending");
  const short = bal ? bal.min_cashout_ugx - bal.available_ugx : 0;
  const withdrawAmount = bal
    ? customAmount.trim() === ""
      ? bal.available_ugx
      : Number(customAmount)
    : 0;
  const isCustomValid =
    !!bal &&
    !isNaN(withdrawAmount) &&
    Number.isInteger(withdrawAmount) &&
    withdrawAmount >= bal.min_cashout_ugx &&
    withdrawAmount <= bal.available_ugx;
  const remainingBalance = bal && isCustomValid ? Math.max(0, bal.available_ugx - withdrawAmount) : (bal?.available_ugx ?? 0);
  const canCash = !!chosen && short <= 0 && !hasPending && !busy && isCustomValid;

  const totalValidated = bal?.validated_count ?? 0;
  const verifiedCount = bal?.verified_count ?? 0;
  const pendingReviewCount = bal?.pending_review_count ?? Math.max(0, totalValidated - verifiedCount);
  const pendingReviewUgx = bal?.pending_review_ugx ?? (pendingReviewCount * 250);
  const reviewPct = totalValidated > 0 ? Math.min(100, Math.round((verifiedCount / totalValidated) * 100)) : 0;
  const isThresholdReached = (bal?.available_ugx ?? 0) >= (bal?.min_cashout_ugx ?? 10000);
  const thresholdPct = bal && bal.min_cashout_ugx > 0 ? Math.min(100, Math.round((bal.available_ugx / bal.min_cashout_ugx) * 100)) : 0;

  const cashOut = () => run(async () => {
    await post("/payouts", { payment_method_id: chosen, amount_ugx: withdrawAmount });
    setCustomAmount("");
    setNotice("Withdrawal request submitted! Your payment of verified earnings will be sent to your mobile money account within 24 to 48 hours.");
  });

  if (!bal) return <p className="muted">{error || "Loading…"}</p>;

  return (
    <section className="profile">
      <h1>{user?.full_name}</h1>
      <p className="muted">{user?.email}</p>

      {/* Earnings Verification Disclaimer */}
      <div className="verification-payout-disclaimer">
        <strong>💡 Earnings Disclaimer:</strong> Translation earnings will be added to your ready cash-out balance as soon as your translations have been clinically verified by a reviewer. Once verified, you can withdraw your funds immediately.
      </div>

      {/* Translation Review Progress & Cashout Threshold */}
      <div className="card review-progress-card">
        <div className="review-progress-header">
          <div>
            <h2>Translation Review Progress</h2>
            <p className="hint">Track clinical verification of your submitted Luganda translations.</p>
          </div>
          <span className={`review-badge ${reviewPct === 100 && totalValidated > 0 ? "verified-all" : "in-progress"}`}>
            {reviewPct === 100 && totalValidated > 0 ? "✓ 100% Verified" : `${reviewPct}% Reviewed`}
          </span>
        </div>

        <div className="progress-section">
          <div className="progress-label-row">
            <span>
              <strong>{verifiedCount}</strong> of <strong>{totalValidated}</strong> translations verified
            </span>
            <span className="hint">
              {pendingReviewCount > 0
                ? `${pendingReviewCount} waiting for review (~${ugx(pendingReviewUgx)} pending)`
                : totalValidated > 0
                ? "All translations verified!"
                : "No translations submitted yet"}
            </span>
          </div>
          <div className="progress-bar-bg review-bar-bg">
            <div
              className={`progress-bar-fill ${reviewPct === 100 && totalValidated > 0 ? "forest" : "gold"}`}
              style={{ width: `${reviewPct}%` }}
            />
          </div>
          {reviewPct === 100 && totalValidated > 0 ? (
            <div className="review-bar-celebration">
              🎉 <strong>Review bar filled!</strong> All your submitted translations have been successfully verified and credited to your ready balance.
            </div>
          ) : pendingReviewCount > 0 ? (
            <div className="review-bar-hint">
              Reviewers verify clinical accuracy in the order received. As soon as each translation is verified, its reward is added to your ready balance.
            </div>
          ) : null}
        </div>

        <div className="threshold-section">
          <div className="threshold-label-row">
            <span className="threshold-title">
              {isThresholdReached
                ? "✓ Minimum Cashout Threshold Reached"
                : `Cashout Threshold (${ugx(bal.min_cashout_ugx)})`}
            </span>
            <span className="hint">
              {isThresholdReached
                ? `${ugx(bal.available_ugx)} ready to withdraw`
                : `Need ${ugx(short)} more verified earnings`}
            </span>
          </div>
          <div className="progress-bar-bg threshold-bar-bg">
            <div
              className={`progress-bar-fill ${isThresholdReached ? "forest" : "warning"}`}
              style={{ width: `${thresholdPct}%` }}
            />
          </div>
          {isThresholdReached ? (
            <p className="threshold-note success">
              ✓ <strong>Threshold reached!</strong> Your verified earnings meet or exceed the minimum requirement of {ugx(bal.min_cashout_ugx)}. You can cash out below.
            </p>
          ) : (
            <p className="threshold-note pending">
              ⚠️ Minimum cashout is <strong>{ugx(bal.min_cashout_ugx)}</strong>. Once more translations are verified and your balance hits the threshold, withdrawal unlocks.
            </p>
          )}
        </div>
      </div>

      <div className="card balance">
        <p className="label">Ready to cash out (verified)</p>
        <p className="big">{ugx(bal.available_ugx)}</p>
        <p className="muted">
          {hasPending ? "A cash-out is currently pending review and payment."
            : short > 0 ? `Verify ${ugx(short)} more to reach the ${ugx(bal.min_cashout_ugx)} minimum cashout.` : "You can cash out now."}
        </p>

        <div className="cashout-timing-notice">
          <strong>⏱️ Mobile Money Transfer:</strong> Once requested, your verified payout will be transferred to your registered mobile money account within <strong>24 to 48 hours</strong>.
        </div>

        {methods.length > 0 && (
          <label>Send to
            <select value={chosen} onChange={(e) => setChosen(e.target.value)}>
              {methods.map((m) => <option key={m.id} value={m.id}>{NAMES[m.provider]} {m.phone_number} ({m.account_name})</option>)}
            </select>
          </label>
        )}

        <div className="cashout-amount-container">
          <label htmlFor="custom-cashout-input">Amount to withdraw (UGX)</label>
          <div className="amount-input-row">
            <span className="amount-currency-label">UGX</span>
            <input
              id="custom-cashout-input"
              type="number"
              min={bal.min_cashout_ugx}
              max={bal.available_ugx}
              step={1000}
              placeholder={bal.available_ugx > 0 ? String(bal.available_ugx) : "0"}
              value={customAmount}
              onChange={(e) => setCustomAmount(e.target.value)}
              disabled={busy || short > 0 || hasPending}
              className="amount-input"
            />
          </div>

          <div className="amount-presets">
            <button
              type="button"
              className={`chip-btn ${customAmount === String(bal.min_cashout_ugx) ? "active" : ""}`}
              onClick={() => setCustomAmount(String(bal.min_cashout_ugx))}
              disabled={busy || short > 0 || hasPending}
            >
              Min ({ugx(bal.min_cashout_ugx)})
            </button>
            {bal.available_ugx > bal.min_cashout_ugx && (
              <button
                type="button"
                className={`chip-btn ${customAmount === String(Math.floor(bal.available_ugx / 2)) ? "active" : ""}`}
                onClick={() => setCustomAmount(String(Math.floor(bal.available_ugx / 2)))}
                disabled={busy || short > 0 || hasPending}
              >
                50% ({ugx(Math.floor(bal.available_ugx / 2))})
              </button>
            )}
            <button
              type="button"
              className={`chip-btn ${customAmount === "" || customAmount === String(bal.available_ugx) ? "active" : ""}`}
              onClick={() => setCustomAmount(String(bal.available_ugx))}
              disabled={busy || short > 0 || hasPending}
            >
              All / Max ({ugx(bal.available_ugx)})
            </button>
          </div>

          {customAmount.trim() !== "" && !isCustomValid && (
            <p className="cashout-calc-error">
              {withdrawAmount < bal.min_cashout_ugx
                ? `Minimum withdrawal amount is ${ugx(bal.min_cashout_ugx)}.`
                : `Amount cannot exceed your available balance of ${ugx(bal.available_ugx)}.`}
            </p>
          )}

          {isCustomValid && (
            <div className="cashout-calc-summary">
              <span>Remaining balance after cash-out:</span>
              <strong>{ugx(remainingBalance)}</strong>
            </div>
          )}
        </div>

        <button className="primary" disabled={!canCash} onClick={cashOut}>
          Cash out {isCustomValid ? ugx(withdrawAmount) : ugx(bal.available_ugx)}
        </button>
        {methods.length === 0 && <p className="muted">Add a mobile money account below to cash out.</p>}
        {notice && <p className="ok" role="status">{notice}</p>}
        {error && <p className="error" role="alert">{error}</p>}
      </div>

      <dl className="stats profile-stats-grid">
        <div><dt>Verified earnings</dt><dd>{ugx(bal.total_earned_ugx)}</dd></div>
        <div><dt>Pending review</dt><dd>{ugx(pendingReviewUgx)}</dd></div>
        <div><dt>Waiting for payment</dt><dd>{ugx(bal.pending_ugx)}</dd></div>
        <div><dt>Paid to you</dt><dd>{ugx(bal.paid_out_ugx)}</dd></div>
        <div><dt>Translations done</dt><dd>{totalValidated}</dd></div>
        <div><dt>Clinically verified</dt><dd>{verifiedCount}</dd></div>
      </dl>

      {/* Reviewer Qualification & Promotion Ladder */}
      {credentials && (
        <div className="card reviewer-ladder-card" ref={reviewerSectionRef}>
          <div className="review-progress-header">
            <div>
              <h2>Reviewer Qualification &amp; Promotion Ladder</h2>
              <p className="hint">
                Unlock the Reviewer role automatically through verified accuracy or apply directly with a 3-sentence clinical Luganda check.
              </p>
            </div>
            {credentials.role === "reviewer" || credentials.role === "admin" ? (
              <span className="review-badge verified-all">✓ Active {credentials.role}</span>
            ) : credentials.reviewer_ladder.has_pending_application ? (
              <span className="review-badge in-progress">⏳ Application Pending</span>
            ) : credentials.reviewer_ladder.is_eligible ? (
              <span className="review-badge verified-all">✓ Fast-Track Eligible</span>
            ) : (
              <span className="review-badge in-progress">Validator Track</span>
            )}
          </div>

          {credentials.role === "reviewer" || credentials.role === "admin" ? (
            <div className="reviewer-active-summary">
              <p style={{ margin: "0 0 0.5rem" }}>
                Your account has full review privileges. You have clinically verified{" "}
                <strong>{credentials.reviewed_count.toLocaleString("en-UG")}</strong> sentence(s).
              </p>
              <Link to="/review" className="ghost small-btn">Open Review Station →</Link>
            </div>
          ) : (
            <>
              <div className="ladder-metrics-grid">
                <div className="ladder-metric">
                  <div className="progress-label-row">
                    <span>Verified translations</span>
                    <strong>
                      {credentials.reviewer_ladder.current_verified} / {credentials.reviewer_ladder.min_verified}
                    </strong>
                  </div>
                  <div className="progress-bar-bg">
                    <div
                      className={`progress-bar-fill ${
                        credentials.reviewer_ladder.current_verified >= credentials.reviewer_ladder.min_verified ? "forest" : "gold"
                      }`}
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round(
                            (100 * credentials.reviewer_ladder.current_verified) /
                              credentials.reviewer_ladder.min_verified
                          )
                        )}%`,
                      }}
                    />
                  </div>
                </div>
                <div className="ladder-metric">
                  <div className="progress-label-row">
                    <span>Approval accuracy</span>
                    <strong>
                      {credentials.reviewer_ladder.current_accuracy}% / {credentials.reviewer_ladder.min_accuracy}%
                    </strong>
                  </div>
                  <div className="progress-bar-bg">
                    <div
                      className={`progress-bar-fill ${
                        credentials.reviewer_ladder.current_accuracy >= credentials.reviewer_ladder.min_accuracy ? "forest" : "gold"
                      }`}
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round(
                            (100 * credentials.reviewer_ladder.current_accuracy) /
                              credentials.reviewer_ladder.min_accuracy
                          )
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              </div>

              {appSuccess && <p className="ok" role="status">{appSuccess}</p>}
              {appError && <p className="error" role="alert">{appError}</p>}

              {credentials.reviewer_ladder.has_pending_application ? (
                <div className="reviewer-pending-box">
                  <p style={{ margin: "0 0 0.5rem" }}>
                    Your reviewer application is currently under review by the admin desk.
                  </p>
                  <Link
                    to={
                      credentials.reviewer_ladder.pending_ticket_id
                        ? `/inquiries?ticket=${encodeURIComponent(credentials.reviewer_ladder.pending_ticket_id)}`
                        : "/inquiries"
                    }
                    className="ghost small-btn"
                  >
                    Track Application in Inquiries →
                  </Link>
                </div>
              ) : (
                <>
                  <div style={{ marginTop: "0.9rem" }}>
                    <button
                      type="button"
                      className="primary small-btn"
                      onClick={() => {
                        setShowReviewerForm((v) => !v);
                        setAppError("");
                      }}
                    >
                      {showReviewerForm
                        ? "Hide Reviewer Application"
                        : credentials.reviewer_ladder.is_eligible
                        ? "Request Fast-Track Reviewer Upgrade →"
                        : "Apply via 3-Sentence Luganda Check →"}
                    </button>
                  </div>

                  {showReviewerForm && (
                    <form onSubmit={submitReviewerApplication} className="reviewer-apply-form stack">
                      <div className="pathway-toggle-row">
                        <button
                          type="button"
                          className={`chip-btn ${appPathway === "fast_track" ? "active" : ""}`}
                          disabled={!credentials.reviewer_ladder.is_eligible}
                          onClick={() => setAppPathway("fast_track")}
                          title={
                            credentials.reviewer_ladder.is_eligible
                              ? "You meet the fast-track requirements"
                              : `Requires ${credentials.reviewer_ladder.min_verified} verified translations at ${credentials.reviewer_ladder.min_accuracy}%+ accuracy`
                          }
                        >
                          Fast-Track Ladder {credentials.reviewer_ladder.is_eligible ? "✓" : "(Locked)"}
                        </button>
                        <button
                          type="button"
                          className={`chip-btn ${appPathway === "diagnostic_quiz" ? "active" : ""}`}
                          onClick={() => setAppPathway("diagnostic_quiz")}
                        >
                          Direct Diagnostic Check (3 Prompts)
                        </button>
                      </div>

                      <label>
                        Background / Role
                        <select value={appBackground} onChange={(e) => setAppBackground(e.target.value)}>
                          {BACKGROUND_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>{opt}</option>
                          ))}
                        </select>
                      </label>

                      {appPathway === "diagnostic_quiz" && (
                        <div className="diagnostic-questions-list">
                          {REVIEWER_DIAGNOSTIC_PROMPTS.map((prompt, idx) => (
                            <label key={prompt.id} className="diagnostic-item">
                              <span className="diagnostic-label">
                                <strong>{idx + 1}. {prompt.label}:</strong> "{prompt.english}"
                              </span>
                              <textarea
                                required
                                rows={2}
                                value={appAnswers[idx]}
                                onChange={(e) => {
                                  const next = [...appAnswers];
                                  next[idx] = e.target.value;
                                  setAppAnswers(next);
                                }}
                                placeholder="Write the clinically accurate Luganda translation…"
                              />
                            </label>
                          ))}
                        </div>
                      )}

                      <label>
                        Additional notes (optional)
                        <textarea
                          rows={2}
                          value={appNotes}
                          onChange={(e) => setAppNotes(e.target.value)}
                          placeholder="e.g., Hospital rotation, university department, or Luganda dialect background"
                        />
                      </label>

                      <button type="submit" className="primary" disabled={appBusy}>
                        {appBusy ? "Submitting application…" : "Submit Reviewer Application"}
                      </button>
                    </form>
                  )}
                </>
              )}
            </>
          )}
        </div>
      )}

      {/* Verifiable Certificates & Credentials */}
      {credentials && (
        <div className="card credentials-card">
          <div className="review-progress-header">
            <div>
              <h2>Verifiable Certificates &amp; Credentials</h2>
              <p className="hint">
                Every unlocked certificate has a tamper-proof verification link, printable PDF layout, and one-click LinkedIn sharing.
              </p>
            </div>
            <Link to="/verify-cert" className="link" style={{ fontSize: "0.85rem" }}>
              Public Verifier ↗
            </Link>
          </div>

          <div className="cert-tracks-list">
            {credentials.certificates.map((cert) => {
              const verifyUrl = cert.code
                ? `${window.location.origin}/verify-cert/${encodeURIComponent(cert.code)}`
                : "";
              const linkedInUrl = cert.code
                ? `https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name=${encodeURIComponent(
                    cert.title
                  )}&organizationName=${encodeURIComponent(
                    "Ekyama Clinical AI Initiative"
                  )}&certId=${encodeURIComponent(cert.code)}&certUrl=${encodeURIComponent(verifyUrl)}`
                : "";

              return (
                <div key={cert.tier} className={`cert-track-item ${cert.unlocked ? "unlocked" : ""}`}>
                  <div className="cert-track-head">
                    <div>
                      <strong>{cert.title}</strong>
                      <p className="hint" style={{ margin: "0.15rem 0 0" }}>{cert.description}</p>
                    </div>
                    <span className={`review-badge ${cert.unlocked ? "verified-all" : "in-progress"}`}>
                      {cert.unlocked ? "✓ Unlocked" : `${cert.current_count} / ${cert.threshold}`}
                    </span>
                  </div>

                  <div className="progress-bar-bg" style={{ margin: "0.6rem 0" }}>
                    <div
                      className={`progress-bar-fill ${cert.unlocked ? "forest" : "gold"}`}
                      style={{ width: `${cert.progress_pct}%` }}
                    />
                  </div>

                  {cert.unlocked && cert.code ? (
                    <div className="cert-track-actions">
                      <Link to={`/verify-cert/${encodeURIComponent(cert.code)}`} className="primary small-btn">
                        View &amp; Download PDF
                      </Link>
                      <button
                        type="button"
                        className="ghost small-btn"
                        onClick={() => handleCopyCertLink(cert.code!)}
                      >
                        {copiedCertCode === cert.code ? "✓ Link Copied" : "Copy Verify Link"}
                      </button>
                      <a
                        href={linkedInUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ghost small-btn"
                      >
                        Add to LinkedIn ↗
                      </a>
                    </div>
                  ) : (
                    <p className="hint" style={{ margin: 0, fontSize: "0.82rem" }}>
                      {Math.max(0, cert.threshold - cert.current_count)} more{" "}
                      {cert.tier === "validator" ? "verified translations" : "completed reviews"} to unlock this certificate.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <h2>Mobile money accounts</h2>
      <ul className="list">
        {methods.map((m) => (
          <li key={m.id} className="card row">
            <div><strong>{NAMES[m.provider]}</strong> {m.phone_number}<br /><span className="muted">Registered name: {m.account_name}</span></div>
            <button className="link" disabled={busy} onClick={() => run(() => api(`/me/payment-methods/${m.id}`, { method: "DELETE" }))}>Remove</button>
          </li>
        ))}
      </ul>
      <form onSubmit={addMethod} className="card stack">
        <label>Network
          <select value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value as Provider })}>
            <option value="mtn">MTN MoMo</option><option value="airtel">Airtel Money</option>
          </select>
        </label>
        <label>Mobile money number<input inputMode="tel" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="0772 123456" /></label>
        <label>Name registered on that number
          <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <span className="hint">Use the name the network shows, even if it differs from your own.</span>
        </label>
        <button className="ghost" disabled={busy}>Add account</button>
      </form>

      <h2>Cash-out history</h2>
      {payouts.length === 0 ? <p className="muted">No cash-outs yet.</p> : (
        <ul className="list">
          {payouts.map((p) => (
            <li key={p.id} className="card row" style={{ alignItems: "flex-start" }}>
              <div>
                <strong>{ugx(p.amount_ugx)}</strong> to {NAMES[p.provider]} {p.phone_number}<br />
                <span className="muted">{new Date(p.requested_at).toLocaleDateString("en-UG", { day: "numeric", month: "short", year: "numeric" })}</span>
                {p.status === "pending" && (
                  <div className="hint" style={{ color: "var(--forest)", marginTop: "0.25rem", fontSize: "0.82rem" }}>
                    ⏳ Under clinical review. Sent within 24–48 hours upon successful verification.
                  </div>
                )}
                <div style={{ marginTop: "0.4rem" }}>
                  <Link
                    to={`/inquiries?category=payout_issue&payout_id=${encodeURIComponent(p.id)}`}
                    className="payout-inquiry-link"
                    title="Need help or have an issue regarding this payout?"
                  >
                    💬 Inquire about this payout
                  </Link>
                </div>
              </div>
              <span className={`tag ${p.status}`}>{STATUS[p.status]}</span>
            </li>
          ))}
        </ul>
      )}

    </section>
  );
}
