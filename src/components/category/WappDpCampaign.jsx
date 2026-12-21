import React, { useState, useRef, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { FaComments } from "react-icons/fa";


// ─────────────────────────────────────────────
// ⏰ CAMPAIGN TIME WINDOW (IST) — 10:00 AM to 6:00 PM
// ─────────────────────────────────────────────
const CAMPAIGN_START_HOUR = 10; // 10:00 AM
const CAMPAIGN_END_HOUR = 18;   // 6:00 PM (6:00 PM ke baad block)

function isAdminUser() {
  try {
    const user = JSON.parse(sessionStorage.getItem("user"));
    return String(user?.role || "").trim().toLowerCase() === "admin";
  } catch {
    return false;
  }
}

function isCampaignTimeAllowed() {
  // Admin ke liye koi time limit nahi
  if (isAdminUser()) return true;

  // User aur reseller: 10 AM se 6 PM (IST)
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    hour12: false,
  }).formatToParts(new Date());

  const hour = parseInt(parts.find((p) => p.type === "hour").value, 10) % 24;

  return hour >= CAMPAIGN_START_HOUR && hour < CAMPAIGN_END_HOUR;
}

const TIME_BLOCK_MESSAGE =
  "Campaigns can only be sent between 10:00 AM and 6:00 PM. Please try again during this time.";


// ─────────────────────────────────────────────
// 🔥 NUMBER VALIDATION HELPER
// ─────────────────────────────────────────────
function parseAndValidateNumbers(raw) {
  const lines = raw.split("\n").map((n) => n.trim()).filter(Boolean);

  const cleaned = lines.map((n) => {
    let digits = n.replace(/\D/g, "");
    if (digits.length === 12 && digits.startsWith("91")) {
      digits = digits.slice(2);
    }
    return digits;
  });

  const isValid = (n) => /^[6-9]\d{9}$/.test(n);

  const seen = new Set();
  const valid = [];
  let invalidCount = 0;
  let duplicateCount = 0;

  for (const n of cleaned) {
    if (!isValid(n)) { invalidCount++; continue; }
    if (seen.has(n)) { duplicateCount++; continue; }
    seen.add(n);
    valid.push(n);
  }

  return { valid, invalidCount, duplicateCount };
}

// ─────────────────────────────────────────────
// 🔥 TOAST CONFIG
// ─────────────────────────────────────────────
const TOAST_STYLES = {
  error: { icon: "✕", accent: "#F86C6B", bg: "linear-gradient(135deg, #fff5f5, #ffffff)", ring: "#F86C6B33" },
  warning: { icon: "⚠", accent: "#F0AD4E", bg: "linear-gradient(135deg, #fffaf0, #ffffff)", ring: "#F0AD4E33" },
  success: { icon: "✓", accent: "#4DBD74", bg: "linear-gradient(135deg, #f3fdf7, #ffffff)", ring: "#4DBD7433" },
  info: { icon: "ℹ", accent: "#20A8D8", bg: "linear-gradient(135deg, #f0f9fd, #ffffff)", ring: "#20A8D833" },
};

