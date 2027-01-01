import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { publicApi, ugx, type PublicStats } from "../api";
import { useAuth } from "../auth";

type DemoCase = {
  id: string;
  label: string;
  badge: string;
  english: string;
  flawedAi: string;
  reference: string;
  rewardRange: string;
  clinicalNote: string;
};

const DEMO_CASES: DemoCase[] = [
  {
    id: "seizures",
    label: "Pediatric Seizures",
    badge: "Emergency Triage",
    english: "Has the child had convulsive seizures or vomited everything they drink?",
    flawedAi: "Omwana alina okusimbibwa oba okusesema byonna by'anywa?",
    reference: "Omwana abaddemu ensimbu oba okusesema buli ky'anywa?",
    rewardRange: "UGX 250–350",
    clinicalNote: "'Ensimbu' clearly flags acute seizures, whereas 'okusimbibwa' obscures neurological distress in triage.",
  },
  {
    id: "chest-pain",
    label: "Chest Pain",
    badge: "Cardiology",
    english: "Do you experience sharp, stabbing pain in your chest when inhaling deeply?",
    flawedAi: "Ono wulira obulumi obusala mu kifuba ng'ossaamu omukka omungi?",
    reference: "Owulira obulumi obusala ng'obw'ekiso mu kifuba ng'ossaamu omukka ogw'amaanyi?",
    rewardRange: "UGX 350",
    clinicalNote: "Capturing 'ng'obw'ekiso' (knife-like) differentiates pleurisy or cardiac pain from general discomfort.",
  },
  {
    id: "dosage",
    label: "Medication Dosage",
    badge: "Pharmacy",
    english: "Take one tablet three times a day after eating food, and drink plenty of water.",
    flawedAi: "Twala empeewo emu emirundi esatu olunaku nga tolya, onywe amazzi.",
    reference: "Mira empeke emu emirundi esatu olunaku oluvannyuma lw'okulya, era onywe amazzi mangi.",
    rewardRange: "UGX 250",
    clinicalNote: "The flawed AI wrote 'ng'otolya' (without eating) and 'empeewo' (cold wind) instead of 'empeke' (tablet) after meals.",
  },
];

