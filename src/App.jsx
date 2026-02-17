import { useState, useEffect } from "react";
import { initializeApp } from "firebase/app";
import {
  getFirestore,
  collection,
  doc,
  onSnapshot,
  setDoc,
  getDocs,
} from "firebase/firestore";

// ─── FIREBASE INIT ────────────────────────────────────────────────────────────
const firebaseConfig = {
  apiKey: "AIzaSyAyHwYucHuoMB76eO1dR7pQa9m_fBWMsVQ",
  authDomain: "the-book-90984.firebaseapp.com",
  projectId: "the-book-90984",
  storageBucket: "the-book-90984.firebasestorage.app",
  messagingSenderId: "374857158439",
  appId: "1:374857158439:web:0712ec062da132b9702302",
};

const firebaseApp = initializeApp(firebaseConfig);
const db = getFirestore(firebaseApp);

// ─── FIRESTORE HELPERS ────────────────────────────────────────────────────────
// Bets are stored as individual documents in a "bets" collection.
// Members are stored as individual documents in a "members" collection.
// This gives us real-time listeners and avoids the 1MB document size limit.

const betsCol    = () => collection(db, "bets");
const membersCol = () => collection(db, "members");
const betDoc     = (id) => doc(db, "bets", id);
const memberDoc  = (id) => doc(db, "members", id);

const saveBetToDb     = (bet)    => setDoc(betDoc(bet.id), bet);
const saveMemberToDb  = (member) => setDoc(memberDoc(member.id), member);