export default function WappDpCampaign() {
  const dpRef = useRef(null);
  const [dp, setDp] = useState(null);
  // Single message attachment: Image OR Video OR PDF
  const [attachment, setAttachment] = useState(null);

  // CTA buttons
  const [linkLabel, setLinkLabel] = useState("Visit Now");
  const [linkUrl, setLinkUrl] = useState("");
  const [callLabel, setCallLabel] = useState("Call Now");
  const [callNumber, setCallNumber] = useState("");

  const [campaignName, setCampaignName] = useState("");
  const [numbers, setNumbers] = useState("");
  const [message, setMessage] = useState("");

  const [showConfirm, setShowConfirm] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const [justCleaned, setJustCleaned] = useState(false);
  const [toasts, setToasts] = useState([]);

  // 🔔 Premium toast — replaces alert()
  const showToast = useCallback((message, type = "error") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dismissToast = (id) => setToasts((prev) => prev.filter((t) => t.id !== id));

  // 🔥 Live stats — recompute on every render from current `numbers` value
  const { valid: validNumbersList, invalidCount, duplicateCount } = parseAndValidateNumbers(numbers);
  const validCount = validNumbersList.length;

  // 🔥 CLEAN NUMBERS — removes invalid + duplicate entries
  const cleanNumbersField = useCallback(() => {
    setNumbers((prev) => {
      const { valid } = parseAndValidateNumbers(prev);
      const cleanedText = valid.join("\n");
      if (cleanedText !== prev.trim()) {
        setJustCleaned(true);
        setTimeout(() => setJustCleaned(false), 1500);
      }
      return cleanedText;
    });
  }, []);

  // ===============================
  // SINGLE UPLOAD BOX
  // Image OR Video OR PDF
  // ===============================
  const SingleUploadBox = () => {
    const { getRootProps, getInputProps, isDragActive } = useDropzone({
      accept: {
        "image/*": [],
        "video/*": [],
        "application/pdf": [],
      },
      multiple: false,
      onDrop: (acceptedFiles) => {
        if (!acceptedFiles.length) return;

        const file = acceptedFiles[0];
        const isImage = file.type.startsWith("image/");
        const isVideo = file.type.startsWith("video/");
        const isPdf = file.type === "application/pdf";

        if (isImage && file.size > 1 * 1024 * 1024) {
          showToast("Image must be under 1MB", "warning");
          return;
        }

        if (isVideo && file.size > 3 * 1024 * 1024) {
          showToast("Video must be under 3MB", "warning");
          return;
        }

        if (isPdf && file.size > 1 * 1024 * 1024) {
          showToast("PDF must be under 1MB", "warning");
          return;
        }

        setAttachment(file);
      },
    });

    const fileType = attachment
      ? attachment.type.startsWith("image/")
        ? "image"
        : attachment.type.startsWith("video/")
          ? "video"
          : "pdf"
      : null;

    return (
      <div className="border border-gray-300 rounded overflow-hidden transition-shadow duration-200 hover:shadow-sm">
        <div className="bg-[#63C2DE] text-white px-4 py-2 text-[13px] font-semibold flex justify-between items-center">
          <span>📎 Image/PDF/Video Upload (Max file size 1 MB.)</span>

          {attachment && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setAttachment(null);
              }}
              className="text-white text-xs bg-black bg-opacity-30 hover:bg-opacity-45 px-2 py-0.5 rounded transition-colors duration-150"
            >
              ✕ Remove
            </button>
          )}
        </div>

        <div
          {...getRootProps()}
          className={`text-center py-4 text-[13px] cursor-pointer transition-colors duration-200 ${isDragActive ? "bg-blue-50" : "bg-gray-100 hover:bg-gray-200"
            }`}
        >
          <input {...getInputProps()} />

          {attachment ? (
            <div className="flex flex-col items-center gap-2 px-3">
              {fileType === "image" && (
                <img
                  src={URL.createObjectURL(attachment)}
                  alt="preview"
                  className="w-[90px] h-[90px] object-cover rounded border transition-transform duration-200 hover:scale-105"
                />
              )}

              {fileType === "video" && (
                <video
                  src={URL.createObjectURL(attachment)}
                  className="w-[160px] h-[90px] object-cover rounded border"
                  controls
                />
              )}

              {fileType === "pdf" && (
                <div className="text-4xl">📄</div>
              )}

              <span className="text-green-600 font-semibold text-[12px] truncate max-w-[320px]">
                ✅ {attachment.name}
              </span>

              <span className="text-gray-400 text-[11px]">
                {(attachment.size / 1024).toFixed(1)} KB
              </span>
            </div>
          ) : (
            <div className="text-gray-500 px-3">
              <div className="text-2xl mb-1">📎</div>
              Drag & Drop image/pdf/video files (maximum 1) or
              <br />
              <span className="underline text-blue-500">Browse Image/PDF/Video</span>
              <div className="text-xs text-gray-400 mt-1">
                Image/PDF: Max 1MB • Video: Max 3MB
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };


  const numberList = [...new Set(numbers.split("\n").map((n) => n.trim()).filter((n) => n !== ""))];

  const resetForm = () => {
    setNumbers(""); setMessage(""); setCampaignName("");
    setAttachment(null); setDp(null);
    setLinkLabel("Visit Now"); setLinkUrl("");
    setCallLabel("Call Now"); setCallNumber("");
    if (dpRef.current) dpRef.current.value = "";
  };

  // ===============================
  // 🔥 SEND CAMPAIGN
  // ===============================
  const sendCampaign = async () => {
    // ⏰ Confirm popup khula reh gaya aur 6 baj gaye, to yahan bhi rokega
    if (!isCampaignTimeAllowed()) {
      setShowConfirm(false);
      showToast(TIME_BLOCK_MESSAGE, "warning");
      return;
    }

    setLoading(true);
    setShowConfirm(false);

    const currentUser = JSON.parse(sessionStorage.getItem("user"));
    const userId = currentUser?.id;

    if (numberList.length === 0) { showToast("Please enter numbers", "error"); setLoading(false); return; }

    try {
      const formData = new FormData();
      formData.append("message", message);
      formData.append("user_id", userId);
      formData.append("campaign_name", campaignName);
      formData.append("campaign_type", "dp_campaign");
      // CTA BUTTONS
      if (linkUrl && linkUrl.trim()) {
        formData.append(
          "link_label",
          linkLabel?.trim() || "Visit Now"
        );

        formData.append(
          "link_url",
          linkUrl.trim()
        );
      }

      if (callNumber && callNumber.trim()) {
        formData.append(
          "call_label",
          callLabel?.trim() || "Call Now"
        );

        formData.append(
          "call_number",
          callNumber.trim()
        );
      }
      numberList.forEach((n) => formData.append("numbers", n));
      if (dp) formData.append("dp", dp);

      // Send only one attachment, according to its type
      if (attachment) {
        if (attachment.type.startsWith("image/")) {
          formData.append("images", attachment);
        } else if (attachment.type.startsWith("video/")) {
          formData.append("video", attachment);
        } else if (attachment.type === "application/pdf") {
          formData.append("pdf", attachment);
        }
      }

      const res = await fetch("https://latestchatway.onrender.com/api/send-whatsapp/", { method: "POST", body: formData });
      const data = await res.json();

      if (data.status === "error") {
        showToast(data.message || "Something went wrong", "error");
        setLoading(false);
        return;
      }

      // ✅ Credit update karo (pending aur done dono mein)
      if (data.credit_left !== undefined) {
        const updatedUser = { ...currentUser, credit: data.credit_left };
        sessionStorage.setItem("user", JSON.stringify(updatedUser));
      }

      // ✅ Bus success modal dikha — DB mein save ho chuka backend pe
      setShowSuccess(true);
      resetForm();

    } catch (err) {
      console.log("ERROR:", err);
      showToast("Server error — please try again", "error");
    }
    setLoading(false);
  };

  const handleSendClick = () => {
    // ⏰ 10 AM - 6 PM (IST) ke bahar campaign block
    if (!isCampaignTimeAllowed()) {
      showToast(TIME_BLOCK_MESSAGE, "warning");
      return;
    }

    if (!campaignName || !numbers || !message) {
      showToast("Please fill all fields", "warning");
      return;
    }

    // DP Campaign:
    // 1–10 = Testing allowed
    // 11–4999 = Not allowed
    // 5000+ = Allowed
    if (validCount > 10 && validCount < 5000) {
      showToast(
        `DP Campaign requires minimum 5,000 numbers. Current: ${validCount}`,
        "error"
      );
      return;
    }

    setShowConfirm(true);
  };

  // ===============================
  // RENDER
  // ===============================
  return (
    <div className="min-h-screen bg-[#f1f1f1] relative">

      {/* ── MODAL ANIMATIONS + STATS BADGE + TOAST CSS ───────────────────────── */}
      <style>{`
        @keyframes wc-backdrop-in {
          from { opacity: 0; }
          to   { opacity: 1; }
        }
        @keyframes wc-slide-up {
          from { opacity: 0; transform: translateY(40px) scale(0.94); }
          to   { opacity: 1; transform: translateY(0)    scale(1);    }
        }
        @keyframes wc-check-pop {
          0%   { transform: scale(0) rotate(-15deg); }
          65%  { transform: scale(1.25) rotate(6deg); }
          100% { transform: scale(1)   rotate(0deg); }
        }
        @keyframes wc-pulse-ring {
          0%,100% { box-shadow: 0 0 0 0   #4DBD7455, 0 6px 24px #4DBD7433; }
          50%     { box-shadow: 0 0 0 10px transparent, 0 6px 24px #4DBD7455; }
        }
        @keyframes wc-shimmer {
          0%   { background-position: -300% center; }
          100% { background-position:  300% center; }
        }
        @keyframes wc-spin {
          to { transform: rotate(360deg); }
        }
        .wc-backdrop { animation: wc-backdrop-in 0.22s ease forwards; }
        .wc-modal    { animation: wc-slide-up 0.38s cubic-bezier(0.34,1.3,0.64,1) forwards; }
        .wc-check-icon {
          animation: wc-check-pop 0.45s cubic-bezier(0.34,1.5,0.64,1) forwards,
                     wc-pulse-ring 2.2s ease-in-out 0.45s infinite;
        }
        .wc-btn-send {
          position: relative; overflow: hidden;
          transition: transform 0.18s cubic-bezier(0.34,1.4,0.64,1), box-shadow 0.18s ease !important;
        }
        .wc-btn-send:hover:not(:disabled) {
          transform: translateY(-2px) scale(1.03) !important;
          box-shadow: 0 8px 24px #20A8D866 !important;
        }
        .wc-btn-send:active:not(:disabled) { transform: translateY(0) scale(0.98) !important; }
        .wc-btn-send::after {
          content: ""; position: absolute; inset: 0;
          background: linear-gradient(105deg, transparent 40%, rgba(255,255,255,0.22) 50%, transparent 60%);
          background-size: 300% 100%;
          animation: wc-shimmer 2.8s infinite;
          pointer-events: none;
        }
        .wc-btn-cancel {
          transition: transform 0.15s ease, box-shadow 0.15s ease, background 0.15s ease !important;
        }
        .wc-btn-cancel:hover {
          transform: translateY(-1px) !important;
          box-shadow: 0 5px 16px #F86C6B55 !important;
          background: #e85555 !important;
        }
        .wc-btn-cancel:active { transform: translateY(0) scale(0.98) !important; }
        .wc-btn-ok {
          transition: transform 0.15s ease, box-shadow 0.15s ease !important;
        }
        .wc-btn-ok:hover {
          transform: translateY(-2px) !important;
          box-shadow: 0 8px 24px #20A8D866 !important;
        }
        .wc-btn-ok:active { transform: translateY(0) scale(0.98) !important; }
        .wc-spinner {
          display: inline-block; width: 13px; height: 13px;
          border: 2px solid rgba(255,255,255,0.35); border-top-color: #fff;
          border-radius: 50%; animation: wc-spin 0.7s linear infinite;
        }

        /* 🔥 Stats badges next to campaign name */
        .camp-header-row { display: flex; align-items: center; flex-wrap: wrap; gap: 16px; }
        .camp-stats-row { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; animation: statsFadeIn .25s ease; }
        .camp-stat-badge {
          display: inline-flex; align-items: center; color: #fff; font-size: 13px; font-weight: 500;
          padding: 8px 14px; border-radius: 6px; white-space: nowrap;
          box-shadow: 0 1px 3px rgba(0,0,0,.12);
          transition: transform 0.2s ease;
        }
        .camp-stat-badge:hover { transform: scale(1.03); }
        button.camp-stat-badge { cursor: pointer; border: none; }
        @keyframes statsFadeIn { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: translateY(0); } }
        @media (max-width: 700px) {
          .camp-header-row { flex-direction: column; align-items: stretch; }
        }

        /* Smoother input focus glow */
        .wc-input, .wc-textarea {
          transition: border-color 0.18s ease, box-shadow 0.18s ease;
        }
        .wc-input:focus, .wc-textarea:focus {
          border-color: #20A8D8 !important;
          box-shadow: 0 0 0 3px #20A8D822;
          outline: none;
        }

        /* ═════════════════════════════ TOASTS ═════════════════════════════ */
        @keyframes toast-in {
          from { opacity: 0; transform: translateX(60px) scale(0.95); }
          to   { opacity: 1; transform: translateX(0)     scale(1);   }
        }
        @keyframes toast-shrink {
          from { width: 100%; }
          to   { width: 0%; }
        }
        .wc-toast {
          animation: toast-in 0.32s cubic-bezier(0.34, 1.3, 0.64, 1) forwards;
        }
        .wc-toast-bar {
          animation: toast-shrink 3.8s linear forwards;
        }
      `}</style>

      {/* ══════════════════════════════════════════ */}
      {/* 🔔 TOAST STACK                             */}
      {/* ══════════════════════════════════════════ */}
      <div className="fixed top-5 right-5 z-[70] flex flex-col gap-2.5 w-[320px] max-w-[90vw]">
        {toasts.map((t) => {
          const style = TOAST_STYLES[t.type] || TOAST_STYLES.error;
          return (
            <div
              key={t.id}
              className="wc-toast"
              style={{
                background: style.bg,
                border: `1px solid ${style.accent}33`,
                borderLeft: `4px solid ${style.accent}`,
                borderRadius: 12,
                boxShadow: `0 10px 30px rgba(0,0,0,0.12), 0 0 0 4px ${style.ring}`,
                padding: "12px 14px",
                display: "flex",
                alignItems: "flex-start",
                gap: 10,
                position: "relative",
                overflow: "hidden",
              }}
            >
              <div style={{
                width: 22, height: 22, borderRadius: "50%",
                background: style.accent, color: "#fff",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 12, fontWeight: 800, flexShrink: 0, marginTop: 1,
              }}>{style.icon}</div>
              <div style={{ flex: 1, fontSize: 13, color: "#2b3948", lineHeight: 1.4, fontWeight: 500 }}>
                {t.message}
              </div>
              <button
                onClick={() => dismissToast(t.id)}
                style={{
                  background: "transparent", border: "none", cursor: "pointer",
                  color: "#9aa5b1", fontSize: 15, lineHeight: 1, padding: 0, flexShrink: 0,
                }}
              >✕</button>
              <div style={{
                position: "absolute", bottom: 0, left: 0, height: 3,
                background: style.accent, opacity: 0.55,
              }} className="wc-toast-bar" />
            </div>
          );
        })}
      </div>

      {/* ══════════════════════════════════════════ */}
      {/* 🔥 ARE YOU SURE OVERLAY                   */}
      {/* ══════════════════════════════════════════ */}
      {showConfirm && (
        <div
          className="wc-backdrop fixed inset-0 z-50 flex items-center justify-center"
          style={{ backgroundColor: "rgba(0,0,0,0.52)", backdropFilter: "blur(5px)" }}
        >
          <div
            className="wc-modal"
            style={{
              width: 420,
              background: "linear-gradient(150deg, #ffffff 0%, #f5f8fc 100%)",
              borderRadius: 20,
              border: "1px solid #dde6f0",
              boxShadow:
                "0 32px 80px rgba(0,0,0,0.20)," +
                "0 0 0 1px rgba(255,255,255,0.85) inset," +
                "0 2px 0 rgba(255,255,255,0.9) inset",
              padding: "36px 32px 28px",
              display: "flex", flexDirection: "column", alignItems: "center",
            }}
          >
            <div style={{
              width: 54, height: 54, borderRadius: "50%",
              background: "linear-gradient(135deg, #20A8D8, #1591bb)",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 22, marginBottom: 14,
              boxShadow: "0 6px 20px #20A8D844, 0 0 0 6px #20A8D811",
            }}>📤</div>

            <h2 style={{ fontSize: 21, fontWeight: 700, color: "#1c2b3a", margin: "0 0 5px" }}>
              Are You Sure?
            </h2>
            <p style={{ color: "#9aa5b1", fontSize: 12.5, margin: "0 0 18px", textAlign: "center" }}>
              Review your campaign before sending
            </p>

            <div style={{
              width: "100%",
              background: "#eef5fb", border: "1px solid #cce0f0",
              borderRadius: 12, padding: "11px 16px",
              fontSize: 13, color: "#445", textAlign: "center",
              lineHeight: 1.9, marginBottom: 22,
            }}>
              📋 <b style={{ color: "#1c2b3a" }}>{campaignName}</b>
              &nbsp;&nbsp;·&nbsp;&nbsp;
              📞 <b style={{ color: "#20A8D8" }}>{numberList.length}</b> numbers
              {dp && <> &nbsp;·&nbsp; 👤 DP</>}
              {attachment && (
                <> &nbsp;·&nbsp; {attachment.type.startsWith("image/") ? "🖼️ image" : attachment.type.startsWith("video/") ? "🎬 video" : "📄 pdf"}</>
              )}
              {linkUrl && <> &nbsp;·&nbsp; 🔗 link</>}
              {callNumber && <> &nbsp;·&nbsp; 📞 call</>}
            </div>

            <div style={{ display: "flex", gap: 10, width: "100%" }}>
              <button
                onClick={sendCampaign}
                disabled={loading}
                className="wc-btn-send"
                style={{
                  flex: 1, padding: "12px 0",
                  background: "linear-gradient(135deg, #20A8D8, #1591bb)",
                  color: "#fff", border: "none", borderRadius: 10,
                  fontWeight: 700, fontSize: 13.5, cursor: "pointer",
                  boxShadow: "0 4px 14px #20A8D844",
                  display: "flex", alignItems: "center", justifyContent: "center", gap: 7,
                }}
              >
                {loading ? <><span className="wc-spinner" /> Sending…</> : "✅ Yes, Send!"}
              </button>
              <button
                onClick={() => setShowConfirm(false)}
                className="wc-btn-cancel"
                style={{
                  flex: 1, padding: "12px 0",
                  background: "#F86C6B", color: "#fff",
                  border: "none", borderRadius: 10,
                  fontWeight: 700, fontSize: 13.5, cursor: "pointer",
                }}
              >✕ Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════ */}
      {/* 🔥 CAMPAIGN SEND SUCCESS OVERLAY           */}
      {/* ══════════════════════════════════════════ */}
      {showSuccess && (
        <div
          className="wc-backdrop fixed inset-0 z-50 flex items-center justify-center"
          style={{ backgroundColor: "rgba(0,0,0,0.52)", backdropFilter: "blur(5px)" }}
        >
          <div
            className="wc-modal"
            style={{
              width: 400,
              background: "linear-gradient(150deg, #ffffff 0%, #f3fdf7 100%)",
              borderRadius: 20,
              border: "1px solid #c5ebd5",
              boxShadow:
                "0 32px 80px rgba(0,0,0,0.18)," +
                "0 0 0 1px rgba(255,255,255,0.9) inset," +
                "0 2px 0 rgba(255,255,255,0.95) inset",
              padding: "40px 32px 32px",
              display: "flex", flexDirection: "column", alignItems: "center",
            }}
          >
            <div
              className="wc-check-icon"
              style={{
                width: 64, height: 64, borderRadius: "50%",
                background: "linear-gradient(135deg, #4DBD74, #28a745)",
                display: "flex", alignItems: "center", justifyContent: "center",
                color: "#fff", fontSize: 28, fontWeight: 900,
                marginBottom: 20,
              }}
            >✓</div>

            <h1 style={{ fontSize: 25, fontWeight: 800, color: "#1c2b3a", margin: "0 0 7px", letterSpacing: "-0.02em" }}>
              Campaign Sent!
            </h1>
            <p style={{ color: "#9aa5b1", fontSize: 12.5, margin: "0 0 26px", textAlign: "center" }}>
              Your campaign has been submitted successfully
            </p>

            <div style={{
              width: "80%", height: 1,
              background: "linear-gradient(90deg, transparent, #b8e8cb, transparent)",
              marginBottom: 24,
            }} />

            <button
              onClick={() => setShowSuccess(false)}
              className="wc-btn-ok"
              style={{
                padding: "13px 38px",
                background: "linear-gradient(135deg, #20A8D8, #1591bb)",
                color: "#fff", border: "none", borderRadius: 10,
                fontWeight: 700, fontSize: 13.5, cursor: "pointer",
                boxShadow: "0 4px 14px #20A8D844",
              }}
            >🚀 Send Another Campaign</button>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════ */}
      {/* MAIN FORM                                              */}
      {/* ══════════════════════════════════════════════════════ */}
      <div className={`transition-all duration-200 ${(showConfirm || showSuccess) ? "pointer-events-none select-none opacity-40" : ""}`}>

        {/* 🚀 PREMIUM DP CAMPAIGN ANIMATED NOTICE */}
        <div className="dp-premium-notice">

          {/* Background Glow */}
          <div className="dp-glow dp-glow-1"></div>
          <div className="dp-glow dp-glow-2"></div>

          {/* Moving Content */}
          <div className="dp-premium-track">

            {/* Animated Boy */}
            <div className="dp-boy-wrapper">

              <div className="dp-boy">
                <div className="dp-boy-shadow"></div>

                <div className="dp-boy-head">👨🏻‍💻</div>

                <div className="dp-boy-body">
                  <span className="dp-arm dp-arm-back"></span>
                  <span className="dp-arm dp-arm-front"></span>
                </div>

                {/* Walking legs */}
                <div className="dp-leg dp-leg-left"></div>
                <div className="dp-leg dp-leg-right"></div>
              </div>

              {/* Rope */}
              <div className="dp-rope">
                <span></span>
                <span></span>
                <span></span>
              </div>

            </div>

            {/* Premium Notice Card */}
            <div className="dp-premium-card">

              <div className="dp-live-dot"></div>

              <div className="dp-main-icon">
                🚀
              </div>

              <div className="dp-content">

                <div className="dp-heading">
                  WAPP DP CAMPAIGN
                  <span className="dp-live-badge">
                    LIVE
                  </span>


                  <div className="dp-rules">

                    <span className="dp-rule production">
                      🚀 MINIMUM
                      <strong>5,000 valid numbers are required to run a DP Campaign</strong>
                    </span>

                    <span className="dp-separator">✦</span>

                    <span className="dp-rule testing">
                      🧪 REQUIREMENT
                      <strong>A minimum of 5,000 valid numbers is required before submission</strong>
                    </span>

                    <span className="dp-separator">✦</span>

                    <span className="dp-rule timing">
                      ⏰ <strong>Campaign Processing: 10 AM – 6 PM</strong>
                    </span>

                  </div>
                </div>



              </div>

              {/* Shine */}
              <div className="dp-card-shine"></div>

            </div>

            {/* Floating Particles */}
            <span className="dp-particle p1">✦</span>
            <span className="dp-particle p2">•</span>
            <span className="dp-particle p3">✦</span>
            <span className="dp-particle p4">•</span>

          </div>

          <style>
            {`

      /* =========================================
         PREMIUM DP NOTICE
      ========================================= */

      .dp-premium-notice {
        width: 100%;
        height: 66px;
        position: relative;
        overflow: hidden;

        display: flex;
        align-items: center;

        background:
          radial-gradient(
            circle at 20% 50%,
            rgba(32,168,216,0.13),
            transparent 35%
          ),
          radial-gradient(
            circle at 80% 50%,
            rgba(99,102,241,0.10),
            transparent 35%
          ),
          linear-gradient(
            90deg,
            #f3fbff,
            #ffffff,
            #f4f9ff
          );

        border-top: 1px solid rgba(32,168,216,0.25);
        border-bottom: 1px solid rgba(32,168,216,0.25);

        box-shadow:
          inset 0 1px 0 rgba(255,255,255,0.9),
          0 4px 18px rgba(32,168,216,0.08);
      }


      /* =========================================
         BACKGROUND GLOW
      ========================================= */

      .dp-glow {
        position: absolute;
        width: 180px;
        height: 180px;

        border-radius: 50%;

        filter: blur(45px);

        pointer-events: none;

        animation: dpGlowMove 5s ease-in-out infinite alternate;
      }

      .dp-glow-1 {
        left: 5%;
        top: -100px;
        background: rgba(32,168,216,0.12);
      }

      .dp-glow-2 {
        right: 8%;
        bottom: -110px;
        background: rgba(99,102,241,0.10);
        animation-delay: 1.5s;
      }


      /* =========================================
         MOVING TRACK
      ========================================= */

      .dp-premium-track {
        position: absolute;

        display: flex;
        align-items: center;

        width: max-content;

        white-space: nowrap;

        animation:
          dpPremiumMove
          20s
          linear
          infinite;

        will-change: transform;
      }


      /* =========================================
         BOY WRAPPER
      ========================================= */

      .dp-boy-wrapper {
        display: flex;
        align-items: center;

        margin-right: 4px;

        position: relative;

        z-index: 5;

        animation:
          dpPullBounce
          0.65s
          ease-in-out
          infinite
          alternate;
      }


      /* =========================================
         BOY
      ========================================= */

      .dp-boy {
        width: 48px;
        height: 52px;

        position: relative;

        display: flex;
        justify-content: center;
        align-items: center;
      }

      .dp-boy-head {
        position: absolute;

        top: -4px;
        left: 5px;

        font-size: 29px;

        z-index: 3;

        filter:
          drop-shadow(
            0 3px 4px rgba(0,0,0,0.16)
          );

        animation:
          dpHeadMove
          0.65s
          ease-in-out
          infinite
          alternate;
      }


      /* Body */
      .dp-boy-body {
        position: absolute;

        width: 19px;
        height: 23px;

        left: 14px;
        top: 25px;

        background:
          linear-gradient(
            135deg,
            #1e293b,
            #334155
          );

        border-radius:
          8px 8px 5px 5px;

        box-shadow:
          0 3px 7px rgba(0,0,0,0.16);
      }


      /* Arms */
      .dp-arm {
        position: absolute;

        width: 17px;
        height: 5px;

        background: #334155;

        border-radius: 10px;

        top: 5px;
      }

      .dp-arm-front {
        right: -11px;

        transform:
          rotate(-17deg);

        transform-origin: left center;

        animation:
          dpArmPull
          0.55s
          ease-in-out
          infinite
          alternate;
      }

      .dp-arm-back {
        left: -8px;

        transform:
          rotate(25deg);
      }


      /* Legs */
      .dp-leg {
        position: absolute;

        width: 6px;
        height: 17px;

        background: #1e293b;

        border-radius: 5px;

        top: 43px;

        transform-origin: top center;
      }

      .dp-leg-left {
        left: 15px;

        animation:
          dpWalkLeft
          0.55s
          ease-in-out
          infinite
          alternate;
      }

      .dp-leg-right {
        left: 27px;

        animation:
          dpWalkRight
          0.55s
          ease-in-out
          infinite
          alternate;
      }


      /* =========================================
         ROPE
      ========================================= */

      .dp-rope {
        width: 54px;
        height: 4px;

        position: relative;

        margin-left: -1px;

        background:
          linear-gradient(
            90deg,
            #475569,
            #94a3b8
          );

        border-radius: 10px;

        transform:
          rotate(-4deg);

        transform-origin: left center;

        box-shadow:
          0 1px 3px rgba(0,0,0,0.18);

        animation:
          dpRopePull
          0.5s
          ease-in-out
          infinite
          alternate;
      }

      .dp-rope span {
        position: absolute;

        width: 6px;
        height: 6px;

        border-radius: 50%;

        background: #20A8D8;

        top: -1px;

        animation:
          dpRopeDot
          1s
          linear
          infinite;
      }

      .dp-rope span:nth-child(1) {
        left: 8px;
      }

      .dp-rope span:nth-child(2) {
        left: 26px;
        animation-delay: .2s;
      }

      .dp-rope span:nth-child(3) {
        left: 44px;
        animation-delay: .4s;
      }


      /* =========================================
         PREMIUM CARD
      ========================================= */

      .dp-premium-card {
        height: 43px;

        min-width: 620px;

        position: relative;

        display: flex;
        align-items: center;

        padding:
          0 22px 0 14px;

        gap: 11px;

        overflow: hidden;

        border-radius: 15px;

        background:
          linear-gradient(
            135deg,
            rgba(255,255,255,0.98),
            rgba(243,250,255,0.97)
          );

        border:
          1px solid rgba(32,168,216,0.28);

        box-shadow:
          0 8px 25px rgba(32,168,216,0.13),
          inset 0 1px 0 rgba(255,255,255,0.95);

        backdrop-filter: blur(10px);

        transform:
          translateY(-1px);
      }


      /* Left live dot */
      .dp-live-dot {
        width: 8px;
        height: 8px;

        flex-shrink: 0;

        border-radius: 50%;

        background: #20A8D8;

        box-shadow:
          0 0 0 4px rgba(32,168,216,0.12),
          0 0 14px rgba(32,168,216,0.6);

        animation:
          dpLivePulse
          1.2s
          ease-in-out
          infinite;
      }


      /* Rocket */
      .dp-main-icon {
        font-size: 19px;

        filter:
          drop-shadow(
            0 3px 4px rgba(32,168,216,0.22)
          );

        animation:
          dpRocket
          1.7s
          ease-in-out
          infinite;
      }


      /* Content */
      .dp-content {
        display: flex;
        flex-direction: column;

        justify-content: center;

        gap: 2px;
      }


      /* Heading */
      .dp-heading {
        display: flex;
        align-items: center;

        gap: 8px;

        font-size: 14px;

        font-weight: 900;

        letter-spacing: 1px;

        color: #172033;
      }


      /* LIVE Badge */
      .dp-live-badge {
        font-size: 8px;

        padding:
          2px 7px;

        border-radius: 20px;

        color: white;

        background:
          linear-gradient(
            135deg,
            #20A8D8,
            #6366f1
          );

        box-shadow:
          0 3px 8px rgba(32,168,216,0.25);

        animation:
          dpBadgePulse
          1.5s
          ease-in-out
          infinite;
      }


      /* Rules */
      .dp-rules {
        display: flex;
        align-items: center;

        gap: 10px;

        font-size: 10px;

        font-weight: 700;
      }

      .dp-rule {
        display: flex;
        align-items: center;

        gap: 5px;
      }

      .dp-rule strong {
        font-weight: 900;
      }

      .testing {
        color: #0891b2;
      }

      .production {
        color: #e11d48;
      }

      .timing {
        color: #475569;
      }


      /* Separators */
      .dp-separator {
        color: #b7c4d0;

        font-size: 15px;

        animation:
          dpSeparatorGlow
          2s
          ease-in-out
          infinite;
      }


      /* =========================================
         CARD SHINE
      ========================================= */

      .dp-card-shine {
        position: absolute;

        top: 0;
        left: -120px;

        width: 80px;
        height: 100%;

        background:
          linear-gradient(
            90deg,
            transparent,
            rgba(255,255,255,0.8),
            transparent
          );

        transform:
          skewX(-20deg);

        animation:
          dpShine
          3.5s
          ease-in-out
          infinite;
      }


      /* =========================================
         FLOATING PARTICLES
      ========================================= */

      .dp-particle {
        position: absolute;

        font-size: 12px;

        color: #20A8D8;

        opacity: .5;

        pointer-events: none;
      }

      .p1 {
        margin-left: 30px;

        animation:
          dpParticle 2.5s
          ease-in-out
          infinite;
      }

      .p2 {
        margin-left: 230px;

        animation:
          dpParticle 3s
          ease-in-out
          infinite
          .4s;
      }

      .p3 {
        margin-left: 500px;

        animation:
          dpParticle 2.7s
          ease-in-out
          infinite
          .8s;
      }

      .p4 {
        margin-left: 730px;

        animation:
          dpParticle 3.2s
          ease-in-out
          infinite
          1s;
      }


      /* =========================================
         ANIMATIONS
      ========================================= */

      @keyframes dpPremiumMove {

        0% {
          transform:
            translateX(100vw);
        }

        100% {
          transform:
            translateX(-850px);
        }

      }


      @keyframes dpPullBounce {

        0% {
          transform:
            translateY(2px)
            rotate(-1deg);
        }

        100% {
          transform:
            translateY(-3px)
            rotate(1deg);
        }

      }


      @keyframes dpHeadMove {

        0% {
          transform:
            rotate(-3deg);
        }

        100% {
          transform:
            rotate(3deg);
        }

      }


      @keyframes dpArmPull {

        0% {
          transform:
            rotate(-12deg);
        }

        100% {
          transform:
            rotate(-25deg);
        }

      }


      @keyframes dpWalkLeft {

        0% {
          transform:
            rotate(18deg);
        }

        100% {
          transform:
            rotate(-18deg);
        }

      }


      @keyframes dpWalkRight {

        0% {
          transform:
            rotate(-18deg);
        }

        100% {
          transform:
            rotate(18deg);
        }

      }


      @keyframes dpRopePull {

        0% {
          transform:
            rotate(-7deg)
            scaleX(.92);
        }

        100% {
          transform:
            rotate(4deg)
            scaleX(1);
        }

      }


      @keyframes dpRopeDot {

        0% {
          opacity: .2;
          transform: scale(.6);
        }

        50% {
          opacity: 1;
          transform: scale(1.2);
        }

        100% {
          opacity: .2;
          transform: scale(.6);
        }

      }


      @keyframes dpLivePulse {

        0%,100% {
          transform: scale(1);
          box-shadow:
            0 0 0 4px rgba(32,168,216,.12),
            0 0 10px rgba(32,168,216,.45);
        }

        50% {
          transform: scale(1.35);
          box-shadow:
            0 0 0 7px rgba(32,168,216,.06),
            0 0 20px rgba(32,168,216,.7);
        }

      }


      @keyframes dpRocket {

        0%,100% {
          transform:
            translateY(0)
            rotate(0deg);
        }

        50% {
          transform:
            translateY(-3px)
            rotate(-4deg);
        }

      }


      @keyframes dpBadgePulse {

        0%,100% {
          transform: scale(1);
        }

        50% {
          transform: scale(1.08);
        }

      }


      @keyframes dpSeparatorGlow {

        0%,100% {
          opacity: .4;
        }

        50% {
          opacity: 1;
        }

      }


      @keyframes dpShine {

        0% {
          left: -120px;
        }

        45%,100% {
          left: 750px;
        }

      }


      @keyframes dpParticle {

        0%,100% {
          transform:
            translateY(6px)
            scale(.7);

          opacity: .15;
        }

        50% {
          transform:
            translateY(-8px)
            scale(1.2);

          opacity: .8;
        }

      }


      @keyframes dpGlowMove {

        0% {
          transform:
            translateX(-20px)
            scale(.9);
        }

        100% {
          transform:
            translateX(40px)
            scale(1.1);
        }

      }


      /* =========================================
         MOBILE
      ========================================= */

      @media (max-width: 700px) {

        .dp-premium-notice {
          height: 58px;
        }

        .dp-premium-card {
          min-width: 540px;
          height: 39px;

          padding:
            0 16px 0 11px;

          gap: 8px;
        }

        .dp-boy {
          transform: scale(.85);
        }

        .dp-rope {
          width: 40px;
        }

        .dp-heading {
          font-size: 16px;
        }

        .dp-rules {
          font-size: 15px;
          gap: 6px;
        }

        .dp-main-icon {
          font-size: 16px;
        }

        .dp-live-dot {
          width: 6px;
          height: 6px;
        }

      }


      /* =========================================
         REDUCE MOTION ACCESSIBILITY
      ========================================= */

      @media (prefers-reduced-motion: reduce) {

        .dp-premium-track,
        .dp-boy-wrapper,
        .dp-boy-head,
        .dp-arm,
        .dp-leg,
        .dp-rope,
        .dp-rope span,
        .dp-live-dot,
        .dp-main-icon,
        .dp-live-badge,
        .dp-separator,
        .dp-card-shine,
        .dp-particle,
        .dp-glow {
          animation: none !important;
        }

      }

    `}
          </style>

        </div>

        <div className="p-6">
          <div className="bg-white border border-gray-300 rounded">

            <div className="px-4 py-3 text-[18px] font-semibold text-gray-800 bg-[#f0f3f5] flex items-center gap-2">
              <FaComments /> Wapp DP Campaign
            </div>

            <div className="p-4">

              {/* CAMPAIGN NAME + LIVE STATS + CLEAN BUTTON */}
              <div className="camp-header-row mb-5">
                <div className="flex">
                  <div className="bg-[#F86C6B] text-white px-4 py-2 text-[15px] flex items-center whitespace-nowrap">
                    Campaign Name
                  </div>
                  <input
                    value={campaignName}
                    onChange={(e) => setCampaignName(e.target.value)}
                    placeholder="Enter campaign name..."
                    className="wc-input border border-gray-300 w-[320px] h-[38px] px-3 outline-none"
                  />
                </div>

                {(validCount > 0 || invalidCount > 0 || duplicateCount > 0) && (
                  <div className="camp-stats-row">
                    <span className="camp-stat-badge bg-[#20A8D8]">
                      Total Valid:<b className="ml-1">{validCount}</b>
                    </span>
                    <span className="camp-stat-badge bg-[#F0AD4E]">
                      Duplicate:<b className="ml-1">{duplicateCount}</b>
                    </span>
                    <span className="camp-stat-badge bg-[#F86C6B]">
                      Invalid:<b className="ml-1">{invalidCount}</b>
                    </span>
                    {justCleaned && (
                      <span className="camp-stat-badge bg-indigo-500">
                        ✓ List Cleaned
                      </span>
                    )}
                    {(invalidCount > 0 || duplicateCount > 0) && (
                      <button
                        type="button"
                        onClick={cleanNumbersField}
                        className="camp-stat-badge bg-white text-gray-600 border border-gray-300 hover:bg-gray-100"
                      >
                        🧹 Clean Now
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="flex gap-5">

                {/* LEFT — NUMBERS */}
                <div className="w-[22%]">
                  <p className="mb-1 text-[18px]">Numbers:
                  </p>
                  <textarea
                    value={numbers}
                    onFocus={(e) => {
                      // Cursor hamesha last mein rahega
                      const length = e.target.value.length;
                      setTimeout(() => {
                        e.target.setSelectionRange(length, length);
                      }, 0);
                    }}
                    onClick={(e) => {
                      // Beech mein click karne par bhi cursor last mein jayega
                      const length = e.target.value.length;
                      setTimeout(() => {
                        e.target.setSelectionRange(length, length);
                      }, 0);
                    }}
                    onChange={(e) => {
                      setNumbers(e.target.value);
                    }}
                    onPaste={() => {
                      setTimeout(() => {
                        cleanNumbersField();

                        // Paste ke baad cursor last mein
                        const textarea = document.activeElement;
                        if (textarea && textarea.tagName === "TEXTAREA") {
                          const length = textarea.value.length;
                          textarea.setSelectionRange(length, length);
                        }
                      }, 0);
                    }}
                    onBlur={cleanNumbersField}
                    className="wc-textarea w-full h-[500px] border border-green-400 rounded px-2 py-2 text-[13px] outline-none resize-none"
                  />
                </div>

                {/* RIGHT */}
                <div className="w-[78%]">
                  <p className="mb-1 text-[18px]">Message:</p>
                  <textarea
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Type your WhatsApp message here..."
                    className="wc-textarea w-full h-[190px] border border-green-400 rounded px-2 py-2 text-[13px] outline-none resize-none mb-3"
                  />

                  {/* 🔥 DP UPLOAD */}
                  <div className="border border-gray-300 rounded overflow-hidden mb-2 transition-shadow duration-200 hover:shadow-sm">
                    <div className="bg-[#F86C6B] text-white px-4 py-2 text-[13px] font-semibold flex justify-between items-center">
                      <span>👤 DP Image — Profile picture set hogi (Max 1MB)</span>
                      {dp && (
                        <button
                          onClick={() => { setDp(null); if (dpRef.current) dpRef.current.value = ""; }}
                          className="text-white text-xs bg-black bg-opacity-30 hover:bg-opacity-45 px-2 py-0.5 rounded transition-colors duration-150"
                        >✕ Remove</button>
                      )}
                    </div>
                    <div className="bg-gray-100 px-3 py-3 flex items-center gap-3 flex-wrap">
                      <input
                        ref={dpRef}
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const f = e.target.files[0];
                          if (!f) return;
                          if (f.size > 1 * 1024 * 1024) { showToast("DP must be under 1MB", "warning"); return; }
                          setDp(f);
                        }}
                        className="text-[13px]"
                      />
                      {dp && (
                        <img
                          src={URL.createObjectURL(dp)}
                          alt="DP preview"
                          className="w-12 h-12 rounded-full object-cover border-2 border-[#F86C6B] transition-transform duration-200 hover:scale-105"
                        />
                      )}
                    </div>
                  </div>

                  {/* TWO CTA BUTTONS */}
                  <div className="space-y-2 mb-2">
                    <div className="flex">
                      <div className="bg-[#f0f3f5] border border-gray-300 px-4 py-2 text-[13px] text-gray-600 rounded-l">
                        Link
                      </div>
                      <input
                        value={linkLabel}
                        onChange={(e) => setLinkLabel(e.target.value)}
                        placeholder="Visit Now"
                        className="wc-input border-y border-gray-300 px-3 w-[205px] text-[13px] outline-none"
                      />
                      <input
                        value={linkUrl}
                        onChange={(e) => setLinkUrl(e.target.value)}
                        placeholder="http://"
                        className="wc-input border border-gray-300 rounded-r px-3 flex-1 text-[13px] outline-none"
                      />
                    </div>

                    <div className="flex">
                      <div className="bg-[#f0f3f5] border border-gray-300 px-4 py-2 text-[13px] text-gray-600 rounded-l">
                        Call
                      </div>
                      <input
                        value={callLabel}
                        onChange={(e) => setCallLabel(e.target.value)}
                        placeholder="Call Now"
                        className="wc-input border-y border-gray-300 px-3 w-[205px] text-[13px] outline-none"
                      />
                      <input
                        value={callNumber}
                        onChange={(e) => setCallNumber(e.target.value)}
                        placeholder="10 Digit number"
                        className="wc-input border border-gray-300 rounded-r px-3 flex-1 text-[13px] outline-none"
                      />
                    </div>
                  </div>

                  {/* SINGLE IMAGE / PDF / VIDEO UPLOAD */}
                  <SingleUploadBox />

                  {/* SUMMARY */}
                  {(dp || attachment || linkUrl || callNumber) && (
                    <div className="mt-3 p-3 bg-green-50 border border-green-300 rounded text-sm">
                      <b className="text-green-700">📎 Selected:</b>
                      <ul className="mt-1 text-green-600">
                        {dp && <li>👤 DP: {dp.name}</li>}
                        {attachment && <li>📎 File: {attachment.name}</li>}
                        {linkUrl && <li>🔗 Link: {linkUrl}</li>}
                        {callNumber && <li>📞 Call: {callNumber}</li>}
                      </ul>
                    </div>
                  )}
                </div>
              </div>

              {/* SEND BUTTON */}
              <button
                onClick={handleSendClick}
                disabled={loading}
                className="bg-[#20A8D8] hover:bg-[#1b8db8] text-white px-8 rounded-b-md py-3 disabled:opacity-50 flex items-center gap-2 transition-colors duration-150"
              >
                {loading ? <><span className="animate-spin">⏳</span> Sending...</> : " Send Now"}
              </button>

            </div>
          </div>
        </div>
      </div>
    </div>
  );
}