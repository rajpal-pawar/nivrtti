"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square, Upload } from "lucide-react";
import {
  DEPARTMENTS,
  DISTRICTS,
  LOCALITIES,
  STATUSES,
  iso,
  type Report,
} from "../domain/model";
import { redact } from "../domain/privacy";

const MAX_AUDIO_BYTES = 3 * 1024 * 1024;

export function VoiceImportPanel({
  nextIdNumber,
  onAddReport,
}: {
  nextIdNumber: number;
  onAddReport: (report: Report) => void;
}) {
  const [consent, setConsent] = useState(false);
  const [language, setLanguage] = useState<"auto" | "en" | "hi">("auto");
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const [transcript, setTranscript] = useState("");
  const [district, setDistrict] = useState<Report["district"]>("Indore");
  const [locality, setLocality] = useState<Report["locality"]>("Central zone");
  const [department, setDepartment] =
    useState<Report["department"]>("Urban water");
  const [caseStatus, setCaseStatus] = useState<Report["status"]>("Open");

  const recorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      }
    };
  }, []);

  async function sendAudioFile(file: File) {
    setErrorMsg("");
    if (!consent) {
      setErrorMsg(
        "Confirm demonstration consent before sending audio for transcription.",
      );
      return;
    }
    if (file.size > MAX_AUDIO_BYTES) {
      setErrorMsg("Audio file exceeds the 3 MiB demonstration limit.");
      return;
    }
    setBusy(true);
    setStatusMsg("Transcribing consented demo audio via Groq Whisper…");
    try {
      const form = new FormData();
      form.append("consent", String(consent));
      form.append("language", language);
      form.append("file", file);

      const res = await fetch("/api/transcribe", {
        method: "POST",
        body: form,
        signal: AbortSignal.timeout(15_000),
      });
      const body = (await res.json()) as {
        text?: string;
        model?: string;
        error?: string;
      };
      if (!res.ok || typeof body.text !== "string") {
        throw new Error(body.error || "Audio transcription failed.");
      }
      setTranscript(body.text);
      setStatusMsg(
        `Transcribed (${body.model ?? "whisper-large-v3-turbo"}) and redacted. Review before adding to local workspace.`,
      );
    } catch (err) {
      setStatusMsg("");
      setErrorMsg(
        err instanceof Error ? err.message : "Audio transcription failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function startRecording() {
    setErrorMsg("");
    if (!consent) {
      setErrorMsg("Check the consent box before recording demo audio.");
      return;
    }
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setErrorMsg(
        "Microphone capture is unavailable in this browser. Upload a WAV, MP3, WebM, or OGG file instead.",
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "";
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timerRef.current) clearInterval(timerRef.current);
        setRecording(false);
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        if (blob.size > 0) {
          const ext = blob.type.includes("ogg") ? "ogg" : "webm";
          const file = new File([blob], `demo-recording.${ext}`, {
            type: blob.type || "audio/webm",
          });
          void sendAudioFile(file);
        }
      };
      recorderRef.current = recorder;
      setElapsed(0);
      setRecording(true);
      recorder.start();
      timerRef.current = setInterval(() => {
        setElapsed((prev) => {
          if (prev + 1 >= 45) {
            recorder.stop();
            return 45;
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      setRecording(false);
      setErrorMsg(
        "Microphone permission was denied or unavailable. File upload remains ready.",
      );
    }
  }

  function stopRecording() {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  }

  function submitReviewedTranscript(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = redact(transcript).trim();
    if (cleaned.length < 3) {
      setErrorMsg("Enter or transcribe at least 3 characters before adding.");
      return;
    }
    const now = Date.now();
    const record: Report = {
      id: "IMP-" + nextIdNumber,
      text: cleaned,
      district,
      locality,
      language:
        language === "hi"
          ? "Hindi"
          : language === "en"
            ? "English"
            : "Hinglish",
      department,
      status: caseStatus,
      createdAt: iso(now),
      resolvedAt: caseStatus === "Open" ? null : iso(now),
    };
    onAddReport(record);
    setTranscript("");
    setErrorMsg("");
    setStatusMsg(
      `Added ${record.id} to browser tab memory only. Audio was not saved.`,
    );
  }

  return (
    <div className="import-box">
      <div>
        <h3>Consented fictional audio demo (Groq Whisper)</h3>
        <p>
          For public demonstration use fictional sample audio only. Do not
          submit real citizen calls or sensitive details. Audio bytes are sent
          only to Groq (<span className="mono">whisper-large-v3-turbo</span>)
          when consent is checked, are never stored or logged, and transcripts
          stay in tab memory after redaction. A consent checkbox alone does not
          make a production government audio workflow legally compliant.
        </p>
      </div>

      <label className="checkbox-row">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => {
            setConsent(e.target.checked);
            setErrorMsg("");
          }}
        />
        <span>
          I confirm this is fictional demonstration audio (max 3 MiB / 45s) and
          explicitly consent to sending it to Groq for transcription.
        </span>
      </label>

      <div className="actions">
        <label className="inline-label">
          Speech language
          <select
            aria-label="Audio speech language"
            value={language}
            onChange={(e) =>
              setLanguage(e.target.value as "auto" | "en" | "hi")
            }
          >
            <option value="auto">Auto / Bilingual (Hindi-English)</option>
            <option value="hi">Hindi (hi)</option>
            <option value="en">English (en)</option>
          </select>
        </label>

        <label className="secondary" style={{ padding: "0.42rem 0.8rem", border: "1px solid var(--line-strong)", borderRadius: "6px", background: "var(--surface)", cursor: consent && !busy ? "pointer" : "not-allowed", opacity: consent && !busy ? 1 : 0.6 }}>
          <Upload size={15} aria-hidden /> Upload audio (≤3 MiB)
          <input
            type="file"
            hidden
            disabled={!consent || busy}
            accept=".wav,.mp3,.webm,.ogg,.m4a,.mp4,.mpeg,.flac,audio/*"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void sendAudioFile(file);
            }}
          />
        </label>

        {!recording ? (
          <button
            type="button"
            className="secondary"
            disabled={!consent || busy}
            onClick={() => void startRecording()}
          >
            <Mic size={15} aria-hidden /> Record clip
          </button>
        ) : (
          <button
            type="button"
            className="primary"
            onClick={stopRecording}
          >
            <Square size={14} aria-hidden /> Stop recording ({elapsed}s / 45s)
          </button>
        )}
      </div>

      {errorMsg && (
        <p role="alert" className="pill danger">
          {errorMsg}
        </p>
      )}
      {statusMsg && (
        <p role="status" className="muted">
          {statusMsg}
        </p>
      )}

      <form onSubmit={submitReviewedTranscript} className="stack">
        <label>
          Reviewed transcript (edit before local analysis)
          <textarea
            rows={3}
            maxLength={900}
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Transcribed fictional grievance text appears here for officer review and correction before analysis…"
          />
        </label>
        <div className="form-grid">
          <label>
            District
            <select
              value={district}
              onChange={(e) =>
                setDistrict(e.target.value as Report["district"])
              }
            >
              {DISTRICTS.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
          <label>
            Aggregated zone
            <select
              value={locality}
              onChange={(e) =>
                setLocality(e.target.value as Report["locality"])
              }
            >
              {LOCALITIES.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
          <label>
            Department tag
            <select
              value={department}
              onChange={(e) =>
                setDepartment(e.target.value as Report["department"])
              }
            >
              {DEPARTMENTS.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
          <label>
            Case status
            <select
              value={caseStatus}
              onChange={(e) => setCaseStatus(e.target.value as Report["status"])}
            >
              {STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="actions">
          <button
            type="submit"
            className="primary"
            disabled={!transcript.trim()}
          >
            Add reviewed record to local view
          </button>
          <small>
            Never auto-submitted. Added records remain in tab memory only.
          </small>
        </div>
      </form>
    </div>
  );
}