// ─── FONTS ───────────────────────────────────────────────────────────────────
const FontLoader = () => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Bebas+Neue&family=JetBrains+Mono:wght@400;500;700&family=DM+Sans:wght@300;400;500;600&display=swap');

    :root {
      --bg:        #07070F;
      --surface:   #0D0D1A;
      --surface2:  #13132A;
      --border:    #1C1C38;
      --border2:   #252548;
      --accent:    #C8FF00;
      --accent-dim:#8AB800;
      --win:       #00E87A;
      --loss:      #FF3355;
      --pending:   #FFB800;
      --void:      #555570;
      --text:      #EEEEFF;
      --text2:     #8888AA;
      --text3:     #555570;
      --font-display: 'Bebas Neue', sans-serif;
      --font-mono:    'JetBrains Mono', monospace;
      --font-body:    'DM Sans', sans-serif;
    }

    * { box-sizing: border-box; margin: 0; padding: 0; }

    body, #root {
      background: var(--bg);
      color: var(--text);
      font-family: var(--font-body);
      min-height: 100vh;
      -webkit-font-smoothing: antialiased;
    }

    ::-webkit-scrollbar { width: 4px; }
    ::-webkit-scrollbar-track { background: var(--bg); }
    ::-webkit-scrollbar-thumb { background: var(--border2); border-radius: 2px; }

    input, textarea, select {
      font-family: var(--font-body);
      background: var(--surface);
      border: 1px solid var(--border2);
      color: var(--text);
      border-radius: 6px;
      padding: 10px 12px;
      font-size: 14px;
      width: 100%;
      outline: none;
      transition: border-color 0.2s;
    }
    input:focus, textarea:focus, select:focus { border-color: var(--accent); }
    input::placeholder, textarea::placeholder { color: var(--text3); }
    select option { background: var(--surface2); }
    textarea { resize: vertical; min-height: 72px; }

    .chip {
      display: inline-flex; align-items: center; gap: 5px;
      padding: 5px 12px; border-radius: 20px; font-size: 12px;
      font-family: var(--font-mono); font-weight: 500; cursor: pointer;
      border: 1px solid var(--border2); background: var(--surface2);
      color: var(--text2); transition: all 0.15s; user-select: none;
    }
    .chip.active {
      border-color: var(--accent); color: var(--accent);
      background: rgba(200,255,0,0.08);
    }
    .chip:hover { border-color: var(--border2); color: var(--text); }
    .chip.active:hover { border-color: var(--accent); color: var(--accent); }

    @keyframes slideUp {
      from { opacity: 0; transform: translateY(16px); }
      to   { opacity: 1; transform: translateY(0); }
    }
    @keyframes fadeIn {
      from { opacity: 0; }
      to   { opacity: 1; }
    }
    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50%       { opacity: 0.5; }
    }
    .slide-up { animation: slideUp 0.3s ease forwards; }
    .fade-in  { animation: fadeIn 0.25s ease forwards; }
  `}</style>
);

// ─── UTILS ───────────────────────────────────────────────────────────────────
const uuid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

const daysUntil = (dateStr) => {
  const diff = new Date(dateStr) - new Date();
  return Math.ceil(diff / 86400000);
};

const daysProgress = (createdAt, resolutionDate) => {
  const total = new Date(resolutionDate) - new Date(createdAt);
  const elapsed = Date.now() - new Date(createdAt);
  return Math.min(100, Math.max(0, (elapsed / total) * 100));
};

const fmt = (d) =>
  new Date(d).toLocaleDateString("en-US", {
    month: "short", day: "numeric", year: "numeric",
  });

const statusColor = (status) =>
  ({ active: "var(--pending)", settled: "var(--win)", lost: "var(--loss)", void: "var(--void)" }[status] ||
    "var(--void)");

const statusLabel = (status) =>
  ({ active: "ACTIVE", settled: "SETTLED", void: "VOID" }[status] ||
    status.toUpperCase());

// ─── ONBOARDING MODAL ────────────────────────────────────────────────────────
const OnboardingModal = ({ members, onSelect, onAdd }) => {
  const [newName, setNewName] = useState("");
  return (
    <div
      style={{
        position: "fixed", inset: 0, background: "rgba(0,0,0,0.92)",
        display: "flex", alignItems: "center", justifyContent: "center",
        zIndex: 1000, padding: "24px",
      }}
      className="fade-in"
    >
      <div
        style={{
          background: "var(--surface)", border: "1px solid var(--border2)",
          borderRadius: "16px", padding: "36px 28px", maxWidth: "360px", width: "100%",
          boxShadow: "0 0 60px rgba(200,255,0,0.08)",
        }}
      >
        <div style={{ fontFamily: "var(--font-display)", fontSize: "42px", letterSpacing: "2px", color: "var(--accent)", marginBottom: "4px" }}>
          THE BOOK
        </div>
        <div style={{ color: "var(--text2)", fontSize: "13px", marginBottom: "28px", fontFamily: "var(--font-mono)" }}>
          WHO ARE YOU?
        </div>

        {members.length > 0 && (
          <div style={{ marginBottom: "20px" }}>
            <div style={{ fontSize: "11px", color: "var(--text3)", fontFamily: "var(--font-mono)", marginBottom: "10px", letterSpacing: "1px" }}>
              SELECT YOUR NAME
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
              {members.map((m) => (
                <button
                  key={m.id}
                  onClick={() => onSelect(m)}
                  style={{
                    padding: "8px 16px", borderRadius: "8px", border: "1px solid var(--border2)",
                    background: "var(--surface2)", color: "var(--text)", cursor: "pointer",
                    fontFamily: "var(--font-body)", fontSize: "14px", fontWeight: 500,
                    transition: "all 0.15s",
                  }}
                  onMouseEnter={(e) => { e.target.style.borderColor = "var(--accent)"; e.target.style.color = "var(--accent)"; }}
                  onMouseLeave={(e) => { e.target.style.borderColor = "var(--border2)"; e.target.style.color = "var(--text)"; }}
                >
                  {m.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <div style={{ fontSize: "11px", color: "var(--text3)", fontFamily: "var(--font-mono)", marginBottom: "8px", letterSpacing: "1px" }}>
          {members.length > 0 ? "OR ADD YOURSELF" : "ENTER YOUR NAME"}
        </div>
        <div style={{ display: "flex", gap: "8px" }}>
          <input
            placeholder="Your name..."
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && newName.trim() && onAdd(newName.trim())}
          />
          <button
            onClick={() => newName.trim() && onAdd(newName.trim())}
            style={{
              background: "var(--accent)", color: "#000", border: "none",
              borderRadius: "6px", padding: "10px 16px", cursor: "pointer",
              fontFamily: "var(--font-mono)", fontWeight: 700, fontSize: "14px", whiteSpace: "nowrap",
            }}
          >
            JOIN
          </button>
        </div>
      </div>
    </div>
  );
};

// ─── BET CARD ─────────────────────────────────────────────────────────────────
const BetCard = ({ bet, currentUser, onSettle, onClick, index }) => {
  const days = daysUntil(bet.resolutionDate);
  const progress = daysProgress(bet.createdAt, bet.resolutionDate);
  const color = statusColor(bet.status);
  const isOverdue = days < 0 && bet.status === "active";
  const isJudge = bet.judge === currentUser?.name;

  const winnerParty =
    bet.settlement?.outcome === "party_a"
      ? bet.parties[0]
      : bet.settlement?.outcome === "party_b"
      ? bet.parties[1]
      : null;
  const userIsInBet = bet.parties.some((p) => p.name === currentUser?.name);
  const userWon = winnerParty?.name === currentUser?.name;

  return (
    <div
      onClick={onClick}
      className="slide-up"
      style={{
        animationDelay: `${index * 60}ms`,
        background: "var(--surface)", border: "1px solid var(--border)",
        borderLeft: `3px solid ${color}`, borderRadius: "10px",
        padding: "14px 16px", cursor: "pointer", transition: "all 0.2s",
        position: "relative", overflow: "hidden",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = color;
        e.currentTarget.style.boxShadow = `0 0 20px ${color}18`;
        e.currentTarget.style.background = "var(--surface2)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = "var(--border)";
        e.currentTarget.style.boxShadow = "none";
        e.currentTarget.style.background = "var(--surface)";
      }}
    >
      {/* Top row */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "8px" }}>
        <div style={{ display: "flex", gap: "6px", alignItems: "center", flexWrap: "wrap" }}>
          {bet.category && (
            <span style={{ fontFamily: "var(--font-mono)", fontSize: "10px", color: "var(--text3)", letterSpacing: "1px", textTransform: "uppercase" }}>
              {bet.category}
            </span>
          )}
          {isOverdue && (
            <span style={{ fontFamily: "var(--font-mono)", fontSize: "10px", color: "var(--loss)", letterSpacing: "1px", animation: "pulse 1.5s infinite" }}>
              · OVERDUE
            </span>
          )}
        </div>
        <span style={{
          fontFamily: "var(--font-mono)", fontSize: "10px", letterSpacing: "1px",
          color: color, padding: "2px 7px", borderRadius: "4px",
          border: `1px solid ${color}44`, background: `${color}11`,
        }}>
          {bet.status === "settled" && winnerParty
            ? userIsInBet
              ? userWon ? "WON" : "LOST"
              : winnerParty.name.toUpperCase() + " WINS"
            : statusLabel(bet.status)}
        </span>
      </div>

      {/* Title */}
      <div style={{ fontWeight: 600, fontSize: "15px", color: "var(--text)", marginBottom: "6px", lineHeight: 1.3 }}>
        {bet.title}
      </div>

      {/* Parties */}
      <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "10px" }}>
        <span style={{ fontFamily: "var(--font-mono)", fontSize: "12px", color: "var(--accent)", fontWeight: 700 }}>
          {bet.parties[0]?.name}
        </span>
        <span style={{ color: "var(--text3)", fontSize: "11px" }}>vs</span>
        <span style={{ fontFamily: "var(--font-mono)", fontSize: "12px", color: "var(--text2)", fontWeight: 700 }}>
          {bet.parties[1]?.name || "TBD"}
        </span>
        {bet.judge && (
          <>
            <span style={{ color: "var(--border2)", fontSize: "10px" }}>·</span>
            <span style={{ fontSize: "11px", color: "var(--text3)" }}>Judge: {bet.judge}</span>
          </>
        )}
      </div>

      {/* Stakes */}
      {bet.stakes && (
        <div style={{ fontSize: "12px", color: "var(--text2)", marginBottom: "10px", fontFamily: "var(--font-mono)" }}>
          {bet.stakes.money?.amount ? `$${bet.stakes.money.amount}` : ""}
          {bet.stakes.money?.amount && (bet.stakes.goods || bet.stakes.custom) ? " + " : ""}
          {bet.stakes.goods || bet.stakes.custom || (!bet.stakes.money?.amount ? "Bragging rights" : "")}
        </div>
      )}

      {/* Progress + date */}
      {bet.status === "active" && (
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "5px" }}>
            <span style={{ fontSize: "11px", color: "var(--text3)", fontFamily: "var(--font-mono)" }}>
              {days > 0 ? `${days}d remaining` : days === 0 ? "Due today" : `${Math.abs(days)}d overdue`}
            </span>
            <span style={{ fontSize: "11px", color: "var(--text3)", fontFamily: "var(--font-mono)" }}>
              {fmt(bet.resolutionDate)}
            </span>
          </div>
          <div style={{ height: "3px", background: "var(--border2)", borderRadius: "2px", overflow: "hidden" }}>
            <div style={{
              height: "100%", width: `${progress}%`, borderRadius: "2px",
              background: isOverdue ? "var(--loss)" : progress > 80 ? "var(--pending)" : color,
              transition: "width 0.5s",
            }} />
          </div>
        </div>
      )}

      {bet.status === "settled" && bet.settlement && (
        <div style={{ fontSize: "11px", color: "var(--text3)", fontFamily: "var(--font-mono)" }}>
          Settled {fmt(bet.settlement.settledAt)} · Judged by {bet.settlement.judgedBy}
        </div>
      )}

      {isJudge && bet.status === "active" && (
        <div style={{ marginTop: "10px" }}>
          <button
            onClick={(e) => { e.stopPropagation(); onSettle(bet); }}
            style={{
              background: "rgba(200,255,0,0.1)", border: "1px solid var(--accent)",
              color: "var(--accent)", borderRadius: "6px", padding: "6px 12px",
              fontSize: "11px", fontFamily: "var(--font-mono)", fontWeight: 700,
              cursor: "pointer", letterSpacing: "0.5px",
            }}
          >
            ⚖️ SETTLE BET
          </button>
        </div>
      )}
    </div>
  );
};

// ─── BET DETAIL MODAL ─────────────────────────────────────────────────────────
const BetDetailModal = ({ bet, currentUser, onClose, onSettle }) => {
  const color = statusColor(bet.status);
  const isJudge = bet.judge === currentUser?.name;
  const winnerParty =
    bet.settlement?.outcome === "party_a"
      ? bet.parties[0]
      : bet.settlement?.outcome === "party_b"
      ? bet.parties[1]
      : null;

  return (
    <div
      style={{
        position: "fixed", inset: 0, background: "rgba(0,0,0,0.88)",
        zIndex: 500, display: "flex", alignItems: "flex-end", justifyContent: "center",
      }}
      className="fade-in"
      onClick={onClose}
    >
      <div
        style={{
          background: "var(--surface)", borderTop: `2px solid ${color}`,
          borderRadius: "16px 16px 0 0", padding: "24px 20px",
          width: "100%", maxWidth: "480px", maxHeight: "85vh", overflowY: "auto",
        }}
        className="slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "16px" }}>
          <div>
            {bet.category && (
              <div style={{ fontFamily: "var(--font-mono)", fontSize: "11px", color: "var(--text3)", letterSpacing: "1px", marginBottom: "4px" }}>
                {bet.category.toUpperCase()}
              </div>
            )}
            <div style={{ fontFamily: "var(--font-display)", fontSize: "28px", letterSpacing: "1px", lineHeight: 1.1, color: "var(--text)" }}>
              {bet.title}
            </div>
          </div>
          <button onClick={onClose} style={{ background: "none", border: "none", color: "var(--text3)", cursor: "pointer", fontSize: "20px", padding: "0 4px" }}>
            ✕
          </button>
        </div>

        {/* Contract block */}
        <div style={{ background: "var(--surface2)", border: "1px solid var(--border2)", borderRadius: "8px", padding: "16px", marginBottom: "16px" }}>
          <div style={{ fontSize: "11px", color: "var(--text3)", fontFamily: "var(--font-mono)", letterSpacing: "1px", marginBottom: "12px" }}>
            CONTRACT TERMS
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "12px" }}>
            {bet.parties.map((p, i) => (
              <div key={i} style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "6px", padding: "10px" }}>
                <div style={{ fontSize: "10px", color: "var(--text3)", fontFamily: "var(--font-mono)", letterSpacing: "1px", marginBottom: "4px" }}>
                  PARTY {i === 0 ? "A" : "B"}
                </div>
                <div style={{ fontWeight: 700, color: i === 0 ? "var(--accent)" : "var(--text2)", marginBottom: "4px", fontSize: "14px" }}>
                  {p.name}
                </div>
                <div style={{ fontSize: "12px", color: "var(--text2)" }}>{p.position}</div>
              </div>
            ))}
          </div>
          {bet.description && (
            <div style={{ fontSize: "13px", color: "var(--text2)", marginBottom: "10px", lineHeight: 1.5 }}>
              {bet.description}
            </div>
          )}
          {bet.resolutionCriteria && (
            <div style={{ fontSize: "12px", color: "var(--text3)", borderTop: "1px solid var(--border)", paddingTop: "10px" }}>
              <span style={{ color: "var(--text2)", fontWeight: 600 }}>Resolution: </span>
              {bet.resolutionCriteria}
            </div>
          )}
        </div>

        {/* Stakes */}
        <div style={{ display: "flex", gap: "10px", marginBottom: "16px", flexWrap: "wrap" }}>
          {bet.stakes?.money?.amount && (
            <div style={{ background: "rgba(200,255,0,0.07)", border: "1px solid var(--accent)44", borderRadius: "8px", padding: "10px 14px" }}>
              <div style={{ fontSize: "10px", color: "var(--text3)", fontFamily: "var(--font-mono)", letterSpacing: "1px" }}>MONEY</div>
              <div style={{ fontFamily: "var(--font-mono)", fontWeight: 700, color: "var(--accent)", fontSize: "18px" }}>
                ${bet.stakes.money.amount}
              </div>
            </div>
          )}
          {(bet.stakes?.goods || bet.stakes?.custom) && (
            <div style={{ background: "var(--surface2)", border: "1px solid var(--border2)", borderRadius: "8px", padding: "10px 14px", flex: 1 }}>
              <div style={{ fontSize: "10px", color: "var(--text3)", fontFamily: "var(--font-mono)", letterSpacing: "1px", marginBottom: "4px" }}>STAKE</div>
              <div style={{ fontSize: "13px", color: "var(--text)" }}>{bet.stakes.goods || bet.stakes.custom}</div>
            </div>
          )}
        </div>

        {/* Meta */}
        <div style={{ display: "flex", gap: "16px", marginBottom: "16px", flexWrap: "wrap" }}>
          <div>
            <div style={{ fontSize: "10px", color: "var(--text3)", fontFamily: "var(--font-mono)", letterSpacing: "1px" }}>RESOLUTION DATE</div>
            <div style={{ fontSize: "13px", color: "var(--text)", marginTop: "2px" }}>{fmt(bet.resolutionDate)}</div>
          </div>
          {bet.judge && (
            <div>
              <div style={{ fontSize: "10px", color: "var(--text3)", fontFamily: "var(--font-mono)", letterSpacing: "1px" }}>JUDGE</div>
              <div style={{ fontSize: "13px", color: "var(--text)", marginTop: "2px" }}>{bet.judge}</div>
            </div>
          )}
          <div>
            <div style={{ fontSize: "10px", color: "var(--text3)", fontFamily: "var(--font-mono)", letterSpacing: "1px" }}>CREATED BY</div>
            <div style={{ fontSize: "13px", color: "var(--text)", marginTop: "2px" }}>
              {bet.createdBy} · {fmt(bet.createdAt)}
            </div>
          </div>
        </div>

        {/* Settlement result */}
        {bet.status === "settled" && bet.settlement && (
          <div style={{ background: "rgba(0,232,122,0.08)", border: "1px solid var(--win)44", borderRadius: "8px", padding: "14px", marginBottom: "16px" }}>
            <div style={{ fontSize: "10px", color: "var(--win)", fontFamily: "var(--font-mono)", letterSpacing: "1px", marginBottom: "6px" }}>OUTCOME</div>
            <div style={{ fontWeight: 700, fontSize: "16px", color: "var(--win)", marginBottom: "4px" }}>
              {winnerParty ? `🏆 ${winnerParty.name} wins` : "VOID"}
            </div>
            {bet.settlement.notes && <div style={{ fontSize: "12px", color: "var(--text2)" }}>{bet.settlement.notes}</div>}
            <div style={{ fontSize: "11px", color: "var(--text3)", marginTop: "6px", fontFamily: "var(--font-mono)" }}>
              Judged by {bet.settlement.judgedBy} · {fmt(bet.settlement.settledAt)}
            </div>
          </div>
        )}

        {isJudge && bet.status === "active" && (
          <button
            onClick={() => { onClose(); onSettle(bet); }}
            style={{
              width: "100%", padding: "14px", background: "var(--accent)",
              border: "none", borderRadius: "8px", color: "#000",
              fontFamily: "var(--font-mono)", fontWeight: 700, fontSize: "14px",
              letterSpacing: "1px", cursor: "pointer",
            }}
          >
            ⚖️ SETTLE THIS BET
          </button>
        )}
      </div>
    </div>
  );
};

// ─── SETTLE MODAL ─────────────────────────────────────────────────────────────
const SettleModal = ({ bet, currentUser, onConfirm, onClose }) => {
  const [outcome, setOutcome] = useState(null);
  const [notes, setNotes] = useState("");
  const isJudge = bet.judge === currentUser?.name;

  if (!isJudge)
    return (
      <div
        style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.88)", zIndex: 600, display: "flex", alignItems: "center", justifyContent: "center", padding: "24px" }}
        onClick={onClose}
      >
        <div style={{ background: "var(--surface)", borderRadius: "12px", padding: "28px", maxWidth: "340px", textAlign: "center" }} onClick={(e) => e.stopPropagation()}>
          <div style={{ fontSize: "32px", marginBottom: "12px" }}>🔒</div>
          <div style={{ fontWeight: 600, marginBottom: "8px" }}>Judges Only</div>
          <div style={{ color: "var(--text2)", fontSize: "13px" }}>Only <strong>{bet.judge}</strong> can settle this bet.</div>
          <button onClick={onClose} style={{ marginTop: "16px", padding: "10px 24px", background: "var(--surface2)", border: "1px solid var(--border2)", color: "var(--text)", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--font-body)" }}>
            Close
          </button>
        </div>
      </div>
    );

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.92)", zIndex: 600, display: "flex", alignItems: "center", justifyContent: "center", padding: "24px" }} className="fade-in">
      <div style={{ background: "var(--surface)", border: "1px solid var(--border2)", borderRadius: "16px", padding: "28px 24px", maxWidth: "400px", width: "100%" }} className="slide-up">
        <div style={{ fontFamily: "var(--font-display)", fontSize: "28px", letterSpacing: "2px", marginBottom: "4px" }}>SETTLE THE BET</div>
        <div style={{ color: "var(--text2)", fontSize: "13px", marginBottom: "24px" }}>{bet.title}</div>

        <div style={{ fontSize: "11px", color: "var(--text3)", fontFamily: "var(--font-mono)", letterSpacing: "1px", marginBottom: "10px" }}>SELECT OUTCOME</div>

        <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "20px" }}>
          {bet.parties.map((p, i) => (
            <button
              key={i}
              onClick={() => setOutcome(i === 0 ? "party_a" : "party_b")}
              style={{
                padding: "14px", borderRadius: "8px",
                border: `2px solid ${outcome === (i === 0 ? "party_a" : "party_b") ? "var(--win)" : "var(--border2)"}`,
                background: outcome === (i === 0 ? "party_a" : "party_b") ? "rgba(0,232,122,0.08)" : "var(--surface2)",
                color: "var(--text)", cursor: "pointer", textAlign: "left",
                transition: "all 0.15s", fontFamily: "var(--font-body)",
              }}
            >
              <div style={{ fontWeight: 700, marginBottom: "2px" }}>🏆 {p.name} Wins</div>
              <div style={{ fontSize: "12px", color: "var(--text2)" }}>{p.position}</div>
            </button>
          ))}
          <button
            onClick={() => setOutcome("void")}
            style={{
              padding: "12px", borderRadius: "8px",
              border: `2px solid ${outcome === "void" ? "var(--void)" : "var(--border2)"}`,
              background: outcome === "void" ? "rgba(85,85,112,0.15)" : "var(--surface2)",
              color: "var(--text3)", cursor: "pointer", transition: "all 0.15s",
              fontFamily: "var(--font-body)",
            }}
          >
            Void / Push — No winner
          </button>
        </div>

        <div style={{ marginBottom: "20px" }}>
          <div style={{ fontSize: "11px", color: "var(--text3)", fontFamily: "var(--font-mono)", letterSpacing: "1px", marginBottom: "6px" }}>
            SETTLEMENT NOTES (optional)
          </div>
          <textarea
            placeholder="Evidence, context, or how the outcome was determined..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            style={{ minHeight: "64px" }}
          />
        </div>

        <div style={{ display: "flex", gap: "10px" }}>
          <button onClick={onClose} style={{ flex: 1, padding: "12px", background: "var(--surface2)", border: "1px solid var(--border2)", color: "var(--text2)", borderRadius: "8px", cursor: "pointer", fontFamily: "var(--font-body)" }}>
            Cancel
          </button>
          <button
            onClick={() => outcome && onConfirm({ outcome, notes, judgedBy: currentUser.name })}
            disabled={!outcome}
            style={{
              flex: 2, padding: "12px",
              background: outcome ? "var(--accent)" : "var(--border2)",
              border: "none",
              color: outcome ? "#000" : "var(--text3)",
              borderRadius: "8px", cursor: outcome ? "pointer" : "not-allowed",
              fontFamily: "var(--font-mono)", fontWeight: 700, fontSize: "13px",
              letterSpacing: "1px", transition: "all 0.2s",
            }}
          >
            CONFIRM OUTCOME
          </button>
        </div>
      </div>
    </div>
  );
};

// ─── NEW BET WIZARD ───────────────────────────────────────────────────────────
const NewBetWizard = ({ currentUser, members, onSave, onClose }) => {
  const [step, setStep] = useState(1);
  const TOTAL = 4;
  const [form, setForm] = useState({
    title: "", description: "", category: "", resolutionDate: "", resolutionCriteria: "",
    partyA: currentUser?.name || "", partyAPosition: "",
    partyB: "", partyBPosition: "",
    judge: "",
    stakeTypes: [],
    stakeMoney: "", stakeGoods: "", stakeCustom: "",
    evidenceRequired: false, evidenceDescription: "",
  });

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const toggleStake = (t) =>
    set("stakeTypes", form.stakeTypes.includes(t) ? form.stakeTypes.filter((x) => x !== t) : [...form.stakeTypes, t]);

  const memberNames = members.map((m) => m.name);
  const CATEGORIES = ["Sports", "Fitness", "Entertainment", "Politics", "Personal", "Finance", "Gaming"];
  const STAKE_TYPES = ["money", "goods", "bragging", "custom"];
  const STAKE_LABELS = { money: "💰 Money", goods: "🎁 Goods / Items", bragging: "🏆 Bragging Rights", custom: "⚡ Custom" };

  const canNext = () => {
    if (step === 1) return form.title.trim() && form.resolutionDate;
    if (step === 2) return form.partyA && form.partyB && form.judge && form.partyA !== form.partyB;
    if (step === 3) return form.stakeTypes.length > 0;
    return true;
  };

  const handleSave = () => {
    const bet = {
      id: uuid(),
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category,
      resolutionDate: form.resolutionDate,
      resolutionCriteria: form.resolutionCriteria.trim(),
      createdBy: currentUser?.name || "Unknown",
      createdAt: new Date().toISOString(),
      status: "active",
      parties: [
        { name: form.partyA, position: form.partyAPosition },
        { name: form.partyB, position: form.partyBPosition },
      ],
      judge: form.judge,
      stakes: {
        types: form.stakeTypes,
        money: form.stakeTypes.includes("money") ? { amount: parseFloat(form.stakeMoney) || 0 } : null,
        goods: form.stakeTypes.includes("goods") ? form.stakeGoods : null,
        custom: form.stakeTypes.includes("custom") ? form.stakeCustom : null,
      },
      evidenceRequired: form.evidenceRequired,
      evidenceDescription: form.evidenceDescription,
      settlement: null,
    };
    onSave(bet);
  };

  const inputRow = (label, key, type = "text", placeholder = "") => (
    <div style={{ marginBottom: "14px" }}>
      <div style={{ fontSize: "11px", color: "var(--text3)", fontFamily: "var(--font-mono)", letterSpacing: "1px", marginBottom: "6px" }}>{label}</div>
      {type === "textarea" ? (
        <textarea placeholder={placeholder} value={form[key]} onChange={(e) => set(key, e.target.value)} />
      ) : (
        <input type={type} placeholder={placeholder} value={form[key]} onChange={(e) => set(key, e.target.value)} />
      )}
    </div>
  );

  const selectRow = (label, key, options, allowType = false) => (
    <div style={{ marginBottom: "14px" }}>
      <div style={{ fontSize: "11px", color: "var(--text3)", fontFamily: "var(--font-mono)", letterSpacing: "1px", marginBottom: "6px" }}>{label}</div>
      {allowType ? (
        <input list={`dl-${key}`} value={form[key]} onChange={(e) => set(key, e.target.value)} placeholder="Select or type..." />
      ) : (
        <select value={form[key]} onChange={(e) => set(key, e.target.value)}>
          <option value="">Select...</option>
          {options.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      )}
      {allowType && <datalist id={`dl-${key}`}>{options.map((o) => <option key={o} value={o} />)}</datalist>}
    </div>
  );

  const steps = {
    1: (
      <div>
        <div style={{ fontFamily: "var(--font-display)", fontSize: "26px", letterSpacing: "2px", marginBottom: "4px" }}>THE BET</div>
        <div style={{ color: "var(--text3)", fontSize: "12px", fontFamily: "var(--font-mono)", marginBottom: "20px" }}>STEP 1 — DEFINE THE WAGER</div>
        {inputRow("BET TITLE *", "title", "text", 'e.g. "Chiefs win Super Bowl LX"')}
        {inputRow("FULL TERMS & DESCRIPTION", "description", "textarea", "Spell out the exact terms...")}
        {selectRow("CATEGORY", "category", CATEGORIES, true)}
        {inputRow("RESOLUTION DATE *", "resolutionDate", "date")}
        {inputRow("RESOLUTION CRITERIA", "resolutionCriteria", "textarea", "How will the winner be determined?")}
      </div>
    ),
    2: (
      <div>
        <div style={{ fontFamily: "var(--font-display)", fontSize: "26px", letterSpacing: "2px", marginBottom: "4px" }}>THE PARTIES</div>
        <div style={{ color: "var(--text3)", fontSize: "12px", fontFamily: "var(--font-mono)", marginBottom: "20px" }}>STEP 2 — WHO'S IN</div>
        <div style={{ background: "var(--surface2)", border: "1px solid var(--border2)", borderRadius: "8px", padding: "14px", marginBottom: "14px" }}>
          <div style={{ fontSize: "11px", color: "var(--accent)", fontFamily: "var(--font-mono)", letterSpacing: "1px", marginBottom: "10px" }}>PARTY A</div>
          {selectRow("NAME *", "partyA", memberNames, true)}
          {inputRow("THEIR POSITION", "partyAPosition", "text", "What are they claiming?")}
        </div>
        <div style={{ background: "var(--surface2)", border: "1px solid var(--border2)", borderRadius: "8px", padding: "14px", marginBottom: "14px" }}>
          <div style={{ fontSize: "11px", color: "var(--text2)", fontFamily: "var(--font-mono)", letterSpacing: "1px", marginBottom: "10px" }}>PARTY B</div>
          {selectRow("NAME *", "partyB", memberNames.filter((n) => n !== form.partyA), true)}
          {inputRow("THEIR POSITION", "partyBPosition", "text", "What are they claiming?")}
        </div>
        <div style={{ marginBottom: "14px" }}>
          <div style={{ fontSize: "11px", color: "var(--text3)", fontFamily: "var(--font-mono)", letterSpacing: "1px", marginBottom: "6px" }}>JUDGE *</div>
          <select value={form.judge} onChange={(e) => set("judge", e.target.value)}>
            <option value="">Select judge...</option>
            {memberNames.filter((n) => n !== form.partyA && n !== form.partyB).map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
          <div style={{ fontSize: "11px", color: "var(--text3)", marginTop: "5px" }}>Must be a neutral third party.</div>
        </div>
      </div>
    ),
    3: (
      <div>
        <div style={{ fontFamily: "var(--font-display)", fontSize: "26px", letterSpacing: "2px", marginBottom: "4px" }}>THE STAKES</div>
        <div style={{ color: "var(--text3)", fontSize: "12px", fontFamily: "var(--font-mono)", marginBottom: "20px" }}>STEP 3 — WHAT'S ON THE LINE</div>
        <div style={{ fontSize: "11px", color: "var(--text3)", fontFamily: "var(--font-mono)", letterSpacing: "1px", marginBottom: "10px" }}>SELECT ALL THAT APPLY *</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "20px" }}>
          {STAKE_TYPES.map((t) => (
            <span key={t} className={`chip ${form.stakeTypes.includes(t) ? "active" : ""}`} onClick={() => toggleStake(t)}>
              {STAKE_LABELS[t]}
            </span>
          ))}
        </div>
        {form.stakeTypes.includes("money") && inputRow("AMOUNT ($)", "stakeMoney", "number", "0.00")}
        {form.stakeTypes.includes("goods") && inputRow("GOODS / ITEMS DESCRIPTION", "stakeGoods", "text", "e.g. Loser buys dinner at...")}
        {form.stakeTypes.includes("custom") && inputRow("CUSTOM STAKE", "stakeCustom", "textarea", "e.g. Loser has to...")}
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginTop: "8px" }}>
          <div
            style={{ width: "38px", height: "22px", borderRadius: "11px", cursor: "pointer", background: form.evidenceRequired ? "var(--accent)" : "var(--border2)", position: "relative", transition: "background 0.2s", flexShrink: 0 }}
            onClick={() => set("evidenceRequired", !form.evidenceRequired)}
          >
            <div style={{ position: "absolute", top: "3px", left: form.evidenceRequired ? "18px" : "3px", width: "16px", height: "16px", borderRadius: "50%", background: "#fff", transition: "left 0.2s" }} />
          </div>
          <span style={{ fontSize: "13px", color: "var(--text2)" }}>Evidence required to settle</span>
        </div>
        {form.evidenceRequired && (
          <div style={{ marginTop: "12px" }}>{inputRow("EVIDENCE DESCRIPTION", "evidenceDescription", "text", "What proof is required?")}</div>
        )}
      </div>
    ),
    4: (
      <div>
        <div style={{ fontFamily: "var(--font-display)", fontSize: "26px", letterSpacing: "2px", marginBottom: "4px" }}>REVIEW & LOCK</div>
        <div style={{ color: "var(--text3)", fontSize: "12px", fontFamily: "var(--font-mono)", marginBottom: "20px" }}>STEP 4 — CONFIRM THE CONTRACT</div>
        <div style={{ background: "var(--surface2)", border: "1px solid var(--border2)", borderRadius: "10px", padding: "16px", marginBottom: "14px" }}>
          <div style={{ fontSize: "11px", color: "var(--text3)", fontFamily: "var(--font-mono)", letterSpacing: "1px", marginBottom: "8px" }}>BET</div>
          <div style={{ fontWeight: 700, fontSize: "16px", marginBottom: "4px" }}>{form.title}</div>
          {form.category && <div style={{ fontSize: "12px", color: "var(--text3)", marginBottom: "4px" }}>{form.category}</div>}
          {form.description && <div style={{ fontSize: "12px", color: "var(--text2)", marginBottom: "4px" }}>{form.description}</div>}
          <div style={{ fontSize: "12px", color: "var(--text2)" }}>Due: {form.resolutionDate ? fmt(form.resolutionDate) : "—"}</div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "14px" }}>
          <div style={{ background: "rgba(200,255,0,0.06)", border: "1px solid var(--accent)33", borderRadius: "8px", padding: "12px" }}>
            <div style={{ fontSize: "10px", color: "var(--accent)", fontFamily: "var(--font-mono)", letterSpacing: "1px", marginBottom: "4px" }}>PARTY A</div>
            <div style={{ fontWeight: 700, marginBottom: "2px" }}>{form.partyA}</div>
            <div style={{ fontSize: "12px", color: "var(--text2)" }}>{form.partyAPosition}</div>
          </div>
          <div style={{ background: "var(--surface2)", border: "1px solid var(--border2)", borderRadius: "8px", padding: "12px" }}>
            <div style={{ fontSize: "10px", color: "var(--text3)", fontFamily: "var(--font-mono)", letterSpacing: "1px", marginBottom: "4px" }}>PARTY B</div>
            <div style={{ fontWeight: 700, marginBottom: "2px" }}>{form.partyB}</div>
            <div style={{ fontSize: "12px", color: "var(--text2)" }}>{form.partyBPosition}</div>
          </div>
        </div>
        <div style={{ background: "var(--surface2)", border: "1px solid var(--border2)", borderRadius: "8px", padding: "12px", marginBottom: "14px" }}>
          <div style={{ fontSize: "10px", color: "var(--text3)", fontFamily: "var(--font-mono)", letterSpacing: "1px", marginBottom: "6px" }}>STAKES</div>
          {form.stakeTypes.includes("money") && <div style={{ fontFamily: "var(--font-mono)", color: "var(--accent)", fontSize: "16px", fontWeight: 700 }}>${form.stakeMoney || "0"}</div>}
          {form.stakeTypes.includes("goods") && <div style={{ fontSize: "13px", color: "var(--text2)" }}>{form.stakeGoods}</div>}
          {form.stakeTypes.includes("custom") && <div style={{ fontSize: "13px", color: "var(--text2)" }}>{form.stakeCustom}</div>}
          {form.stakeTypes.includes("bragging") && <div style={{ fontSize: "13px", color: "var(--text2)" }}>🏆 Bragging rights</div>}
        </div>
        <div style={{ fontSize: "11px", color: "var(--text3)", fontFamily: "var(--font-mono)", textAlign: "center", marginBottom: "4px" }}>
          JUDGE: {form.judge} · CREATED BY: {currentUser?.name}
        </div>
      </div>
    ),
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.92)", zIndex: 400, display: "flex", alignItems: "flex-end", justifyContent: "center" }} className="fade-in">
      <div style={{ background: "var(--surface)", borderTop: "2px solid var(--accent)", borderRadius: "20px 20px 0 0", padding: "24px 20px 32px", width: "100%", maxWidth: "480px", maxHeight: "92vh", overflowY: "auto" }} className="slide-up">
        {/* Progress bar */}
        <div style={{ display: "flex", gap: "6px", marginBottom: "24px" }}>
          {Array.from({ length: TOTAL }, (_, i) => (
            <div key={i} style={{ height: "3px", flex: 1, borderRadius: "2px", background: i < step ? "var(--accent)" : "var(--border2)", transition: "background 0.3s" }} />
          ))}
        </div>

        {steps[step]}

        {/* Nav */}
        <div style={{ display: "flex", gap: "10px", marginTop: "24px" }}>
          <button
            onClick={() => (step === 1 ? onClose() : setStep((s) => s - 1))}
            style={{ flex: 1, padding: "14px", background: "var(--surface2)", border: "1px solid var(--border2)", color: "var(--text2)", borderRadius: "8px", cursor: "pointer", fontFamily: "var(--font-body)", fontSize: "14px" }}
          >
            {step === 1 ? "Cancel" : "← Back"}
          </button>
          {step < TOTAL ? (
            <button
              onClick={() => canNext() && setStep((s) => s + 1)}
              disabled={!canNext()}
              style={{ flex: 2, padding: "14px", background: canNext() ? "var(--accent)" : "var(--border2)", border: "none", color: canNext() ? "#000" : "var(--text3)", borderRadius: "8px", cursor: canNext() ? "pointer" : "not-allowed", fontFamily: "var(--font-mono)", fontWeight: 700, fontSize: "14px", letterSpacing: "1px", transition: "all 0.2s" }}
            >
              NEXT →
            </button>
          ) : (
            <button
              onClick={handleSave}
              style={{ flex: 2, padding: "14px", background: "var(--accent)", border: "none", color: "#000", borderRadius: "8px", cursor: "pointer", fontFamily: "var(--font-mono)", fontWeight: 700, fontSize: "14px", letterSpacing: "1px" }}
            >
              🔒 LOCK IN BET
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// ─── HISTORY VIEW ─────────────────────────────────────────────────────────────
const HistoryView = ({ bets, currentUser, onViewBet }) => {
  const settled = bets.filter((b) => b.status === "settled" || b.status === "void");
  const myBets = settled.filter((b) => b.parties.some((p) => p.name === currentUser?.name));
  const wins = myBets.filter((b) => {
    if (!b.settlement || b.settlement.outcome === "void") return false;
    const winner = b.settlement.outcome === "party_a" ? b.parties[0] : b.parties[1];
    return winner?.name === currentUser?.name;
  }).length;
  const losses = myBets.filter((b) => {
    if (!b.settlement || b.settlement.outcome === "void") return false;
    const winner = b.settlement.outcome === "party_a" ? b.parties[0] : b.parties[1];
    return winner?.name !== currentUser?.name;
  }).length;

  if (settled.length === 0)
    return (
      <div style={{ textAlign: "center", padding: "60px 24px", color: "var(--text3)" }}>
        <div style={{ fontSize: "48px", marginBottom: "12px" }}>📖</div>
        <div style={{ fontFamily: "var(--font-mono)", fontSize: "13px" }}>No settled bets yet.</div>
        <div style={{ fontSize: "12px", marginTop: "6px" }}>Settled bets will appear here.</div>
      </div>
    );

  return (
    <div style={{ padding: "16px" }}>
      {currentUser && myBets.length > 0 && (
        <div style={{ background: "var(--surface2)", border: "1px solid var(--border2)", borderRadius: "10px", padding: "14px 16px", marginBottom: "16px", display: "flex", gap: "20px", alignItems: "center" }}>
          <div>
            <div style={{ fontSize: "10px", color: "var(--text3)", fontFamily: "var(--font-mono)", letterSpacing: "1px" }}>YOUR RECORD</div>
            <div style={{ fontFamily: "var(--font-display)", fontSize: "24px", letterSpacing: "2px" }}>
              <span style={{ color: "var(--win)" }}>{wins}W</span>
              <span style={{ color: "var(--text3)" }}>-</span>
              <span style={{ color: "var(--loss)" }}>{losses}L</span>
            </div>
          </div>
          <div style={{ width: "1px", height: "36px", background: "var(--border2)" }} />
          <div>
            <div style={{ fontSize: "10px", color: "var(--text3)", fontFamily: "var(--font-mono)", letterSpacing: "1px" }}>WIN RATE</div>
            <div style={{ fontFamily: "var(--font-mono)", fontSize: "20px", fontWeight: 700, color: "var(--accent)" }}>
              {myBets.length > 0 ? Math.round((wins / (wins + losses || 1)) * 100) : 0}%
            </div>
          </div>
        </div>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
        {settled.map((bet, i) => (
          <BetCard key={bet.id} bet={bet} currentUser={currentUser} index={i} onClick={() => onViewBet(bet)} onSettle={() => {}} />
        ))}
      </div>
    </div>
  );
};

// ─── MAIN APP ─────────────────────────────────────────────────────────────────
export default function TheBook() {
  const [members, setMembers]       = useState([]);
  const [bets, setBets]             = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading]       = useState(true);
  const [activeTab, setActiveTab]   = useState("active");
  const [showNewBet, setShowNewBet] = useState(false);
  const [settlingBet, setSettlingBet] = useState(null);
  const [viewingBet, setViewingBet] = useState(null);

  // ── Real-time listeners ──────────────────────────────────────────────────
  useEffect(() => {
    // Members listener
    const unsubMembers = onSnapshot(membersCol(), (snap) => {
      setMembers(snap.docs.map((d) => d.data()));
    });

    // Bets listener
    const unsubBets = onSnapshot(betsCol(), (snap) => {
      const loaded = snap.docs.map((d) => d.data());
      // Sort by createdAt desc so newest appear first when added
      loaded.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      setBets(loaded);
      setLoading(false);
    });

    // Restore current user from localStorage
    const saved = localStorage.getItem("thebook-user");
    if (saved) {
      try { setCurrentUser(JSON.parse(saved)); } catch {}
    }

    return () => { unsubMembers(); unsubBets(); };
  }, []);

  // ── Handlers ────────────────────────────────────────────────────────────
  const handleSelectUser = (member) => {
    setCurrentUser(member);
    localStorage.setItem("thebook-user", JSON.stringify(member));
  };

  const handleAddUser = async (name) => {
    const existing = members.find((m) => m.name.toLowerCase() === name.toLowerCase());
    if (existing) { handleSelectUser(existing); return; }
    const newMember = { id: uuid(), name, joinedAt: new Date().toISOString() };
    await saveMemberToDb(newMember);
    handleSelectUser(newMember);
  };

  const handleSaveBet = async (bet) => {
    await saveBetToDb(bet);
    setShowNewBet(false);
  };

  const handleSettle = async ({ outcome, notes, judgedBy }) => {
    const updated = {
      ...settlingBet,
      status: "settled",
      settlement: {
        outcome, notes, judgedBy,
        settledAt: new Date().toISOString(),
        winner:
          outcome === "party_a" ? settlingBet.parties[0].name
          : outcome === "party_b" ? settlingBet.parties[1].name
          : null,
      },
    };
    await saveBetToDb(updated);
    setSettlingBet(null);
  };

  // ── Derived ─────────────────────────────────────────────────────────────
  const activeBets = bets
    .filter((b) => b.status === "active")
    .sort((a, b) => new Date(a.resolutionDate) - new Date(b.resolutionDate));

  const totalAtStake = activeBets.reduce((s, b) => s + (b.stakes?.money?.amount || 0), 0);

  // ── Loading screen ───────────────────────────────────────────────────────
  if (loading)
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", flexDirection: "column", gap: "12px" }}>
        <FontLoader />
        <div style={{ fontFamily: "var(--font-display)", fontSize: "48px", letterSpacing: "4px", color: "var(--accent)", animation: "pulse 1.5s infinite" }}>
          THE BOOK
        </div>
        <div style={{ fontFamily: "var(--font-mono)", color: "var(--text3)", fontSize: "12px" }}>LOADING...</div>
      </div>
    );

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <>
      <FontLoader />

      {!currentUser && (
        <OnboardingModal members={members} onSelect={handleSelectUser} onAdd={handleAddUser} />
      )}

      {/* HEADER */}
      <div style={{ position: "sticky", top: 0, zIndex: 100, background: "rgba(7,7,15,0.95)", backdropFilter: "blur(10px)", borderBottom: "1px solid var(--border)", padding: "12px 16px 0" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
          <div>
            <div style={{ fontFamily: "var(--font-display)", fontSize: "32px", letterSpacing: "3px", color: "var(--accent)", lineHeight: 1 }}>THE BOOK</div>
            <div style={{ display: "flex", gap: "10px", marginTop: "3px" }}>
              <span style={{ fontFamily: "var(--font-mono)", fontSize: "11px", color: "var(--text3)" }}>{activeBets.length} active</span>
              {totalAtStake > 0 && (
                <>
                  <span style={{ color: "var(--border2)" }}>·</span>
                  <span style={{ fontFamily: "var(--font-mono)", fontSize: "11px", color: "var(--accent)" }}>${totalAtStake} at stake</span>
                </>
              )}
            </div>
          </div>
          {currentUser && (
            <button
              onClick={() => { setCurrentUser(null); localStorage.removeItem("thebook-user"); }}
              style={{ background: "var(--surface2)", border: "1px solid var(--border2)", borderRadius: "20px", padding: "6px 12px", cursor: "pointer", fontFamily: "var(--font-mono)", fontSize: "11px", color: "var(--text2)", letterSpacing: "0.5px" }}
            >
              {currentUser.name} ↕
            </button>
          )}
        </div>

        {/* TABS */}
        <div style={{ display: "flex" }}>
          {["active", "history"].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{ flex: 1, padding: "10px 0", background: "none", border: "none", borderBottom: `2px solid ${activeTab === tab ? "var(--accent)" : "transparent"}`, color: activeTab === tab ? "var(--accent)" : "var(--text3)", fontFamily: "var(--font-mono)", fontSize: "12px", fontWeight: 700, letterSpacing: "1.5px", cursor: "pointer", transition: "all 0.2s", textTransform: "uppercase" }}
            >
              {tab === "active" ? `ACTIVE (${activeBets.length})` : "HISTORY"}
            </button>
          ))}
        </div>
      </div>

      {/* CONTENT */}
      <div style={{ paddingBottom: "100px" }}>
        {activeTab === "active" && (
          <div style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "10px" }}>
            {activeBets.length === 0 ? (
              <div style={{ textAlign: "center", padding: "60px 24px", color: "var(--text3)" }}>
                <div style={{ fontSize: "48px", marginBottom: "12px" }}>🤝</div>
                <div style={{ fontFamily: "var(--font-mono)", fontSize: "13px", marginBottom: "6px" }}>No active bets.</div>
                <div style={{ fontSize: "12px" }}>Tap + to make the first one.</div>
              </div>
            ) : (
              activeBets.map((bet, i) => (
                <BetCard key={bet.id} bet={bet} currentUser={currentUser} index={i} onClick={() => setViewingBet(bet)} onSettle={() => setSettlingBet(bet)} />
              ))
            )}
          </div>
        )}

        {activeTab === "history" && (
          <HistoryView bets={bets} currentUser={currentUser} onViewBet={setViewingBet} />
        )}
      </div>

      {/* FAB */}
      {currentUser && (
        <button
          onClick={() => setShowNewBet(true)}
          style={{ position: "fixed", bottom: "28px", right: "24px", width: "58px", height: "58px", borderRadius: "50%", background: "var(--accent)", border: "none", color: "#000", fontSize: "26px", cursor: "pointer", zIndex: 200, boxShadow: "0 0 30px rgba(200,255,0,0.35), 0 4px 16px rgba(0,0,0,0.5)", transition: "transform 0.2s, box-shadow 0.2s", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700 }}
          onMouseEnter={(e) => { e.currentTarget.style.transform = "scale(1.1)"; }}
          onMouseLeave={(e) => { e.currentTarget.style.transform = "scale(1)"; }}
        >
          +
        </button>
      )}

      {/* MODALS */}
      {showNewBet && (
        <NewBetWizard currentUser={currentUser} members={members} onSave={handleSaveBet} onClose={() => setShowNewBet(false)} />
      )}
      {settlingBet && (
        <SettleModal bet={settlingBet} currentUser={currentUser} onConfirm={handleSettle} onClose={() => setSettlingBet(null)} />
      )}
      {viewingBet && (
        <BetDetailModal bet={viewingBet} currentUser={currentUser} onClose={() => setViewingBet(null)} onSettle={(bet) => { setViewingBet(null); setSettlingBet(bet); }} />
      )}
    </>
  );
}
