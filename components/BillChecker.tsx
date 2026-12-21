"use client";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  ArrowLeft,
  ArrowRight,
  FileText,
  Image as ImageIcon,
  LoaderCircle,
  Plus,
  ScanText,
  ShieldCheck,
  TriangleAlert,
  WifiOff,
  Upload,
  X,
} from "lucide-react";
import { redact, KIND_LABELS, KIND_SINGULAR, type RedactionKind } from "@/lib/core/redact";
import { LIMITS, type AnalyzeResponse } from "@/lib/core/schema";
import { SAMPLE_CASES, sampleBills } from "@/lib/core/samples";
import { Results } from "./Results";
import "./checker.css";

type Stage = "add" | "review" | "analyzing" | "results";

interface BillEntry {
  id: string;
  name: string;
  source: "pdf" | "image" | "sample" | "paste" | "text";
  status: "reading" | "ready" | "error";
  stage?: "reading" | "ocr";
  progress: number;
  text: string;
  /** User edits of the redacted text, if any. */
  edited?: string;
  error?: string;
}

const uid = () => Math.random().toString(36).slice(2, 10);

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}
/** True while the browser reports a connection. Assumed online during server rendering. */
function useOnline() {
  return useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
}

const STEPS: { key: Stage; label: string }[] = [
  { key: "add", label: "Add bill" },
  { key: "review", label: "Check what's sent" },
  { key: "results", label: "Results" },
];

