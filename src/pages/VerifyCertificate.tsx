import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { publicApi, type PublicCertificate } from "../api";

export default function VerifyCertificate() {
  const { code: routeCode } = useParams<{ code?: string }>();
  const navigate = useNavigate();

  const [lookupInput, setLookupInput] = useState(routeCode ?? "");
  const [cert, setCert] = useState<PublicCertificate | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const trimmed = (routeCode ?? "").trim();
    setLookupInput(trimmed);
    if (!trimmed) {
      setCert(null);
      setError("");
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError("");
    setCert(null);

    publicApi<PublicCertificate>(`/public/certificates/${encodeURIComponent(trimmed)}`)
      .then((data) => {
        if (!cancelled) setCert(data);
      })
      .catch((err) => {
        if (!cancelled) setError((err as Error).message || "Certificate not found or invalid.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [routeCode]);

  const handleLookup = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = lookupInput.trim();
    if (!cleaned) return;
    navigate(`/verify-cert/${encodeURIComponent(cleaned)}`);
  };

  const verifyUrl = cert
    ? `${window.location.origin}/verify-cert/${encodeURIComponent(cert.code)}`
    : "";

  const handleCopyLink = async () => {
    if (!verifyUrl) return;
    try {
      await navigator.clipboard.writeText(verifyUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const linkedInUrl = cert
    ? `https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name=${encodeURIComponent(
        cert.title
      )}&organizationName=${encodeURIComponent(
        "Ekyama Clinical AI Initiative"
      )}&certId=${encodeURIComponent(cert.code)}&certUrl=${encodeURIComponent(verifyUrl)}`
    : "";

  const issuedDate = cert
    ? new Date(cert.issued_at).toLocaleDateString("en-UG", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "";

  return (
    <div className="certificate-page">
      <div className="certificate-topbar no-print">
        <Link to="/" className="link">← Back to Ekyama</Link>
        <Link to="/login" className="ghost small-btn">Portal Sign In</Link>
      </div>

      <div className="certificate-lookup-card card no-print">
        <h1>Verify an Ekyama Certificate</h1>
        <p className="muted" style={{ marginTop: 0 }}>
          Enter a certificate ID (starting with <code>EKY-</code>) to confirm its cryptographic signature and live verified contribution count.
        </p>
        <form onSubmit={handleLookup} className="certificate-lookup-form">
          <input
            type="text"
            value={lookupInput}
            onChange={(e) => setLookupInput(e.target.value)}
            placeholder="e.g. EKY-V-..."
            aria-label="Certificate ID"
            required
          />
          <button type="submit" className="primary">Verify ID</button>
        </form>
      </div>

      {loading && (
        <div className="card center muted no-print" style={{ marginTop: "1.25rem" }}>
          Verifying certificate signature against live records…
        </div>
      )}

      {error && !loading && (
        <div className="card certificate-error-card no-print" role="alert">
          <strong>Verification Failed</strong>
          <p className="error" style={{ margin: "0.35rem 0 0" }}>{error}</p>
          <p className="hint" style={{ margin: "0.5rem 0 0" }}>
            Double-check that the full certificate ID was pasted accurately. Certificates are only valid once the recipient meets the live verified contribution threshold.
          </p>
        </div>
      )}

      {cert && !loading && (
        <>
          <div className="certificate-actions no-print">
            <button type="button" className="primary" onClick={() => window.print()}>
              Print / Save as PDF
            </button>
            <button type="button" className="ghost" onClick={handleCopyLink}>
              {copied ? "✓ Link Copied" : "Copy Verification Link"}
            </button>
            <a
              href={linkedInUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="ghost certificate-linkedin-btn"
            >
              Add to LinkedIn ↗
            </a>
          </div>

          <article className="certificate-sheet" aria-label="Verified Contributor Certificate">
            <div className="certificate-seal">✓ CRYPTOGRAPHICALLY VERIFIED</div>
            <p className="certificate-org">🌿 {cert.organization}</p>
            <p className="certificate-kicker">Certificate of Contribution</p>
            <h2 className="certificate-recipient">{cert.recipient_name}</h2>
            <p className="certificate-statement">
              has earned the credential of
            </p>
            <h3 className="certificate-title">{cert.title}</h3>
            <p className="certificate-description">
              In recognition of advancing clinical safety and Luganda healthcare AI accuracy for Ugandan patients through verified medical translation work.
            </p>

            <div className="certificate-metrics">
              <div>
                <span className="cert-metric-label">Verified Translations</span>
                <strong className="cert-metric-value">{cert.verified_translations_count.toLocaleString("en-UG")}</strong>
              </div>
              <div>
                <span className="cert-metric-label">Completed Reviews</span>
                <strong className="cert-metric-value">{cert.reviewed_sentences_count.toLocaleString("en-UG")}</strong>
              </div>
              <div>
                <span className="cert-metric-label">Role</span>
                <strong className="cert-metric-value" style={{ textTransform: "capitalize" }}>{cert.role}</strong>
              </div>
            </div>

            <div className="certificate-footer">
              <div>
                <span className="cert-meta-label">Certificate ID</span>
                <code className="cert-code">{cert.code}</code>
              </div>
              <div style={{ textAlign: "right" }}>
                <span className="cert-meta-label">Issued / Verified</span>
                <span className="cert-date">{issuedDate}</span>
              </div>
            </div>
          </article>
        </>
      )}
    </div>
  );
}
