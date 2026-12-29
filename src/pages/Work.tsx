import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, post, ugx, type LengthTier, type Sentence } from "../api";
import { AiHintTooltip } from "../components/AiHintTooltip";

const CLAIM_SECONDS = 15 * 60; // 15-minute claim lease

type TierFilter = LengthTier | "all";

export default function Work() {
  const [s, setS] = useState<Sentence | null>(null);
  const [text, setText] = useState("");
  const [state, setState] = useState<"loading" | "ready" | "empty" | "saving">("loading");
  const [error, setError] = useState("");
  const [session, setSession] = useState({ count: 0, earned: 0 });
  const [flash, setFlash] = useState("");
  const [timeLeft, setTimeLeft] = useState(CLAIM_SECONDS);
  const [tier, setTier] = useState<TierFilter>(() => {
    const saved = localStorage.getItem("preferred_length_tier");
    return (saved === "short" || saved === "medium" || saved === "long") ? saved : "all";
  });

  const fetchNextSentence = useCallback(async (targetTier: TierFilter) => {
    setState("loading");
    setError("");
    try {
      const query = targetTier !== "all" ? `?tier=${targetTier}` : "";
      const n = await api<Sentence | undefined>(`/work/next${query}`);
      if (!n) {
        setS(null);
        setState("empty");
        return;
      }
      setS(n);
      setText("");
      setTimeLeft(CLAIM_SECONDS);
      setState("ready");
    } catch (e) {
      setError((e as Error).message);
      setState("empty");
    }
  }, []);

  const next = useCallback(() => {
    return fetchNextSentence(tier);
  }, [fetchNextSentence, tier]);

  const handleTierSelect = (newTier: TierFilter) => {
    if (newTier === tier) return;
    if (text.trim() && !window.confirm("Switching task size will discard your current unsaved translation draft. Continue?")) {
      return;
    }
    setTier(newTier);
    localStorage.setItem("preferred_length_tier", newTier);
    fetchNextSentence(newTier);
  };

  useEffect(() => {
    fetchNextSentence(tier);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Claim countdown timer
  useEffect(() => {
    if (state !== "ready" || !s) return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setError("Your 15-minute claim window has expired. Someone else may claim this sentence.");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [state, s]);

  const submit = async () => {
    if (!s || !text.trim()) {
      setError("The translation can't be empty.");
      return;
    }

    setState("saving");
    setError("");
    try {
      const r = await post<{ reward_ugx: number }>(`/work/${s.id}/submit`, {
        clean_lug: text.trim(),
        confirmed_unchanged: true,
      });
      setSession((x) => ({ count: x.count + 1, earned: x.earned + r.reward_ugx }));
      setFlash(`Saved! Submitted for clinical review (${ugx(r.reward_ugx)} will be credited upon verification).`);
      await next();
    } catch (e) {
      setError((e as Error).message);
      setState("ready");
    }
  };

  const skip = async () => {
    if (s) {
      await post(`/work/${s.id}/skip`).catch(() => {});
      next();
    }
  };

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const sec = secs % 60;
    return `${m}:${sec < 10 ? "0" : ""}${sec}`;
  };

  return (
    <section className="work">
      <div className="medical-note">
        <strong>Medical Quality Notice:</strong> This dataset trains AI translators used in hospital clinics. Accuracy is critical for diagnosis and patient safety. Verify medical symptoms, dosage terms, and clinical intent.
      </div>

      <p className="session" aria-live="polite">
        {flash || "Read the clinical source sentence, provide the Luganda translation, then save."}
        {session.count > 0 && <span className="muted"> This session: {session.count} submitted ({ugx(session.earned)} queued for review)</span>}
      </p>

      <div className="tier-filter-bar" role="toolbar" aria-label="Task size / mood selector">
        <span className="tier-filter-label">Mood / Task Size:</span>
        <div className="tier-filter-buttons">
          <button
            type="button"
            className={`tier-btn ${tier === "all" ? "active" : ""}`}
            onClick={() => handleTierSelect("all")}
            title="Default: Serves highest priority clinical tasks regardless of length"
          >
            🌟 All Tasks
          </button>
          <button
            type="button"
            className={`tier-btn ${tier === "short" ? "active" : ""}`}
            onClick={() => handleTierSelect("short")}
            title="Quick tasks up to 30 words – UGX 250"
          >
            ⚡ Short (≤30w)
          </button>
          <button
            type="button"
            className={`tier-btn ${tier === "medium" ? "active" : ""}`}
            onClick={() => handleTierSelect("medium")}
            title="Standard clinical sentences (31–70 words) – UGX 350 for hard, UGX 250 otherwise"
          >
            📄 Standard (31–70w)
          </button>
          <button
            type="button"
            className={`tier-btn ${tier === "long" ? "active" : ""}`}
            onClick={() => handleTierSelect("long")}
            title="Long clinical consultation paragraphs (>70 words) – UGX 500 for hard, UGX 250 otherwise"
          >
            📚 Long (&gt;70w)
          </button>
        </div>
      </div>

      {state === "loading" && <p className="muted">Fetching your next sentence…</p>}
      {state === "empty" && (
        <div className="card">
          {error ? (
            <p className="error" role="alert">{error}</p>
          ) : tier !== "all" ? (
            <p>
              No <strong>{tier === "short" ? "Short (≤30w)" : tier === "medium" ? "Standard (31–70w)" : "Long (>70w)"}</strong> sentences are currently waiting for validation.
            </p>
          ) : (
            <p>No sentences are waiting right now (all available items may be in progress, or campaign budget has been reached).</p>
          )}
          <div style={{ display: "flex", gap: "0.5rem", marginTop: "1rem" }}>
            <button className="primary" onClick={next}>Check again</button>
            {tier !== "all" && (
              <button type="button" className="ghost" onClick={() => handleTierSelect("all")}>
                Switch to All Tasks
              </button>
            )}
          </div>
        </div>
      )}

      {s && (state === "ready" || state === "saving") && (
        <div className="pair">
          <article className="card source">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: ".5rem" }}>
              <h2>English clinical source</h2>
              <span className={`timer ${timeLeft < 120 ? "warning" : ""}`} title="Time remaining on this sentence claim">
                Claim: {formatTimer(timeLeft)}
              </span>
            </div>
            <p className="sentence">{s.noisy_english}</p>
            <div className="stub">
              <span className="reward">{ugx(s.reward_ugx)}</span>
              <span className={`tag ${s.difficulty}`}>{s.difficulty}</span>
              {s.length_tier && (
                <span className={`tag tier-${s.length_tier}`} title={`${s.length_words || ""} words`}>
                  {s.length_tier === "short" ? "⚡ Short" : s.length_tier === "medium" ? "📄 Standard" : "📚 Long"}
                  {s.length_words ? ` (${s.length_words}w)` : ""}
                </span>
              )}
            </div>
          </article>

          <article className="card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: ".5rem", flexWrap: "wrap", gap: "0.5rem" }}>
              <h2 style={{ margin: 0 }}><label htmlFor="lug">Luganda translation</label></h2>
              {s.attempted && (
                <AiHintTooltip
                  text={s.attempted}
                  label="AI Hint"
                />
              )}
            </div>
            <textarea
              id="lug"
              lang="lg"
              value={text}
              placeholder="Enter your Luganda translation here…"
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                  e.preventDefault();
                  submit();
                }
              }}
              rows={6}
            />

            {error && <p className="error" role="alert">{error}</p>}

            <div className="actions">
              <button className="primary" onClick={submit} disabled={state === "saving"}>
                {state === "saving" ? "Saving…" : "Save translation"}
              </button>
              <button className="ghost" onClick={skip} disabled={state === "saving"}>
                Skip sentence
              </button>
              <Link
                to={`/inquiries?category=clinical_terminology&sentence_id=${s.id}`}
                className="doctor-inquiry-btn"
                title="Unsure of clinical terminology or diagnosis phrasing? Ask a qualified doctor reviewer."
              >
                🩺 Ask a Doctor
              </Link>
            </div>
          </article>
        </div>
      )}
    </section>
  );
}