export default function Landing() {
  const { user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Live public transparency metrics
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsUnavailable, setStatsUnavailable] = useState(false);

  // Zero-signup interactive demo state
  const [demoIdx, setDemoIdx] = useState(0);
  const [demoInput, setDemoInput] = useState("");
  const [demoError, setDemoError] = useState("");
  const [demoChecked, setDemoChecked] = useState(false);

  const activeDemo = DEMO_CASES[demoIdx];

  useEffect(() => {
    let cancelled = false;
    setStatsLoading(true);
    publicApi<PublicStats>("/public/stats")
      .then((data) => {
        if (!cancelled) {
          setStats(data);
          setStatsUnavailable(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setStatsUnavailable(true);
        }
      })
      .finally(() => {
        if (!cancelled) setStatsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const selectDemoCase = (idx: number) => {
    setDemoIdx(idx);
    setDemoInput("");
    setDemoError("");
    setDemoChecked(false);
  };

  const checkDemoTranslation = () => {
    const trimmed = demoInput.trim();
    if (!trimmed) {
      setDemoError("Type your improved Luganda translation before checking.");
      return;
    }
    if (trimmed.toLowerCase() === activeDemo.flawedAi.trim().toLowerCase()) {
      setDemoError("That matches the flawed AI draft — try editing at least the incorrect clinical term.");
      return;
    }
    setDemoError("");
    setDemoChecked(true);
  };

  const reviewerTarget = user ? "/profile?apply_reviewer=1" : "/login?mode=register&intent=reviewer";
  const portalTarget = user
    ? user.role === "admin"
      ? "/admin"
      : user.role === "reviewer"
      ? "/review"
      : "/work"
    : "/login?mode=register";

  const minCashout = stats?.min_cashout_ugx ?? 5000;

  return (
    <div className="landing-page">
      {/* Navigation Header */}
      <header className="landing-nav">
        <div className="landing-nav-container">
          <Link to="/" className="landing-brand" onClick={() => setMobileMenuOpen(false)}>
            <span className="brand-leaf">🌿</span>
            <span className="brand-name">Ekyama</span>
            <span className="brand-tag">Uganda Clinical AI</span>
          </Link>

          {/* Desktop Anchor Links */}
          <nav className="landing-links desktop-only">
            <a href="#transparency">Live Proof</a>
            <a href="#try-demo">Try It</a>
            <a href="#become-reviewer">Reviewers</a>
            <a href="#faq">FAQ</a>
          </nav>

          {/* Desktop Actions & Mobile Toggle */}
          <div className="landing-auth-actions">
            <div className="landing-desktop-auth desktop-only">
              {user ? (
                <Link to={portalTarget} className="primary landing-btn">
                  Go to Portal →
                </Link>
              ) : (
                <>
                  <Link to="/login" className="ghost landing-login-btn">
                    Sign In
                  </Link>
                  <Link to="/login?mode=register" className="primary landing-btn">
                    Join the Mission
                  </Link>
                </>
              )}
            </div>

            {/* Mobile Hamburger Toggle Button */}
            <button
              type="button"
              className={`mobile-menu-toggle ${mobileMenuOpen ? "open" : ""}`}
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileMenuOpen}
            >
              <span className="hamburger-icon">
                <span className="line"></span>
                <span className="line"></span>
                <span className="line"></span>
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Drawer */}
        {mobileMenuOpen && (
          <div className="landing-mobile-drawer">
            <nav className="mobile-nav-links">
              <a href="#transparency" onClick={() => setMobileMenuOpen(false)}>
                <span className="nav-icon">📊</span>
                <div className="nav-text">
                  <strong>Live Proof</strong>
                  <small>Dataset progress & verified MoMo ledger</small>
                </div>
              </a>
              <a href="#try-demo" onClick={() => setMobileMenuOpen(false)}>
                <span className="nav-icon">✍️</span>
                <div className="nav-text">
                  <strong>Try It</strong>
                  <small>Fix 1 clinical sentence without signing up</small>
                </div>
              </a>
              <a href="#become-reviewer" onClick={() => setMobileMenuOpen(false)}>
                <span className="nav-icon">🩺</span>
                <div className="nav-text">
                  <strong>Reviewers</strong>
                  <small>Qualify & unlock a verifiable certificate</small>
                </div>
              </a>
              <a href="#faq" onClick={() => setMobileMenuOpen(false)}>
                <span className="nav-icon">❓</span>
                <div className="nav-text">
                  <strong>FAQ</strong>
                  <small>How payouts, privacy & review work</small>
                </div>
              </a>
            </nav>

            <div className="mobile-drawer-auth">
              {user ? (
                <Link
                  to={portalTarget}
                  className="primary mobile-action-btn"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Go to Portal Dashboard →
                </Link>
              ) : (
                <>
                  <Link
                    to="/login?mode=register"
                    className="primary mobile-action-btn"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    Join the Mission (Create Account) →
                  </Link>
                  <Link
                    to="/login"
                    className="ghost mobile-action-btn"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    Sign In to Existing Account
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Backdrop overlay when mobile menu is open */}
      {mobileMenuOpen && (
        <div className="mobile-drawer-backdrop" onClick={() => setMobileMenuOpen(false)} />
      )}

      {/* Hero Section */}
      <section className="landing-hero" id="mission">
        <div className="hero-content">
          <div className="hero-badge">
            <span className="pulse-dot"></span>
            HUMANITARIAN HEALTHCARE INITIATIVE • UGANDA
          </div>
          <h1 className="hero-title">
            Words That Heal: Teaching AI to Speak Luganda in Ugandan Hospitals
          </h1>
          <p className="hero-subtitle">
            A single mistranslation in an emergency triage room or maternity ward can cost a patient their life.
            Help us correct clinical translations from English to Luganda, earn transparent MTN &amp; Airtel MoMo stipends,
            and unlock a verifiable Clinical AI Contributor Certificate.
          </p>

          <div className="hero-cta-group">
            {user ? (
              <Link to={portalTarget} className="primary hero-primary-btn">
                Continue in Portal →
              </Link>
            ) : (
              <Link to="/login?mode=register" className="primary hero-primary-btn">
                Start Validating Sentences →
              </Link>
            )}
            <a href="#become-reviewer" className="ghost hero-secondary-btn">
              Apply as Reviewer →
            </a>
          </div>

          <div className="hero-stats-grid">
            <div className="stat-card">
              <span className="stat-number">
                {stats ? `${stats.total_sentences.toLocaleString("en-UG")}` : "16,000+"}
              </span>
              <span className="stat-label">Clinical Dialogues</span>
            </div>
            <div className="stat-card">
              <span className="stat-number">100%</span>
              <span className="stat-label">Reviewed by Qualified Reviewers</span>
            </div>
            <div className="stat-card">
              <span className="stat-number">24–48h</span>
              <span className="stat-label">Verified MTN &amp; Airtel MoMo</span>
            </div>
          </div>
        </div>
      </section>

      {/* Live Public Transparency & Payout Proof Section */}
      <section className="transparency-section" id="transparency">
        <div className="section-container">
          <div className="section-heading-center">
            <span className="section-tag">LIVE PUBLIC TRANSPARENCY</span>
            <h2>Real Progress &amp; Anonymized Payout Ledger</h2>
            <p className="section-desc">
              Every figure below is pulled live from the database with personal details masked. No WhatsApp screenshots required to verify that Ekyama is active and paying contributors.
            </p>
          </div>

          {statsLoading ? (
            <div className="transparency-card loading-box">
              <p className="muted" style={{ margin: 0 }}>Loading live platform metrics…</p>
            </div>
          ) : statsUnavailable || !stats ? (
            <div className="transparency-card loading-box">
              <p className="muted" style={{ margin: 0 }}>
                Live metrics are temporarily unavailable. Every verified translation earns UGX 250–500 toward the public 10,000-sentence clinical dataset target.
              </p>
            </div>
          ) : (
            <div className="transparency-grid">
              <div className="transparency-card">
                <div className="transparency-card-head">
                  <h3>Dataset Progress ({stats.total_sentences.toLocaleString("en-UG")} Sentences)</h3>
                  <span className="transparency-pill">{stats.verified_percentage}% Verified</span>
                </div>

                <div className="progress-label-row" style={{ marginBottom: "0.4rem" }}>
                  <span>
                    <strong>{stats.verified_sentences.toLocaleString("en-UG")}</strong> clinician-verified ({stats.verified_percentage}%)
                  </span>
                  <span className="hint">
                    {stats.validated_sentences.toLocaleString("en-UG")} submitted ({stats.validated_percentage}%)
                  </span>
                </div>

                <div className="progress-bar-bg transparency-bar-bg" aria-label="Dataset verification progress">
                  <div
                    className="transparency-bar-submitted"
                    style={{
                      width: `${Math.min(100, stats.validated_percentage)}%`,
                      minWidth: stats.validated_sentences > 0 ? "6px" : "0",
                    }}
                  />
                  <div
                    className="transparency-bar-verified"
                    style={{
                      width: `${Math.min(100, stats.verified_percentage)}%`,
                      minWidth: stats.verified_sentences > 0 ? "6px" : "0",
                    }}
                  />
                </div>
                <div className="transparency-legend">
                  <span><i className="legend-dot verified" />Verified ({stats.verified_percentage}%)</span>
                  <span><i className="legend-dot submitted" />Awaiting Review ({Math.max(0, stats.validated_sentences - stats.verified_sentences).toLocaleString("en-UG")})</span>
                </div>

                <div className="transparency-kpis">
                  <div className="kpi-mini" title="Distinct active users who have translated or reviewed at least 1 sentence">
                    <span className="kpi-mini-val">{stats.contributors_count.toLocaleString("en-UG")}</span>
                    <span className="kpi-mini-label">Active Contributors</span>
                  </div>
                  <div className="kpi-mini">
                    <span className="kpi-mini-val">{stats.reviewers_count.toLocaleString("en-UG")}</span>
                    <span className="kpi-mini-label">Reviewers</span>
                  </div>
                  <div className="kpi-mini">
                    <span className="kpi-mini-val">{ugx(stats.total_paid_ugx)}</span>
                    <span className="kpi-mini-label">Paid via MoMo</span>
                  </div>
                  <div className="kpi-mini">
                    <span className="kpi-mini-val">{ugx(stats.min_cashout_ugx)}</span>
                    <span className="kpi-mini-label">Min Cash-Out</span>
                  </div>
                </div>
              </div>

              <div className="transparency-card">
                <div className="transparency-card-head">
                  <h3>Recent Verified Payouts</h3>
                  <span className="hint">{stats.completed_payouts_count.toLocaleString("en-UG")} completed</span>
                </div>

                {stats.recent_payouts.length === 0 ? (
                  <div className="ledger-empty">
                    <p>
                      <strong>Be among the first paid contributors.</strong> No completed payouts have been posted yet in this cycle—as soon as a payout is sent via MTN MoMo or Airtel Money, an anonymized entry appears here automatically.
                    </p>
                  </div>
                ) : (
                  <ul className="payout-ledger">
                    {stats.recent_payouts.map((item, idx) => (
                      <li key={`${item.paid_at}-${idx}`} className="payout-ledger-row">
                        <div className="payout-ledger-main">
                          <strong>{item.masked_name}</strong>
                          <span className="hint">
                            {item.provider === "mtn" ? "MTN MoMo" : "Airtel Money"}
                            {item.masked_reference ? ` • Ref ${item.masked_reference}` : " • Verified"}
                          </span>
                        </div>
                        <div className="payout-ledger-right">
                          <span className="payout-ledger-amt">{ugx(item.amount_ugx)}</span>
                          <span className="hint">
                            {new Date(item.paid_at).toLocaleDateString("en-UG", {
                              day: "numeric",
                              month: "short",
                            })}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="hint" style={{ margin: "0.75rem 0 0", fontSize: "0.78rem" }}>
                  Privacy guarantee: names and transaction IDs are permanently masked. Phone numbers and emails are never exposed publicly.
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Interactive Zero-Signup Demo Sandbox */}
      <section className="try-demo-section" id="try-demo">
        <div className="section-container">
          <div className="section-heading-center">
            <span className="section-tag">NO SIGNUP REQUIRED</span>
            <h2>Try Fixing 1 Clinical Sentence Right Now</h2>
            <p className="section-desc">
              See how the validation portal feels before creating an account. Pick a real medical prompt, correct the flawed AI Luganda draft, and compare with a clinician-verified translation.
            </p>
          </div>

          <div className="try-demo-card">
            <div className="demo-tabs" role="tablist" aria-label="Sample clinical prompts">
              {DEMO_CASES.map((c, idx) => (
                <button
                  key={c.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === demoIdx}
                  className={`demo-tab-btn ${idx === demoIdx ? "active" : ""}`}
                  onClick={() => selectDemoCase(idx)}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="demo-body">
              <div className="demo-meta-row">
                <span className="case-badge emergency">{activeDemo.badge}</span>
                <span className="demo-reward-chip">Est. Reward: {activeDemo.rewardRange}</span>
              </div>

              <div className="demo-prompt-block">
                <label>English Clinical Source</label>
                <p className="english-prompt">"{activeDemo.english}"</p>
              </div>

              <div className="comparison-box flawed" style={{ marginBottom: "1rem" }}>
                <span className="status-label error">Flawed Machine AI Draft</span>
                <p style={{ margin: 0 }}>{activeDemo.flawedAi}</p>
              </div>

              <label htmlFor="demo-luganda-input" className="demo-input-label">
                Your Corrected Luganda Translation
                <textarea
                  id="demo-luganda-input"
                  rows={3}
                  value={demoInput}
                  onChange={(e) => {
                    setDemoInput(e.target.value);
                    if (demoError) setDemoError("");
                  }}
                  placeholder="Type how a doctor or patient in Uganda would accurately say this in Luganda…"
                />
              </label>

              {demoError && (
                <p className="error" role="alert" style={{ marginTop: "0.5rem" }}>
                  {demoError}
                </p>
              )}

              <div className="demo-actions">
                <button type="button" className="primary" onClick={checkDemoTranslation}>
                  Check My Translation
                </button>
                <button
                  type="button"
                  className="ghost"
                  onClick={() => setDemoInput(activeDemo.flawedAi)}
                >
                  Load AI Draft to Edit
                </button>
              </div>

              {demoChecked && (
                <div className="demo-feedback-box" role="status">
                  <div className="demo-feedback-head">
                    <strong>Nice work!</strong>
                    <span>On the live portal, this task earns {activeDemo.rewardRange} once verified.</span>
                  </div>
                  <div className="comparison-box verified" style={{ marginTop: "0.75rem" }}>
                    <span className="status-label success">✓ Clinician-Verified Reference</span>
                    <p style={{ margin: "0 0 0.35rem" }}>{activeDemo.reference}</p>
                    <span className="flaw-note">{activeDemo.clinicalNote}</span>
                  </div>
                  <div className="demo-feedback-cta">
                    <Link to="/login?mode=register" className="primary">
                      Create Free Account to Start Earning →
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Become a Reviewer Section */}
      <section className="reviewer-track-section" id="become-reviewer">
        <div className="section-container">
          <div className="section-heading-center">
            <span className="section-tag">CLINICAL &amp; LINGUISTIC REVIEWERS</span>
            <h2>Verify Translations &amp; Earn a Verifiable AI Certificate</h2>
            <p className="section-desc">
              Medical students, nurses, clinicians, and fluent Luganda linguists can qualify self-serve inside the portal—no personal WhatsApp interviews required.
            </p>
          </div>

          <div className="reviewer-pathways-grid">
            <div className="pathway-card">
              <div className="pathway-step">Pathway 1 • Direct</div>
              <h3>3-Sentence Clinical Diagnostic Check</h3>
              <p>
                Create an account and complete 3 short English-to-Luganda medical translations right inside your Profile page. Applications go straight to the admin review desk and are tracked in Inquiries.
              </p>
              <ul className="pathway-list">
                <li>Ideal for MBChB, Nursing, Pharmacy &amp; Linguistics students</li>
                <li>Zero phone calls, zero WhatsApp DMs required</li>
                <li>Track approval status directly in the app</li>
              </ul>
            </div>

            <div className="pathway-card highlight">
              <div className="pathway-step">Pathway 2 • Automatic Ladder</div>
              <h3>Validator → Reviewer Fast-Track</h3>
              <p>
                Start validating sentences right away. Once you reach <strong>30 clinician-verified translations</strong> with <strong>≥90% accuracy</strong>, you unlock instant fast-track reviewer eligibility.
              </p>
              <ul className="pathway-list">
                <li><strong>50 verified translations:</strong> Validator Certificate (PDF + verify URL)</li>
                <li><strong>100 completed reviews:</strong> Clinical Reviewer Certificate + LinkedIn badge</li>
                <li>Top contributors are credited on the open dataset release</li>
              </ul>
            </div>
          </div>

          <div className="reviewer-cta-row">
            <Link to={reviewerTarget} className="primary hero-primary-btn">
              Apply as Reviewer →
            </Link>
            <Link to="/verify-cert" className="ghost hero-secondary-btn">
              Verify an Existing Certificate
            </Link>
          </div>
        </div>
      </section>

      {/* Humanitarian Section: Why Your Voice Matters */}
      <section className="humanitarian-section" id="humanitarian">
        <div className="section-container">
          <div className="humanitarian-banner">
            <div className="heart-icon">❤️</div>
            <div>
              <span className="banner-subtitle">A Token of Appreciation, A Lifetime of Impact</span>
              <h2>Beyond the Stipend: The Life You Save Today</h2>
            </div>
          </div>

          <div className="humanitarian-content-grid">
            <div className="humanitarian-narrative">
              <p className="lead-paragraph">
                Each verified sentence pays a transparent stipend of <strong>UGX 250 to 500</strong> via MTN MoMo or Airtel Money
                to cover your data and time while building Uganda's open clinical AI translation resource.
              </p>
              <p>
                <strong>The true impact is far bigger:</strong> In clinics and referral hospitals across Uganda,
                over 80% of patients express their symptoms and medical history in Luganda, yet clinical records and diagnostic software operate mostly in English.
              </p>
              <p>
                When a mother rushes a convulsing toddler into emergency triage at 2:00 AM, confusion between <em>"okusimbibwa"</em> and
                <em>"ensimbu"</em> can delay treatment by hours. When an elderly patient describes chest tightness, missing
                the nuance of <em>"obulumi obusala"</em> can mask a cardiac emergency.
              </p>
              <div className="quote-box">
                <blockquote>
                  "You are not just typing words into a website. You are teaching an AI physician to understand the heartbeat of our people."
                </blockquote>
                <cite>— Ekyama Clinical Triage Initiative</cite>
              </div>
            </div>

            <div className="humanitarian-cards">
              <div className="cause-card">
                <div className="cause-icon">🤱</div>
                <h3>Maternal &amp; Infant Safety</h3>
                <p>
                  Prevent fatal delays in labor wards by ensuring symptoms like acute abdominal cramping and postpartum hemorrhage are instantly understood.
                </p>
              </div>

              <div className="cause-card">
                <div className="cause-icon">🏥</div>
                <h3>Rural Clinic Support</h3>
                <p>
                  Equip Village Health Teams (VHTs) and community nurses with an AI translator that speaks fluent, respectful, and culturally accurate Luganda.
                </p>
              </div>

              <div className="cause-card">
                <div className="cause-icon">💊</div>
                <h3>Prescription &amp; Dosage Precision</h3>
                <p>
                  Eliminate medication errors by accurately translating dosage instructions for hypertension, diabetes, and malaria regimens.
                </p>
              </div>

              <div className="cause-card">
                <div className="cause-icon">🇺🇬</div>
                <h3>Preserving Luganda in AI</h3>
                <p>
                  Ensure Luganda is represented accurately as artificial intelligence transforms global healthcare.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Real Clinical Examples */}
      <section className="examples-section" id="clinical-examples">
        <div className="section-container">
          <div className="section-heading-center">
            <span className="section-tag">REAL CLINICAL EVIDENCE</span>
            <h2>How Machine Translation Fails — And How You Fix It</h2>
            <p className="section-desc">
              Standard AI translation models hallucinate or pick the wrong clinical meanings. Look at these real examples from our dataset:
            </p>
          </div>

          <div className="clinical-cards-grid">
            <div className="clinical-card">
              <div className="clinical-card-header">
                <span className="case-badge emergency">Pediatric Emergency</span>
                <span className="case-id">Sentence #104</span>
              </div>
              <div className="clinical-field">
                <label>English Clinical Prompt</label>
                <p className="english-prompt">"Has the child had convulsive seizures or vomited everything they drink?"</p>
              </div>
              <div className="clinical-comparison">
                <div className="comparison-box flawed">
                  <span className="status-label error">❌ Flawed Machine AI Attempt</span>
                  <p>"Omwana alina okusimbibwa oba okusesema byonna by'anywa?"</p>
                  <span className="flaw-note">Dangerous: Confuses convulsions with 'okusimbibwa', obscuring neurological distress.</span>
                </div>
                <div className="comparison-box verified">
                  <span className="status-label success">✓ Your Corrected Translation</span>
                  <p>"Omwana abaddemu ensimbu oba okusesema buli ky'anywa?"</p>
                  <span className="flaw-note">Accurate: Immediately alerts the medical officer to acute cerebral malaria or meningitis.</span>
                </div>
              </div>
            </div>

            <div className="clinical-card">
              <div className="clinical-card-header">
                <span className="case-badge cardiology">Cardiology &amp; Triage</span>
                <span className="case-id">Sentence #101</span>
              </div>
              <div className="clinical-field">
                <label>English Clinical Prompt</label>
                <p className="english-prompt">"Do you experience sharp, stabbing pain in your chest when inhaling deeply?"</p>
              </div>
              <div className="clinical-field comparison">
                <div className="comparison-box flawed">
                  <span className="status-label error">❌ Flawed Machine AI Attempt</span>
                  <p>"Ono wulira obulumi obusala mu kifuba ng'ossaamu omukka omungi?"</p>
                  <span className="flaw-note">Inaccurate: Fails to capture the stabbing, knife-like quality critical for pleurisy triage.</span>
                </div>
                <div className="comparison-box verified">
                  <span className="status-label success">✓ Your Corrected Translation</span>
                  <p>"Owulira obulumi obusala ng'obw'ekiso mu kifuba ng'ossaamu omukka ogw'amaanyi?"</p>
                  <span className="flaw-note">Accurate: Culturally and clinically exact phrasing recognized by patients across Buganda.</span>
                </div>
              </div>
            </div>

            <div className="clinical-card">
              <div className="clinical-card-header">
                <span className="case-badge obstetrics">Maternal Health</span>
                <span className="case-id">Sentence #102</span>
              </div>
              <div className="clinical-field">
                <label>English Clinical Prompt</label>
                <p className="english-prompt">"Have you noticed any dark blood clots in your stool over the past three days?"</p>
              </div>
              <div className="clinical-field comparison">
                <div className="comparison-box flawed">
                  <span className="status-label error">❌ Flawed Machine AI Attempt</span>
                  <p>"Olabyeko omusaayi omukwafu mu bubi bwo mu nnaku essatu eziyise?"</p>
                  <span className="flaw-note">Crude: Uses insensitive wording that causes embarrassment and clinical miscommunication.</span>
                </div>
                <div className="comparison-box verified">
                  <span className="status-label success">✓ Your Corrected Translation</span>
                  <p>"Olabyeko ebitole by'omusaayi omukwafu omuddugavu mu bulyo bwo mu nnaku essatu eziyise?"</p>
                  <span className="flaw-note">Respectful &amp; Precise: Clarifies gastrointestinal bleeding while respecting patient dignity.</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="how-it-works-section" id="how-it-works">
        <div className="section-container">
          <div className="section-heading-center">
            <span className="section-tag">SIMPLE WORKFLOW</span>
            <h2>How You Participate in 3 Steps</h2>
            <p className="section-desc">
              All you need is fluency in English and Luganda—no medical degree required to start validating.
            </p>
          </div>

          <div className="steps-grid">
            <div className="step-card">
              <div className="step-number">1</div>
              <h3>Claim a Sentence</h3>
              <p>
                Log in and receive a clinical prompt (short, standard, or long). You have 15 minutes to submit your translation.
              </p>
            </div>

            <div className="step-card">
              <div className="step-number">2</div>
              <h3>Translate into Natural Luganda</h3>
              <p>
                Write natural, medically accurate Luganda that respects patient dignity and preserves exact symptoms and dosages.
              </p>
            </div>

            <div className="step-card">
              <div className="step-number">3</div>
              <h3>Verified, Certified &amp; Paid</h3>
              <p>
                Once clinically verified by a reviewer, your stipend unlocks for MTN or Airtel MoMo cash-out and counts toward your verifiable certificate.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Faceless Trust & Payout FAQ */}
      <section className="faq-section" id="faq">
        <div className="section-container">
          <div className="section-heading-center">
            <span className="section-tag">TRANSPARENCY FAQ</span>
            <h2>Common Questions</h2>
            <p className="section-desc">
              Straightforward answers about payouts, verification, privacy, and support.
            </p>
          </div>

          <div className="faq-list">
            <details className="faq-item" open>
              <summary>How do I know payouts are real and legitimate?</summary>
              <p>
                Every translation you submit is tracked in your Profile alongside its clinical verification status. Once verified by a reviewer, it moves immediately into your ready cash-out balance. Completed MTN MoMo and Airtel Money transfers are automatically recorded in the anonymized Public Payout Ledger above with masked transaction reference endings.
              </p>
            </details>

            <details className="faq-item">
              <summary>How much can I earn and what is the minimum cash-out?</summary>
              <p>
                Verified sentences pay between <strong>UGX 250 and UGX 500</strong> depending on length and clinical complexity (short/standard easy/medium: UGX 250, hard medium: UGX 350, hard long: UGX 500). The minimum cash-out is currently <strong>{ugx(minCashout)}</strong>, transferred to your registered MTN MoMo or Airtel Money number within 24–48 hours of requesting withdrawal.
              </p>
            </details>

            <details className="faq-item">
              <summary>Do I need to join a WhatsApp group or share my personal contact?</summary>
              <p>
                No. Ekyama is built to work completely inside the portal without WhatsApp groups or personal DMs. If you have a question about a payout, review dispute, clinical term, or role upgrade, open a private ticket on the built-in <strong>Inquiries</strong> page.
              </p>
            </details>

            <details className="faq-item">
              <summary>How do reviewer upgrades and verifiable certificates work?</summary>
              <p>
                Validators unlock a signed, publicly verifiable <strong>Validator Certificate</strong> at 50 verified translations. Reviewers unlock a <strong>Clinical AI Reviewer Certificate</strong> at 100 completed reviews. Every certificate includes a cryptographic ID anyone can verify on <Link to="/verify-cert" className="link">/verify-cert</Link>, printable PDF formatting, and one-click Add to LinkedIn. You can apply to become a reviewer either via the 3-sentence diagnostic check or automatically after 30 verified translations at ≥90% accuracy.
              </p>
            </details>
          </div>
        </div>
      </section>

      {/* Community Call to Action */}
      <section className="landing-cta-banner">
        <div className="cta-container">
          <h2>Ready to Lend Your Words to Save Lives?</h2>
          <p>
            Join bilingual Ugandans giving healthcare a voice that every mother, child, and patient can understand.
            15 minutes of your day can make all the difference in a hospital ward tomorrow.
          </p>
          <div className="cta-buttons-row">
            {user ? (
              <Link to={portalTarget} className="primary cta-btn">
                Go to Portal Dashboard →
              </Link>
            ) : (
              <>
                <Link to="/login?mode=register" className="primary cta-btn">
                  Create Validator Account →
                </Link>
                <Link to="/login?mode=register&intent=reviewer" className="ghost cta-secondary-btn">
                  Apply as Reviewer →
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="landing-footer">
        <div className="footer-container">
          <div className="footer-left">
            <span className="footer-logo">🌿 Ekyama</span>
            <p className="hint">
              Crowdsourced English-to-Luganda Clinical Translation Validation Platform.
              Dedicated to clinical safety, health equity, and linguistic heritage across Uganda.
            </p>
          </div>
          <div className="footer-right">
            <div className="footer-links">
              <Link to="/login">Sign In</Link>
              <Link to="/login?mode=register">Join as Validator</Link>
              <Link to="/login?mode=register&intent=reviewer">Apply as Reviewer</Link>
              <Link to="/verify-cert">Verify a Certificate</Link>
              <Link to="/reset-password">Reset Password</Link>
            </div>
            <p className="hint copyright">© 2026 Ekyama Health Initiative. Open healthcare translation project.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