export function BillChecker() {
  const [stage, setStage] = useState<Stage>("add");
  const [bills, setBills] = useState<BillEntry[]>([]);
  const [extraTerms, setExtraTerms] = useState<string[]>([]);
  const [termDraft, setTermDraft] = useState("");
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [dragging, setDragging] = useState(false);
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  /** The result came from the rules running in this browser, not from the server. */
  const [onDevice, setOnDevice] = useState(false);
  const online = useOnline();
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [showOriginal, setShowOriginal] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const prevStage = useRef<Stage>("add");
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Move focus only when the stage actually changes (not on mount).
    if (prevStage.current === stage) return;
    prevStage.current = stage;
    headingRef.current?.focus({ preventScroll: true });
    requestAnimationFrame(() => {
      const top = document.getElementById("check")?.getBoundingClientRect().top;
      if (top === undefined || (top > -8 && top < 120)) return;
      window.scrollTo({
        top: window.scrollY + top - 8,
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      });
    });
  }, [stage]);

  const update = useCallback((id: string, patch: Partial<BillEntry>) => {
    setBills((bs) => bs.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  }, []);

  const addFiles = useCallback(
    async (files: FileList | File[]) => {
      setError(null);
      const list = Array.from(files);
      const room = LIMITS.maxBills - bills.filter((b) => b.source !== "sample").length;
      if (list.length > room) setError(`You can add up to ${LIMITS.maxBills} bills at a time.`);
      const accepted = list.slice(0, Math.max(0, room));
      const entries: BillEntry[] = accepted.map((f) => ({
        id: uid(),
        name: f.name,
        source: /pdf$/i.test(f.type) || /\.pdf$/i.test(f.name) ? "pdf" : f.type.startsWith("image/") ? "image" : "text",
        status: "reading",
        progress: 0,
        text: "",
      }));
      setBills((bs) => [...bs.filter((b) => b.source !== "sample"), ...entries]);
      const { extractText, ExtractError } = await import("@/lib/client/extract");
      // One at a time keeps OCR memory use reasonable on phones.
      for (const [i, f] of accepted.entries()) {
        const id = entries[i].id;
        try {
          const text = await extractText(f, ({ stage, ratio }) => update(id, { stage, progress: ratio }));
          update(id, { status: "ready", text, progress: 1 });
        } catch (err) {
          const message = err instanceof ExtractError ? err.message : "We couldn't read this file. Try a PDF or a clear photo of the charges.";
          update(id, { status: "error", error: message });
        }
      }
    },
    [bills, update],
  );

  const loadSample = (caseId: string) => {
    const c = SAMPLE_CASES.find((s) => s.id === caseId)!;
    setError(null);
    setBills(
      sampleBills(c).map((b) => ({
        id: uid(),
        name: b.label,
        source: "sample",
        status: "ready",
        progress: 1,
        text: b.text,
      })),
    );
    setExtraTerms([]);
    setStage("review");
  };

  const addPasted = () => {
    const text = pasteText.trim();
    if (text.length < LIMITS.minCharsPerBill) {
      setError("That's too short to be a bill. Paste the full list of charges.");
      return;
    }
    setBills((bs) => [
      ...bs.filter((b) => b.source !== "sample"),
      { id: uid(), name: "Pasted text", source: "paste", status: "ready", progress: 1, text },
    ]);
    setPasteText("");
    setPasteOpen(false);
    setError(null);
  };

  const ready = bills.filter((b) => b.status === "ready");
  const busy = bills.some((b) => b.status === "reading");

  const redacted = useMemo(
    () =>
      ready.map((b) => {
        const r = redact(b.text, extraTerms);
        const outgoing = (b.edited ?? r.text).slice(0, LIMITS.maxCharsPerBill);
        return { bill: b, r, outgoing, truncated: (b.edited ?? r.text).length > LIMITS.maxCharsPerBill };
      }),
    [ready, extraTerms],
  );

  const totals = useMemo(() => {
    const counts: Partial<Record<RedactionKind, number>> = {};
    for (const { r } of redacted) for (const [k, v] of Object.entries(r.counts)) counts[k as RedactionKind] = (counts[k as RedactionKind] ?? 0) + v;
    return counts;
  }, [redacted]);

  const analyze = async () => {
    setError(null);
    setStage("analyzing");
    const payload = {
      bills: redacted.map((x, i) => ({ label: `Bill ${i + 1}`, text: x.outgoing })),
    };
    const totalChars = payload.bills.reduce((n, b) => n + b.text.length, 0);
    if (totalChars > LIMITS.maxTotalChars) {
      setError(`Together these bills are too long (over ${LIMITS.maxTotalChars.toLocaleString()} characters). Remove one, or edit out pages that aren't charges.`);
      setStage("review");
      return;
    }
    const runOnDevice = async (reason: "offline" | "unreachable") => {
      // The same rules the server falls back to, run here. Nothing leaves the device.
      const { analyzeWithRules } = await import("@/lib/core/rules");
      setResult({
        analysis: analyzeWithRules(payload.bills),
        engine: "rules",
        notice:
          reason === "offline"
            ? "You're offline, so this check ran on your device with built-in rules. Nothing was sent. Re-run it with Claude when you're back online for a deeper review."
            : "We couldn't reach the server, so this check ran on your device with built-in rules. Nothing was sent.",
      });
      setOnDevice(true);
      setStage("results");
    };
    if (!navigator.onLine) return runOnDevice("offline");
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error ?? "Something went wrong on our side. Please try again.");
        setStage("review");
        return;
      }
      setResult(data as AnalyzeResponse);
      setOnDevice(false);
      setStage("results");
    } catch {
      // Network failure: run the basic check on this device instead.
      await runOnDevice(navigator.onLine ? "unreachable" : "offline");
    }
  };

  // Back to step 1 with the bills kept, to add last month's bill.
  const addAnother = () => {
    setResult(null);
    setError(null);
    setEditing(null);
    setStage("add");
  };

  const reset = () => {
    setBills([]);
    setResult(null);
    setExtraTerms([]);
    setError(null);
    setEditing(null);
    setStage("add");
  };

  const addTerm = () => {
    const t = termDraft.trim();
    if (t.length >= 2 && !extraTerms.includes(t)) {
      setExtraTerms([...extraTerms, t]);
      // Apply to any text the user already edited by hand, too.
      const re = new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
      setBills((bs) => bs.map((b) => (b.edited === undefined ? b : { ...b, edited: b.edited.replace(re, "[REDACTED]") })));
    }
    setTermDraft("");
  };

  const stepIndex = stage === "analyzing" ? 2 : STEPS.findIndex((s) => s.key === stage);

  return (
    <section id="check" className="tool-section" aria-labelledby="tool-title">
      <div className="wrap">
        <div className="tool">
          <div className="tool__top">
            <h2 id="tool-title" className="visually-hidden">
              Check a bill
            </h2>
            <ol className="stepper" aria-label="Progress">
              {STEPS.map((s, i) => (
                <li key={s.key} className={i < stepIndex ? "is-done" : i === stepIndex ? "is-current" : ""} aria-current={i === stepIndex ? "step" : undefined}>
                  <span className="stepper__n num">{i + 1}</span>
                  <span className="stepper__label">{s.label}</span>
                </li>
              ))}
            </ol>
          </div>

          {stage === "add" && (
            <div className="stage" key="add">
              <h3 ref={headingRef} tabIndex={-1} className="stage__title">
                {bills.length === 1 ? "Add last month\u2019s bill" : "Add your bill"}
              </h3>
              <p className="stage__sub">
                PDF or photo of a phone, internet or TV bill (utilities work too). Add this month and last month to see exactly what changed.
              </p>

              <label
                className={`drop${dragging ? " is-dragging" : ""}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
                }}
              >
                <input
                  ref={fileInput}
                  className="visually-hidden"
                  type="file"
                  accept="application/pdf,.pdf,image/*"
                  multiple
                  onChange={(e) => {
                    if (e.target.files?.length) addFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
                <Upload size={26} aria-hidden="true" className="drop__icon" />
                <span className="drop__title">
                  Drop a bill here or <span className="drop__link">choose a file</span>
                </span>
                <span className="drop__hint">PDF, JPG or PNG · read on your device, never uploaded</span>
              </label>

              <div className="add-row">
                <button type="button" className="btn btn--quiet btn--sm" aria-expanded={pasteOpen} onClick={() => setPasteOpen((v) => !v)}>
                  <ScanText size={18} aria-hidden="true" /> Paste text instead
                </button>
              </div>
              {pasteOpen && (
                <div className="paste">
                  <label htmlFor="paste-text" className="field-label">
                    Bill text
                  </label>
                  <textarea
                    id="paste-text"
                    rows={7}
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    placeholder={"Copy the charges from your online bill and paste them here, e.g.\nInternet 500 ........ $65.00\nModem rental ........ $14.00"}
                  />
                  <div className="paste__actions">
                    <button type="button" className="btn btn--ghost btn--sm" onClick={addPasted}>
                      <Plus size={18} aria-hidden="true" /> Add this text
                    </button>
                  </div>
                </div>
              )}

              {bills.length > 0 && (
                <ul className="bill-list" aria-label="Your bills">
                  {bills.map((b) => (
                    <li key={b.id} className={`bill-item is-${b.status}`}>
                      <span className="bill-item__icon" aria-hidden="true">
                        {b.source === "image" ? <ImageIcon size={20} /> : <FileText size={20} />}
                      </span>
                      <span className="bill-item__body">
                        <span className="bill-item__name">{b.name}</span>
                        <span className="bill-item__status" aria-live="polite">
                          {b.status === "reading" &&
                            (b.stage === "ocr"
                              ? `Reading text from image… ${Math.round(b.progress * 100)}%`
                              : `Reading PDF… ${Math.round(b.progress * 100)}%`)}
                          {b.status === "ready" && `Ready · ${b.text.length.toLocaleString()} characters found`}
                          {b.status === "error" && b.error}
                        </span>
                        {b.status === "reading" && (
                          <span className="bar" aria-hidden="true">
                            <span style={{ transform: `scaleX(${Math.max(0.04, b.progress)})` }} />
                          </span>
                        )}
                      </span>
                      <button type="button" className="icon-btn" aria-label={`Remove ${b.name}`} onClick={() => setBills((bs) => bs.filter((x) => x.id !== b.id))}>
                        <X size={18} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {error && (
                <p className="alert alert--error" role="alert">
                  <TriangleAlert size={18} aria-hidden="true" /> {error}
                </p>
              )}

              <div className="stage__actions">
                <button type="button" className="btn btn--primary" disabled={ready.length === 0 || busy} onClick={() => setStage("review")}>
                  {busy ? (
                    <>
                      <LoaderCircle size={18} className="spin" aria-hidden="true" /> Reading…
                    </>
                  ) : (
                    <>
                      Review what gets sent <ArrowRight size={18} aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>

              <div className="samples" id="samples">
                <p className="samples__title">No bill handy? Try a sample.</p>
                <ul className="samples__list">
                  {SAMPLE_CASES.map((s) => (
                    <li key={s.id}>
                      <button type="button" className="sample" onClick={() => loadSample(s.id)}>
                        <span className="sample__title">{s.title}</span>
                        <span className="sample__blurb">{s.blurb}</span>
                      </button>
                    </li>
                  ))}
                </ul>
                <p className="samples__pdfs">
                  Want to try the upload? Download fictional PDFs:{" "}
                  {SAMPLE_CASES.slice(0, 4).map((s, i) => (
                    <span key={s.id}>
                      {i > 0 && " · "}
                      {s.bills.length > 1 ? (
                        <>
                          {s.title}{" "}
                          {s.bills.map((b, bi) => (
                            <span key={bi}>
                              {bi > 0 && " + "}
                              <a href={`/samples/${s.id}-${bi + 1}.pdf`} download>
                                {b.period.split(" ")[0]}
                              </a>
                            </span>
                          ))}
                        </>
                      ) : (
                        <a href={`/samples/${s.id}.pdf`} download>
                          {s.title}
                        </a>
                      )}
                    </span>
                  ))}
                </p>
              </div>
            </div>
          )}

          {stage === "review" && (
            <div className="stage" key="review">
              <h3 ref={headingRef} tabIndex={-1} className="stage__title">
                This is exactly what will be sent
              </h3>
              <p className="stage__sub">
                Your details were replaced on this device. Check the text, hide anything else you like, then send it for analysis.
              </p>
              {!online && (
                <p className="alert alert--info" role="status">
                  <WifiOff size={18} aria-hidden="true" /> You&rsquo;re offline. The bill will be checked on this device with built-in rules, and nothing will be
                  sent.
                </p>
              )}

              <div className="redaction-summary" aria-label="What was hidden">
                <ShieldCheck size={18} aria-hidden="true" />
                <span>
                  Hidden:{" "}
                  {Object.entries(totals).filter(([, v]) => v).length === 0
                    ? "nothing found to hide. Check the text below and add anything personal."
                    : Object.entries(totals)
                        .filter(([, v]) => v)
                        .map(([k, v]) => `${v} ${v === 1 ? KIND_SINGULAR[k as RedactionKind] : KIND_LABELS[k as RedactionKind].toLowerCase()}`)
                        .join(", ")}
                </span>
              </div>

              <div className="terms">
                <label htmlFor="term" className="field-label">
                  Hide something else
                </label>
                <div className="terms__row">
                  <input
                    id="term"
                    type="text"
                    value={termDraft}
                    autoComplete="off"
                    placeholder="e.g. your street or a nickname"
                    onChange={(e) => setTermDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addTerm();
                      }
                    }}
                  />
                  <button type="button" className="btn btn--ghost btn--sm" onClick={addTerm}>
                    Hide
                  </button>
                </div>
                {extraTerms.length > 0 && (
                  <ul className="chips" aria-label="Extra words hidden">
                    {extraTerms.map((t) => (
                      <li key={t}>
                        <span>{t}</span>
                        <button type="button" aria-label={`Stop hiding ${t}`} onClick={() => setExtraTerms(extraTerms.filter((x) => x !== t))}>
                          <X size={14} aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {redacted.map(({ bill, r, outgoing, truncated }, i) => (
                <div className="sent" key={bill.id}>
                  <div className="sent__head">
                    <span className="sent__label">
                      Bill {i + 1}
                      <span className="sent__name"> · {bill.name}</span>
                    </span>
                    <span className="sent__tools">
                      <button
                        type="button"
                        className="btn btn--quiet btn--sm"
                        aria-pressed={showOriginal === bill.id}
                        onClick={() => setShowOriginal(showOriginal === bill.id ? null : bill.id)}
                        disabled={editing === bill.id}
                      >
                        {showOriginal === bill.id ? "Show what's sent" : "Compare with original"}
                      </button>
                      <button
                        type="button"
                        className="btn btn--quiet btn--sm"
                        aria-pressed={editing === bill.id}
                        onClick={() => {
                          setShowOriginal(null);
                          if (editing === bill.id) setEditing(null);
                          else {
                            if (bill.edited === undefined) update(bill.id, { edited: r.text });
                            setEditing(bill.id);
                          }
                        }}
                      >
                        {editing === bill.id ? "Done editing" : "Edit text"}
                      </button>
                    </span>
                  </div>
                  {truncated && (
                    <p className="alert alert--warn">
                      <TriangleAlert size={18} aria-hidden="true" /> This bill is long. Only the first {LIMITS.maxCharsPerBill.toLocaleString()} characters will be sent. Edit the text to keep the charges.
                    </p>
                  )}
                  {editing === bill.id ? (
                    <>
                      <label htmlFor={`edit-${bill.id}`} className="visually-hidden">
                        Edit the text for bill {i + 1}
                      </label>
                      <textarea
                        id={`edit-${bill.id}`}
                        className="sent__edit mono"
                        value={bill.edited ?? r.text}
                        onChange={(e) => update(bill.id, { edited: e.target.value })}
                        rows={18}
                      />
                    </>
                  ) : showOriginal === bill.id ? (
                    <div className="sent__body is-original mono" tabIndex={0} aria-label={`Original text of bill ${i + 1}, only visible to you`}>
                      <p className="sent__local">Only visible to you. This version is not sent.</p>
                      {bill.text}
                    </div>
                  ) : bill.edited !== undefined ? (
                    <div className="sent__body mono" tabIndex={0} aria-label={`Text that will be sent for bill ${i + 1}`}>
                      {outgoing}
                    </div>
                  ) : (
                    <div className="sent__body mono" tabIndex={0} aria-label={`Text that will be sent for bill ${i + 1}`}>
                      {r.segments.map((s, j) =>
                        s.type === "text" ? (
                          <span key={j}>{s.value}</span>
                        ) : (
                          <mark key={j} className={`redacted k-${s.kind}`} title={`Hidden ${KIND_SINGULAR[s.kind]}`}>
                            {s.placeholder}
                          </mark>
                        ),
                      )}
                    </div>
                  )}
                </div>
              ))}

              {error && (
                <p className="alert alert--error" role="alert">
                  <TriangleAlert size={18} aria-hidden="true" /> {error}
                </p>
              )}

              <div className="stage__actions stage__actions--split">
                <button type="button" className="btn btn--ghost" onClick={() => setStage("add")}>
                  <ArrowLeft size={18} aria-hidden="true" /> Back
                </button>
                <div className="consent">
                  <p>Only the text above leaves your device. It&rsquo;s analyzed and not stored.</p>
                  <button type="button" className="btn btn--primary" onClick={analyze} disabled={redacted.length === 0}>
                    Analyze {redacted.length > 1 ? `${redacted.length} bills` : "my bill"} <ArrowRight size={18} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {stage === "analyzing" && (
            <div className="stage" key="analyzing" aria-busy="true">
              <h3 ref={headingRef} tabIndex={-1} className="stage__title">
                Reading your charges…
              </h3>
              <p className="stage__sub" role="status">
                Sorting every line and checking what&rsquo;s worth questioning. This usually takes 10 to 30 seconds.
              </p>
              <div className="skeleton" aria-hidden="true">
                <div className="sk sk--band" />
                <div className="sk-row">
                  <div className="sk sk--card" />
                  <div className="sk sk--card" />
                </div>
                {Array.from({ length: 5 }, (_, i) => (
                  <div key={i} className="sk sk--line" style={{ width: `${92 - i * 9}%` }} />
                ))}
              </div>
            </div>
          )}

          {stage === "results" && result && (
            <div className="stage" key="results">
              <Results
                data={result}
                headingRef={headingRef}
                onReset={reset}
                onAddBill={addAnother}
                onDevice={onDevice}
                online={online}
                onRerun={analyze}
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
