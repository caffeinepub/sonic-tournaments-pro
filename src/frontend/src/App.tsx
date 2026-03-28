import { useCallback, useEffect, useRef, useState } from "react";
import type {
  DepositRequest,
  GameMode,
  Match,
  WithdrawalRequest,
} from "./backend";
import { useActor } from "./hooks/useActor";

// ─── Design tokens (inline) ─────────────────────────────────────────────────
const C = {
  bg: "#0A0E1A",
  card: "#0F1525",
  cardHover: "#141C30",
  accent: "#FF6B00",
  accent2: "#FF2D55",
  accentDim: "rgba(255,107,0,0.12)",
  accentDimHover: "rgba(255,107,0,0.22)",
  neonBorder: "1px solid rgba(255,107,0,0.5)",
  neonGlow: "0 0 12px rgba(255,107,0,0.25)",
  neonGlowStrong: "0 0 20px rgba(255,107,0,0.45)",
  text: "#F2F4F6",
  muted: "#A6ADB5",
  error: "#FF4D4D",
  success: "#00FF88",
  warn: "#FFAA00",
  inputBg: "#161C24",
  border: "rgba(255,107,0,0.25)",
  borderSubtle: "rgba(255,255,255,0.08)",
};

const S = {
  card: {
    background: C.card,
    border: "1px solid rgba(255,107,0,0.3)",
    boxShadow: C.neonGlow,
    borderRadius: 12,
    padding: 20,
  } as React.CSSProperties,
  primaryBtn: {
    background: "linear-gradient(135deg, #FF6B00 0%, #FF2D55 100%)",
    color: "#fff",
    fontWeight: 700,
    padding: "8px 16px",
    borderRadius: 8,
    border: "none",
    cursor: "pointer",
    fontSize: 13,
    letterSpacing: "0.05em",
    textTransform: "uppercase" as const,
    transition: "all 0.15s",
    boxShadow: "0 4px 12px rgba(255,107,0,0.35)",
  } as React.CSSProperties,
  secondaryBtn: {
    background: "rgba(255,107,0,0.12)",
    color: "#FF6B00",
    fontWeight: 600,
    padding: "8px 16px",
    borderRadius: 8,
    border: "1px solid rgba(255,107,0,0.35)",
    cursor: "pointer",
    fontSize: 13,
    letterSpacing: "0.05em",
    textTransform: "uppercase" as const,
    transition: "all 0.15s",
  } as React.CSSProperties,
  dangerBtn: {
    background: "rgba(255,77,77,0.15)",
    color: C.error,
    fontWeight: 600,
    padding: "8px 16px",
    borderRadius: 8,
    border: "1px solid rgba(255,77,77,0.35)",
    cursor: "pointer",
    fontSize: 13,
    letterSpacing: "0.05em",
    textTransform: "uppercase" as const,
  } as React.CSSProperties,
  input: {
    background: C.inputBg,
    border: "1px solid rgba(255,255,255,0.12)",
    color: C.text,
    borderRadius: 8,
    padding: "9px 13px",
    fontSize: 14,
    width: "100%",
    outline: "none",
    boxSizing: "border-box" as const,
  } as React.CSSProperties,
  label: {
    color: C.muted,
    fontSize: 11,
    fontWeight: 600,
    letterSpacing: "0.1em",
    textTransform: "uppercase" as const,
    display: "block",
    marginBottom: 5,
  } as React.CSSProperties,
  sectionTitle: {
    color: C.accent,
    fontWeight: 800,
    fontSize: 13,
    letterSpacing: "0.12em",
    textTransform: "uppercase" as const,
    marginBottom: 14,
  } as React.CSSProperties,
};

// ─── Types ───────────────────────────────────────────────────────────────────
interface User {
  id: string;
  username: string;
  coins: string;
}

type View = "login" | "main" | "admin";

interface Notification {
  msg: string;
  type: "success" | "error" | "warn";
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
function fmt(n: bigint | string | number) {
  return Number(n).toLocaleString();
}

function safeBI(v: string | number): bigint {
  try {
    return BigInt(Math.floor(Number(v)));
  } catch {
    return 0n;
  }
}

// ─── Notification Banner ─────────────────────────────────────────────────────
function NotifBanner({ notif }: { notif: Notification | null }) {
  if (!notif) return null;
  const bg =
    notif.type === "success"
      ? "rgba(0,255,136,0.12)"
      : notif.type === "warn"
        ? "rgba(255,170,0,0.12)"
        : "rgba(255,77,77,0.12)";
  const color =
    notif.type === "success"
      ? C.success
      : notif.type === "warn"
        ? C.warn
        : C.error;
  return (
    <div
      data-ocid="app.toast"
      style={{
        position: "fixed",
        top: 16,
        right: 16,
        zIndex: 9999,
        background: bg,
        border: `1px solid ${color}`,
        color,
        borderRadius: 10,
        padding: "12px 20px",
        fontWeight: 600,
        fontSize: 14,
        maxWidth: 360,
        backdropFilter: "blur(8px)",
        boxShadow: `0 4px 24px ${bg}`,
      }}
      className="slide-down"
    >
      {notif.type === "success" ? "✅ " : notif.type === "warn" ? "⚠️ " : "❌ "}
      {notif.msg}
    </div>
  );
}

// ─── Input helper ─────────────────────────────────────────────────────────────
function FInput({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  id,
  ocid,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  id?: string;
  ocid?: string;
}) {
  return (
    <div style={{ marginBottom: 12 }}>
      <label htmlFor={id} style={S.label}>
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        style={S.input}
        data-ocid={ocid}
        onFocus={(e) => {
          (e.target as HTMLInputElement).style.borderColor =
            "rgba(214,255,0,0.5)";
        }}
        onBlur={(e) => {
          (e.target as HTMLInputElement).style.borderColor =
            "rgba(255,255,255,0.12)";
        }}
      />
    </div>
  );
}

// ─── Game Mode Card ──────────────────────────────────────────────────────────

const MODE_META: Record<number, { type: string; mode: string; map: string }> = {
  0: { type: "1V1", mode: "BATTLE", map: "BERMUDA" },
  1: { type: "2V2", mode: "DUO WAR", map: "ERANGEL" },
  2: { type: "CS", mode: "CLOSE COMBAT", map: "BERMUDA" },
  3: { type: "SOLO SNIPER", mode: "SOLO", map: "KALAHARI" },
  4: { type: "CLASH SQUAD PRO", mode: "SQUAD", map: "BERMUDA" },
};

const CARD_POSTERS: Record<number, string> = {
  0: "/assets/generated/poster-1v1.dim_400x300.jpg",
  1: "/assets/generated/poster-2v2.dim_400x300.jpg",
  2: "/assets/generated/poster-cs1v1.dim_400x300.jpg",
  3: "/assets/generated/poster-solosniper.dim_400x300.jpg",
  4: "/assets/generated/poster-clashsquadpro.dim_400x300.jpg",
};

function GameModeCard({
  mode,
  onJoin,
  idx,
}: { mode: GameMode; onJoin: (modeId: bigint) => void; idx: number }) {
  const prizePool =
    mode.entryFee > 0n
      ? (mode.entryFee * mode.maxPlayers * (100n - mode.commissionPercent)) /
        100n
      : 0n;
  const meta = MODE_META[idx] ?? { type: "SOLO", mode: "TPP", map: "BERMUDA" };
  const slotsUsed = 0;
  const totalSlots = Number(mode.maxPlayers);

  return (
    <div
      data-ocid={`gamemode.card.${idx + 1}`}
      style={{
        background: "linear-gradient(180deg, #111828 0%, #0C1220 100%)",
        borderRadius: 12,
        overflow: "hidden",
        border: "1px solid rgba(255,107,0,0.25)",
        boxShadow: "0 4px 24px rgba(0,0,0,0.5)",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Poster image */}
      {CARD_POSTERS[idx] && (
        <div
          style={{
            width: "100%",
            height: 130,
            overflow: "hidden",
            position: "relative",
          }}
        >
          <img
            src={CARD_POSTERS[idx]}
            alt={`poster-${idx}`}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              display: "block",
            }}
          />
          <div
            style={{
              position: "absolute",
              inset: 0,
              background:
                "linear-gradient(to bottom, transparent 60%, #111828 100%)",
            }}
          />
        </div>
      )}
      {/* Card body */}
      <div
        style={{
          padding: "12px 14px",
          display: "flex",
          flexDirection: "column",
          gap: 10,
          flex: 1,
        }}
      >
        {/* Type tags */}
        <div style={{ display: "flex", gap: 6 }}>
          <span
            style={{
              background: "#FF2D55",
              color: "#fff",
              fontSize: 11,
              fontWeight: 700,
              padding: "2px 8px",
              borderRadius: 4,
            }}
          >
            {meta.type}
          </span>
          <span
            style={{
              background: "rgba(0,200,255,0.2)",
              color: "#00C8FF",
              fontSize: 11,
              fontWeight: 700,
              padding: "2px 8px",
              borderRadius: 4,
              border: "1px solid rgba(0,200,255,0.4)",
            }}
          >
            {meta.map}
          </span>
        </div>

        {/* Title */}
        <div>
          <div
            style={{
              color: "#F2F4F6",
              fontWeight: 800,
              fontSize: 15,
              letterSpacing: "0.03em",
            }}
          >
            💣 {mode.name}
          </div>
          <div style={{ color: "#A6ADB5", fontSize: 11, marginTop: 2 }}>
            Max Players: {String(mode.maxPlayers)}
          </div>
        </div>

        {/* Stats grid - 2 columns */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 1,
            background: "rgba(255,255,255,0.06)",
            borderRadius: 8,
            overflow: "hidden",
          }}
        >
          {[
            {
              label: "WIN PRIZE",
              value: `₹${fmt(prizePool)}`,
              color: "#FF6B00",
            },
            {
              label: "ENTRY FEE",
              value: `₹${fmt(mode.entryFee)}`,
              color: "#F2F4F6",
            },
          ].map(({ label, value, color }) => (
            <div
              key={label}
              style={{
                background: "#0F1525",
                padding: "8px 6px",
                textAlign: "center",
              }}
            >
              <div
                style={{
                  color: "#A6ADB5",
                  fontSize: 9,
                  fontWeight: 700,
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  marginBottom: 3,
                }}
              >
                {label}
              </div>
              <div style={{ color, fontWeight: 800, fontSize: 14 }}>
                {value}
              </div>
            </div>
          ))}
        </div>

        {/* Type / Mode / Map row */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr 1fr",
            gap: 1,
            background: "rgba(255,255,255,0.06)",
            borderRadius: 8,
            overflow: "hidden",
          }}
        >
          {[
            { label: "TYPE", value: meta.type },
            { label: "MODE", value: meta.mode },
            { label: "MAP", value: meta.map },
          ].map(({ label, value }) => (
            <div
              key={label}
              style={{
                background: "#0F1525",
                padding: "6px 4px",
                textAlign: "center",
              }}
            >
              <div
                style={{
                  color: "#A6ADB5",
                  fontSize: 9,
                  fontWeight: 700,
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                }}
              >
                {label}
              </div>
              <div style={{ color: "#F2F4F6", fontWeight: 800, fontSize: 12 }}>
                {value}
              </div>
            </div>
          ))}
        </div>

        {/* Time slot */}
        {mode.timeSlot && (
          <div
            style={{
              background: "rgba(255,107,0,0.10)",
              borderRadius: 8,
              padding: "7px 10px",
              border: "1px solid rgba(255,107,0,0.35)",
              fontSize: 12,
              display: "flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <span style={{ fontSize: 14 }}>🕐</span>
            <span style={{ color: "#A6ADB5", fontWeight: 600 }}>
              Match Starts:
            </span>
            <span style={{ color: "#FF6B00", fontWeight: 800, fontSize: 13 }}>
              {mode.timeSlot}
            </span>
          </div>
        )}

        {/* Room credentials (if ready) */}
        {mode.isRoomReady && (
          <div
            style={{
              background: "rgba(0,255,136,0.07)",
              borderRadius: 8,
              padding: "8px 10px",
              border: "1px solid rgba(0,255,136,0.2)",
              fontSize: 12,
            }}
          >
            <div
              style={{
                color: "#00FF88",
                fontWeight: 700,
                fontSize: 11,
                marginBottom: 4,
                letterSpacing: "0.05em",
              }}
            >
              🔴 LIVE — Room Open
            </div>
            <div style={{ color: "#F2F4F6" }}>
              <span style={{ color: "#A6ADB5" }}>ID:</span> {mode.roomId || "—"}
            </div>
            <div style={{ color: "#F2F4F6" }}>
              <span style={{ color: "#A6ADB5" }}>Pass:</span>{" "}
              {mode.roomPassword || "—"}
            </div>
          </div>
        )}

        {/* Slots progress bar */}
        <div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 5,
            }}
          >
            <span style={{ color: "#A6ADB5", fontSize: 11 }}>
              {slotsUsed}/{totalSlots} Joined
            </span>
            <span style={{ color: "#A6ADB5", fontSize: 11 }}>
              Only {totalSlots - slotsUsed} Spot
              {totalSlots - slotsUsed !== 1 ? "s" : ""} Left
            </span>
          </div>
          <div
            style={{
              height: 4,
              background: "rgba(255,255,255,0.1)",
              borderRadius: 2,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                height: "100%",
                width: `${Math.max(2, (slotsUsed / totalSlots) * 100)}%`,
                background: "linear-gradient(90deg, #00FF88, #00C8FF)",
                borderRadius: 2,
              }}
            />
          </div>
        </div>

        {/* Join button */}
        <button
          type="button"
          data-ocid={`gamemode.join_button.${idx + 1}`}
          style={{
            width: "100%",
            padding: "11px 0",
            borderRadius: 8,
            border: "none",
            cursor: "pointer",
            background: "linear-gradient(135deg, #FF6B00 0%, #FF2D55 100%)",
            color: "#fff",
            fontWeight: 800,
            fontSize: 14,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            boxShadow: "0 4px 16px rgba(255,107,0,0.4)",
          }}
          onClick={() => onJoin(mode.id)}
        >
          🎮 JOIN MATCH — ₹{fmt(mode.entryFee)}
        </button>
      </div>
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const { actor, isFetching } = useActor();

  // ── View state ──
  const [view, setView] = useState<View>("login");
  const [notif, setNotif] = useState<Notification | null>(null);
  const notify = useCallback(
    (msg: string, type: "success" | "error" | "warn" = "success") => {
      setNotif({ msg, type });
      setTimeout(() => setNotif(null), 3500);
    },
    [],
  );

  // ── User state ──
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    try {
      const s = localStorage.getItem("sonic_user");
      return s ? JSON.parse(s) : null;
    } catch {
      return null;
    }
  });

  // ── Admin state ──
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(false);
  const [adminPwInput, setAdminPwInput] = useState("");
  const [adminTab, setAdminTab] = useState(0);

  // ── Login/Signup ──
  const [authTab, setAuthTab] = useState<"login" | "signup">("login");
  const [authUsername, setAuthUsername] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authPlayerName, setAuthPlayerName] = useState("");
  const [authFFUID, setAuthFFUID] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  // ── Game modes ──
  const [gameModes, setGameModes] = useState<GameMode[]>([]);

  // ── Panel state ──
  const [showAddCoins, setShowAddCoins] = useState(false);
  const [showWithdraw, setShowWithdraw] = useState(false);

  // ── Add Coins (user) ──
  const [depositUtr, setDepositUtr] = useState("");
  const [depositAmount, setDepositAmount] = useState("");
  const [depositLoading, setDepositLoading] = useState(false);

  // ── Withdraw ──
  const [withdrawUpi, setWithdrawUpi] = useState("");
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [withdrawLoading, setWithdrawLoading] = useState(false);

  // ── Admin: Coin Management ──
  const [adminAddAmount, setAdminAddAmount] = useState("");
  const [adminCutAmount, setAdminCutAmount] = useState("");
  const [adminAddFFUID, setAdminAddFFUID] = useState("");
  const [adminCutFFUID, setAdminCutFFUID] = useState("");

  // ── Admin: User Management ──
  const [activeAccounts, setActiveAccounts] = useState<bigint | null>(null);
  const [blockUserId, setBlockUserId] = useState("");
  const [unblockUserId, setUnblockUserId] = useState("");

  // ── Admin: Room Credentials ──
  const [roomCreds, setRoomCreds] = useState<
    Record<
      string,
      { roomId: string; roomPw: string; bannerUrl: string; timeSlot: string }
    >
  >({});

  // ── Admin: Match Finance ──
  const [modeEntryFees, setModeEntryFees] = useState<Record<string, string>>(
    {},
  );
  const [modeCommissions, setModeCommissions] = useState<
    Record<string, string>
  >({});
  const [activeMatches, setActiveMatches] = useState<Match[]>([]);
  const [completeMatchId, setCompleteMatchId] = useState("");
  const [completeWinnerId, setCompleteWinnerId] = useState("");

  // ── Admin: Deposits ──
  const [deposits, setDeposits] = useState<DepositRequest[]>([]);
  const [depositsLoaded, setDepositsLoaded] = useState(false);

  // ── Admin: Withdrawals ──
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [withdrawalsLoaded, setWithdrawalsLoaded] = useState(false);

  const heartbeatRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const activeRefRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Persist user
  useEffect(() => {
    if (currentUser) {
      localStorage.setItem("sonic_user", JSON.stringify(currentUser));
      setView("main");
    } else {
      localStorage.removeItem("sonic_user");
    }
  }, [currentUser]);

  // Load game modes when actor ready + live polling every 5s
  useEffect(() => {
    if (!actor || isFetching) return;
    const fetchModes = () => {
      actor.getGameModes().then((modes) => {
        setGameModes(modes);
        const fees: Record<string, string> = {};
        const comms: Record<string, string> = {};
        const creds: Record<
          string,
          {
            roomId: string;
            roomPw: string;
            bannerUrl: string;
            timeSlot: string;
          }
        > = {};
        for (const m of modes) {
          fees[String(m.id)] = String(m.entryFee);
          comms[String(m.id)] = String(m.commissionPercent);
          creds[String(m.id)] = {
            roomId: m.roomId,
            roomPw: m.roomPassword,
            bannerUrl: m.bannerUrl ?? "",
            timeSlot: m.timeSlot ?? "",
          };
        }
        setModeEntryFees(fees);
        setModeCommissions(comms);
        setRoomCreds(creds);
      });
    };
    fetchModes();
    const liveInterval = setInterval(fetchModes, 5000);
    return () => clearInterval(liveInterval);
  }, [actor, isFetching]);

  // Heartbeat
  useEffect(() => {
    if (!actor || !currentUser) return;
    const uid = safeBI(currentUser.id);
    heartbeatRef.current = setInterval(() => {
      actor.heartbeat(uid);
    }, 60000);
    return () => {
      if (heartbeatRef.current) clearInterval(heartbeatRef.current);
    };
  }, [actor, currentUser]);

  // Active accounts refresh when admin tab 2
  useEffect(() => {
    if (!actor || !isAdminLoggedIn || adminTab !== 1) return;
    const fetch = () => actor.getActiveAccounts().then(setActiveAccounts);
    fetch();
    activeRefRef.current = setInterval(fetch, 30000);
    return () => {
      if (activeRefRef.current) clearInterval(activeRefRef.current);
    };
  }, [actor, isAdminLoggedIn, adminTab]);

  // ── Handlers ─────────────────────────────────────────────────────────────
  async function handleAuth() {
    if (!actor) return;
    if (!authUsername.trim() || !authPassword.trim()) {
      setAuthError("Please fill in all fields.");
      return;
    }
    setAuthLoading(true);
    setAuthError("");
    try {
      if (authTab === "login") {
        const res = await actor.login(authUsername.trim(), authPassword);
        if (res.__kind__ === "ok") {
          const p = res.ok;
          if (p.isBlocked) {
            setAuthError("This account is blocked. Contact support.");
            return;
          }
          setCurrentUser({
            id: String(p.id),
            username: p.username,
            coins: String(p.coins),
          });
          notify(`Welcome back, ${p.username}!`);
        } else {
          setAuthError(res.err);
        }
      } else {
        const res = await (actor as any).register(
          authUsername.trim(),
          authPassword,
          authFFUID.trim(),
        );
        if (res.__kind__ === "ok") {
          localStorage.setItem(
            "sonic_user_profile",
            JSON.stringify({ playerName: authPlayerName, ffUID: authFFUID }),
          );
          notify("Account created! Please log in.", "success");
          setAuthTab("login");
          setAuthPassword("");
          setAuthPlayerName("");
          setAuthFFUID("");
        } else {
          setAuthError(res.err);
        }
      }
    } catch {
      setAuthError("Network error. Please try again.");
    } finally {
      setAuthLoading(false);
    }
  }

  function handleLogout() {
    setCurrentUser(null);
    setView("login");
    setIsAdminLoggedIn(false);
  }

  async function handleJoinMatch(modeId: bigint) {
    if (!actor || !currentUser) return;
    try {
      const res = await actor.joinMatch(safeBI(currentUser.id), modeId);
      if (res.__kind__ === "ok") {
        notify("Joined match successfully! Check room credentials.");
        // Refresh game modes
        const modes = await actor.getGameModes();
        setGameModes(modes);
      } else {
        notify(res.err, "error");
      }
    } catch {
      notify("Failed to join match.", "error");
    }
  }

  async function handleDepositRequest() {
    if (!actor || !currentUser) return;
    if (!depositUtr.trim() || !depositAmount) {
      notify("Enter UTR number and amount.", "warn");
      return;
    }
    setDepositLoading(true);
    try {
      const res = await actor.submitDepositRequest(
        safeBI(currentUser.id),
        depositUtr.trim(),
        safeBI(depositAmount),
      );
      if (res.__kind__ === "ok") {
        notify("Deposit request submitted! Admin will approve soon.");
        setDepositUtr("");
        setDepositAmount("");
        setShowAddCoins(false);
      } else {
        notify(res.err, "error");
      }
    } catch {
      notify("Failed to submit deposit.", "error");
    } finally {
      setDepositLoading(false);
    }
  }

  async function handleWithdrawRequest() {
    if (!actor || !currentUser) return;
    if (!withdrawUpi.trim() || !withdrawAmount) {
      notify("Enter UPI ID and amount.", "warn");
      return;
    }
    const amt = Number(withdrawAmount);
    if (amt < 100 || amt > 300) {
      notify("Amount must be ₹100 – ₹300.", "warn");
      return;
    }
    setWithdrawLoading(true);
    try {
      const res = await actor.submitWithdrawalRequest(
        safeBI(currentUser.id),
        safeBI(withdrawAmount),
        withdrawUpi.trim(),
      );
      if (res.__kind__ === "ok") {
        notify("Withdrawal request submitted!");
        setWithdrawUpi("");
        setWithdrawAmount("");
        setShowWithdraw(false);
      } else {
        notify(res.err, "error");
      }
    } catch {
      notify("Failed to submit withdrawal.", "error");
    } finally {
      setWithdrawLoading(false);
    }
  }

  // ── Admin Handlers ────────────────────────────────────────────────────────
  async function handleAdminLogin() {
    if (!actor) return;
    const ok = await actor.adminLogin(adminPwInput);
    if (ok) {
      setIsAdminLoggedIn(true);
      notify("Admin access granted.");
    } else {
      notify("Invalid admin password.", "error");
    }
  }

  async function handleAdminAddCoins() {
    if (!actor || !adminAddFFUID || !adminAddAmount) return;
    try {
      const res = await (actor as any).adminAddCoinsByFFUID(
        adminAddFFUID.trim(),
        safeBI(adminAddAmount),
      );
      if (res.__kind__ === "ok") {
        notify(`Added ₹${adminAddAmount} coins to FF UID ${adminAddFFUID}.`);
        setAdminAddFFUID("");
        setAdminAddAmount("");
      } else {
        notify(res.err ?? "Failed to add coins.", "error");
      }
    } catch {
      notify("Failed to add coins.", "error");
    }
  }

  async function handleAdminCutCoins() {
    if (!actor || !adminCutFFUID || !adminCutAmount) return;
    try {
      const res = await (actor as any).adminCutCoinsByFFUID(
        adminCutFFUID.trim(),
        safeBI(adminCutAmount),
      );
      if (res.__kind__ === "ok") {
        notify(`Cut ₹${adminCutAmount} coins from FF UID ${adminCutFFUID}.`);
        setAdminCutFFUID("");
        setAdminCutAmount("");
      } else {
        notify(res.err ?? "Failed to cut coins.", "error");
      }
    } catch {
      notify("Failed to cut coins.", "error");
    }
  }

  async function handleBlockUser() {
    if (!actor || !blockUserId) return;
    try {
      await actor.blockUser(safeBI(blockUserId));
      notify(`User #${blockUserId} blocked.`);
      setBlockUserId("");
    } catch {
      notify("Failed to block user.", "error");
    }
  }

  async function handleUnblockUser() {
    if (!actor || !unblockUserId) return;
    try {
      await actor.unblockUser(safeBI(unblockUserId));
      notify(`User #${unblockUserId} unblocked.`);
      setUnblockUserId("");
    } catch {
      notify("Failed to unblock user.", "error");
    }
  }

  async function handleSetRoomCreds(modeId: string) {
    if (!actor) return;
    const c = roomCreds[modeId];
    if (!c) return;
    try {
      await actor.setRoomCredentials(safeBI(modeId), c.roomId, c.roomPw);
      if (c.timeSlot !== undefined) {
        await actor.setTimeSlot(safeBI(modeId), c.timeSlot);
      }
      notify(`Room credentials set for mode #${modeId}.`);
      const modes = await actor.getGameModes();
      setGameModes(modes);
    } catch {
      notify("Failed to set credentials.", "error");
    }
  }

  async function handleReleaseRoom(modeId: string) {
    if (!actor) return;
    try {
      await actor.releaseRoom(safeBI(modeId));
      notify(`Room #${modeId} released.`);
      const modes = await actor.getGameModes();
      setGameModes(modes);
    } catch {
      notify("Failed to release room.", "error");
    }
  }

  async function handleSaveEntryFee(modeId: string) {
    if (!actor) return;
    try {
      await actor.setEntryFee(
        safeBI(modeId),
        safeBI(modeEntryFees[modeId] ?? "0"),
      );
      notify(`Entry fee saved for mode #${modeId}.`);
      const modes = await actor.getGameModes();
      setGameModes(modes);
    } catch {
      notify("Failed to save entry fee.", "error");
    }
  }

  async function handleSaveCommission(modeId: string) {
    if (!actor) return;
    try {
      await actor.setCommission(
        safeBI(modeId),
        safeBI(modeCommissions[modeId] ?? "0"),
      );
      notify(`Commission saved for mode #${modeId}.`);
      const modes = await actor.getGameModes();
      setGameModes(modes);
    } catch {
      notify("Failed to save commission.", "error");
    }
  }

  async function handleLoadActiveMatches() {
    if (!actor) return;
    try {
      const matches = await actor.getActiveMatches();
      setActiveMatches(matches);
    } catch {
      notify("Failed to load matches.", "error");
    }
  }

  async function handleResetGameModes() {
    if (!actor) return;
    if (
      !window.confirm(
        "Are you sure? This will reset all 5 game slots to: 1V1, 2V2, CS, Solo Sniper, Clash Squad Pro. All room credentials will be cleared.",
      )
    )
      return;
    try {
      await (actor as any).adminResetGameModes("admin123");
      const modes = await actor.getGameModes();
      setGameModes(modes);
      notify("Game modes reset to 5 slots successfully!");
    } catch {
      notify("Failed to reset game modes.", "error");
    }
  }

  async function handleCompleteMatch() {
    if (!actor || !completeMatchId || !completeWinnerId) return;
    try {
      await actor.completeMatch(
        safeBI(completeMatchId),
        safeBI(completeWinnerId),
      );
      notify(
        `Match #${completeMatchId} completed. Winner: #${completeWinnerId}.`,
      );
      setCompleteMatchId("");
      setCompleteWinnerId("");
      handleLoadActiveMatches();
    } catch {
      notify("Failed to complete match.", "error");
    }
  }

  async function handleLoadDeposits() {
    if (!actor) return;
    try {
      const d = await actor.getPendingDeposits();
      setDeposits(d);
      setDepositsLoaded(true);
    } catch {
      notify("Failed to load deposits.", "error");
    }
  }

  async function handleApproveDeposit(id: bigint) {
    if (!actor) return;
    try {
      await actor.approveDeposit(id);
      notify(`Deposit #${String(id)} approved.`);
      handleLoadDeposits();
    } catch {
      notify("Failed to approve deposit.", "error");
    }
  }

  async function handleLoadWithdrawals() {
    if (!actor) return;
    try {
      const w = await actor.getPendingWithdrawals();
      setWithdrawals(w);
      setWithdrawalsLoaded(true);
    } catch {
      notify("Failed to load withdrawals.", "error");
    }
  }

  async function handleProcessWithdrawal(id: bigint) {
    if (!actor) return;
    try {
      await actor.processWithdrawal(id);
      notify(`Withdrawal #${String(id)} processed.`);
      handleLoadWithdrawals();
    } catch {
      notify("Failed to process withdrawal.", "error");
    }
  }

  // ── Shared layout helpers ─────────────────────────────────────────────────
  const tableStyle: React.CSSProperties = {
    width: "100%",
    borderCollapse: "collapse",
    fontSize: 13,
  };
  const thStyle: React.CSSProperties = {
    textAlign: "left",
    color: C.muted,
    fontSize: 10,
    fontWeight: 700,
    letterSpacing: "0.1em",
    textTransform: "uppercase",
    padding: "8px 10px",
    borderBottom: `1px solid ${C.borderSubtle}`,
  };
  const tdStyle: React.CSSProperties = {
    padding: "9px 10px",
    color: C.text,
    borderBottom: `1px solid ${C.borderSubtle}`,
    fontSize: 13,
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // LOGIN VIEW
  // ═══════════════════════════════════════════════════════════════════════════
  if (view === "login") {
    return (
      <div
        style={{
          minHeight: "100vh",
          background: C.bg,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 20,
          position: "relative",
        }}
      >
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundImage:
              "url('/assets/uploads/file_0000000037b071fd94d793a4186063d7-019d2de8-cb06-728e-8b6e-c3ec89f51c25-6.png')",
            backgroundSize: "cover",
            backgroundPosition: "center",
            opacity: 0.08,
            zIndex: 0,
            pointerEvents: "none",
          }}
        />
        <NotifBanner notif={notif} />

        <div style={{ width: "100%", maxWidth: 420 }}>
          {/* Logo */}
          <div style={{ textAlign: "center", marginBottom: 32 }}>
            <img
              src="/assets/generated/freefire-logo-transparent.dim_400x150.png"
              alt="Free Fire"
              style={{
                width: 200,
                height: "auto",
                marginBottom: 8,
                filter: "drop-shadow(0 0 16px rgba(255,107,0,0.6))",
              }}
            />
            <div
              style={{
                fontSize: 36,
                fontWeight: 900,
                letterSpacing: "0.06em",
                color: C.accent,
                textShadow:
                  "0 0 20px rgba(255,107,0,0.8), 0 0 40px rgba(255,107,0,0.4)",
                lineHeight: 1.1,
              }}
            >
              ⚡ SONIC TOURNAMENTS
            </div>
            <div
              style={{
                color: C.muted,
                fontSize: 12,
                fontWeight: 600,
                letterSpacing: "0.2em",
                textTransform: "uppercase",
                marginTop: 6,
              }}
            >
              FREE FIRE BATTLE ARENA
            </div>
          </div>

          {/* Card */}
          <div style={{ ...S.card, padding: 28 }}>
            {/* Tabs */}
            <div
              style={{
                display: "flex",
                background: "rgba(255,255,255,0.05)",
                borderRadius: 8,
                padding: 3,
                marginBottom: 24,
              }}
            >
              {(["login", "signup"] as const).map((t) => (
                <button
                  type="button"
                  key={t}
                  data-ocid={`auth.${t}_tab`}
                  onClick={() => {
                    setAuthTab(t);
                    setAuthError("");
                  }}
                  style={{
                    flex: 1,
                    padding: "8px 0",
                    borderRadius: 6,
                    border: "none",
                    fontWeight: 700,
                    fontSize: 13,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    cursor: "pointer",
                    background: authTab === t ? C.accent : "transparent",
                    color: authTab === t ? C.bg : C.muted,
                    transition: "all 0.15s",
                  }}
                >
                  {t === "login" ? "Login" : "Sign Up"}
                </button>
              ))}
            </div>

            <FInput
              label="Username"
              value={authUsername}
              onChange={setAuthUsername}
              placeholder="Enter username"
              id="auth-username"
              ocid="auth.input"
            />
            <FInput
              label="Password"
              value={authPassword}
              onChange={setAuthPassword}
              placeholder="Enter password"
              type="password"
              id="auth-password"
              ocid="auth.password_input"
            />

            {authTab === "signup" && (
              <>
                <FInput
                  label="Player Name"
                  value={authPlayerName}
                  onChange={setAuthPlayerName}
                  placeholder="Enter your player name"
                  id="auth-playername"
                  ocid="auth.playername_input"
                />
                <FInput
                  label="Free Fire UID"
                  value={authFFUID}
                  onChange={setAuthFFUID}
                  placeholder="Enter your Free Fire UID"
                  id="auth-ffuid"
                  ocid="auth.ffuid_input"
                />
              </>
            )}

            {authError && (
              <div
                data-ocid="auth.error_state"
                style={{
                  color: C.error,
                  fontSize: 13,
                  marginBottom: 12,
                  padding: "8px 12px",
                  background: "rgba(255,77,77,0.1)",
                  borderRadius: 6,
                  border: "1px solid rgba(255,77,77,0.2)",
                }}
              >
                {authError}
              </div>
            )}

            <button
              type="button"
              data-ocid="auth.submit_button"
              style={{
                ...S.primaryBtn,
                width: "100%",
                padding: "12px 0",
                fontSize: 14,
              }}
              onClick={handleAuth}
              disabled={authLoading || isFetching}
            >
              {authLoading
                ? "Please wait..."
                : authTab === "login"
                  ? "⚡ Login"
                  : "Create Account"}
            </button>

            <div
              style={{
                textAlign: "center",
                marginTop: 16,
                color: C.muted,
                fontSize: 12,
              }}
            >
              {authTab === "login" ? (
                <>
                  Don&apos;t have an account?{" "}
                  <button
                    type="button"
                    onClick={() => setAuthTab("signup")}
                    style={{
                      background: "none",
                      border: "none",
                      color: C.accent,
                      cursor: "pointer",
                      fontWeight: 600,
                    }}
                  >
                    Sign Up
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{" "}
                  <button
                    type="button"
                    onClick={() => setAuthTab("login")}
                    style={{
                      background: "none",
                      border: "none",
                      color: C.accent,
                      cursor: "pointer",
                      fontWeight: 600,
                    }}
                  >
                    Login
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Admin shortcut */}
          <div style={{ textAlign: "center", marginTop: 16 }}>
            <button
              type="button"
              data-ocid="admin.open_modal_button"
              onClick={() => setView("admin")}
              style={{
                background: "none",
                border: "none",
                color: C.muted,
                fontSize: 11,
                cursor: "pointer",
                letterSpacing: "0.06em",
              }}
            >
              🔐 Admin Panel
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // ADMIN VIEW
  // ═══════════════════════════════════════════════════════════════════════════
  if (view === "admin") {
    const adminTabs = [
      "Coin Management",
      "User Management",
      "Room Credentials",
      "Match Finance",
      "Deposits",
      "Withdrawals",
    ];

    return (
      <div
        style={{
          minHeight: "100vh",
          background: C.bg,
          padding: 20,
          position: "relative",
        }}
      >
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundImage:
              "url('/assets/uploads/file_0000000037b071fd94d793a4186063d7-019d2de8-cb06-728e-8b6e-c3ec89f51c25-6.png')",
            backgroundSize: "cover",
            backgroundPosition: "center",
            opacity: 0.08,
            zIndex: 0,
            pointerEvents: "none",
          }}
        />
        <NotifBanner notif={notif} />

        {/* Admin Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 24,
            paddingBottom: 16,
            borderBottom: `1px solid ${C.borderSubtle}`,
          }}
        >
          <div>
            <div
              style={{
                fontSize: 20,
                fontWeight: 900,
                color: C.accent,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
              }}
            >
              ⚡ SONIC TOURNAMENTS
            </div>
            <div
              style={{
                color: C.muted,
                fontSize: 11,
                letterSpacing: "0.15em",
                textTransform: "uppercase",
              }}
            >
              Admin Control Panel
            </div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            {currentUser && (
              <button
                type="button"
                data-ocid="admin.main_link"
                style={S.secondaryBtn}
                onClick={() => setView("main")}
              >
                ← Back to Game
              </button>
            )}
            <button
              type="button"
              data-ocid="admin.logout_button"
              style={S.dangerBtn}
              onClick={() => {
                setIsAdminLoggedIn(false);
                setAdminPwInput("");
                setView(currentUser ? "main" : "login");
              }}
            >
              Exit Admin
            </button>
          </div>
        </div>

        {/* Admin Password Gate */}
        {!isAdminLoggedIn ? (
          <div
            style={{
              maxWidth: 360,
              margin: "80px auto",
              ...S.card,
              padding: 28,
            }}
          >
            <div
              style={{
                ...S.sectionTitle,
                textAlign: "center",
                marginBottom: 20,
              }}
            >
              🔐 Admin Access
            </div>
            <FInput
              label="Admin Password"
              value={adminPwInput}
              onChange={setAdminPwInput}
              type="password"
              placeholder="Enter admin password"
              ocid="admin.input"
            />
            <button
              type="button"
              data-ocid="admin.submit_button"
              style={{ ...S.primaryBtn, width: "100%", padding: "11px 0" }}
              onClick={handleAdminLogin}
            >
              Unlock Admin Panel
            </button>
          </div>
        ) : (
          <>
            {/* Admin Tab Nav */}
            <div
              style={{
                display: "flex",
                gap: 4,
                flexWrap: "wrap",
                marginBottom: 24,
                padding: "4px",
                background: "rgba(255,255,255,0.04)",
                borderRadius: 10,
              }}
            >
              {adminTabs.map((tab, i) => (
                <button
                  type="button"
                  key={tab}
                  data-ocid={`admin.tab.${i + 1}`}
                  onClick={() => setAdminTab(i)}
                  style={{
                    padding: "8px 14px",
                    borderRadius: 7,
                    border: "none",
                    fontWeight: 700,
                    fontSize: 11,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    cursor: "pointer",
                    background: adminTab === i ? C.accent : "transparent",
                    color: adminTab === i ? C.bg : C.muted,
                    transition: "all 0.15s",
                  }}
                >
                  {tab}
                </button>
              ))}
            </div>

            {/* ── Tab 0: Coin Management ── */}
            {adminTab === 0 && (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
                  gap: 20,
                }}
                data-ocid="admin.coin_management.panel"
              >
                {/* Add Coins */}
                <div style={S.card}>
                  <div style={S.sectionTitle}>➕ Add Coins to User</div>
                  <FInput
                    label="Free Fire UID"
                    value={adminAddFFUID}
                    onChange={setAdminAddFFUID}
                    placeholder="Enter player's Free Fire UID"
                    type="text"
                    ocid="admin.add_coins.input"
                  />
                  <FInput
                    label="Amount (₹)"
                    value={adminAddAmount}
                    onChange={setAdminAddAmount}
                    placeholder="Amount to add"
                    type="number"
                    ocid="admin.add_coins_amount.input"
                  />
                  <button
                    type="button"
                    data-ocid="admin.add_coins.primary_button"
                    style={S.primaryBtn}
                    onClick={handleAdminAddCoins}
                  >
                    ➕ Add Coins
                  </button>
                </div>

                {/* Cut Coins */}
                <div style={S.card}>
                  <div style={S.sectionTitle}>✂️ Cut Coins from User</div>
                  <FInput
                    label="Free Fire UID"
                    value={adminCutFFUID}
                    onChange={setAdminCutFFUID}
                    placeholder="Enter player's Free Fire UID"
                    type="text"
                    ocid="admin.cut_coins.input"
                  />
                  <FInput
                    label="Amount (₹)"
                    value={adminCutAmount}
                    onChange={setAdminCutAmount}
                    placeholder="Amount to deduct"
                    type="number"
                    ocid="admin.cut_coins_amount.input"
                  />
                  <button
                    type="button"
                    data-ocid="admin.cut_coins.delete_button"
                    style={S.dangerBtn}
                    onClick={handleAdminCutCoins}
                  >
                    ✂️ Cut Coins
                  </button>
                </div>
              </div>
            )}

            {/* ── Tab 1: User Management ── */}
            {adminTab === 1 && (
              <div
                data-ocid="admin.user_management.panel"
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
                  gap: 20,
                }}
              >
                {/* Live Active Accounts */}
                <div style={{ ...S.card, gridColumn: "1 / -1" }}>
                  <div style={S.sectionTitle}>📡 Live Active Accounts</div>
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 16 }}
                  >
                    <div
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: "50%",
                        background: C.success,
                        boxShadow: `0 0 8px ${C.success}`,
                      }}
                      className="active-dot"
                    />
                    <div
                      data-ocid="admin.active_accounts.card"
                      style={{
                        fontSize: 48,
                        fontWeight: 900,
                        color: C.accent,
                        textShadow: `0 0 20px ${C.accent}66`,
                        lineHeight: 1,
                      }}
                    >
                      {activeAccounts !== null ? String(activeAccounts) : "—"}
                    </div>
                    <div style={{ color: C.muted, fontSize: 14 }}>
                      currently active
                      <br />
                      <span style={{ fontSize: 11 }}>
                        Auto-refreshes every 30s
                      </span>
                    </div>
                  </div>
                </div>

                {/* Block User */}
                <div style={S.card}>
                  <div style={S.sectionTitle}>🚫 Block User</div>
                  <FInput
                    label="User ID"
                    value={blockUserId}
                    onChange={setBlockUserId}
                    placeholder="User ID to block"
                    type="number"
                    ocid="admin.block_user.input"
                  />
                  <button
                    type="button"
                    data-ocid="admin.block_user.delete_button"
                    style={S.dangerBtn}
                    onClick={handleBlockUser}
                  >
                    🚫 Block User
                  </button>
                </div>

                {/* Unblock User */}
                <div style={S.card}>
                  <div style={S.sectionTitle}>✅ Unblock User</div>
                  <FInput
                    label="User ID"
                    value={unblockUserId}
                    onChange={setUnblockUserId}
                    placeholder="User ID to unblock"
                    type="number"
                    ocid="admin.unblock_user.input"
                  />
                  <button
                    type="button"
                    data-ocid="admin.unblock_user.primary_button"
                    style={S.primaryBtn}
                    onClick={handleUnblockUser}
                  >
                    ✅ Unblock User
                  </button>
                </div>
              </div>
            )}

            {/* ── Tab 2: Room Credentials ── */}
            {adminTab === 2 && (
              <div data-ocid="admin.room_credentials.panel">
                <div style={{ marginBottom: 16, textAlign: "center" }}>
                  <button
                    type="button"
                    onClick={handleResetGameModes}
                    style={{
                      background: "#ef4444",
                      color: "#fff",
                      border: "none",
                      borderRadius: 8,
                      padding: "10px 24px",
                      fontWeight: 700,
                      fontSize: 14,
                      cursor: "pointer",
                    }}
                  >
                    🔄 Reset to 5 Slots (1V1, 2V2, CS, Solo Sniper, Clash Squad
                    Pro)
                  </button>
                </div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
                    gap: 16,
                  }}
                >
                  {gameModes.map((mode, i) => {
                    const key = String(mode.id);
                    const cred = roomCreds[key] ?? {
                      roomId: "",
                      roomPw: "",
                      bannerUrl: "",
                      timeSlot: "",
                    };
                    return (
                      <div
                        key={key}
                        data-ocid={`admin.room.card.${i + 1}`}
                        style={S.card}
                      >
                        <div style={{ ...S.sectionTitle, marginBottom: 10 }}>
                          🏟️ {mode.name}
                        </div>
                        <div
                          style={{
                            color: C.muted,
                            fontSize: 11,
                            marginBottom: 12,
                          }}
                        >
                          Status:{" "}
                          <span
                            style={{
                              color: mode.isRoomReady ? C.success : C.warn,
                            }}
                          >
                            {mode.isRoomReady ? "Ready" : "Waiting"}
                          </span>
                        </div>
                        <FInput
                          label="Room ID"
                          value={cred.roomId}
                          onChange={(v) =>
                            setRoomCreds((prev) => ({
                              ...prev,
                              [key]: { ...prev[key], roomId: v },
                            }))
                          }
                          placeholder="Enter room ID"
                          ocid={`admin.room_id.input.${i + 1}`}
                        />
                        <FInput
                          label="Room Password"
                          value={cred.roomPw}
                          onChange={(v) =>
                            setRoomCreds((prev) => ({
                              ...prev,
                              [key]: { ...prev[key], roomPw: v },
                            }))
                          }
                          placeholder="Enter room password"
                          ocid={`admin.room_pw.input.${i + 1}`}
                        />
                        <FInput
                          label="Time Slot (e.g. 8:00 PM)"
                          value={cred.timeSlot ?? ""}
                          onChange={(v) =>
                            setRoomCreds((prev) => ({
                              ...prev,
                              [key]: { ...prev[key], timeSlot: v },
                            }))
                          }
                          placeholder="e.g. 8:00 PM or 9:30 PM"
                          ocid={`admin.time_slot.input.${i + 1}`}
                        />
                        <div style={{ display: "flex", gap: 8 }}>
                          <button
                            type="button"
                            data-ocid={`admin.set_room_creds.save_button.${i + 1}`}
                            style={{ ...S.primaryBtn, flex: 1 }}
                            onClick={() => handleSetRoomCreds(key)}
                          >
                            Set Credentials
                          </button>
                          <button
                            type="button"
                            data-ocid={`admin.release_room.secondary_button.${i + 1}`}
                            style={{ ...S.dangerBtn, flex: 1 }}
                            onClick={() => handleReleaseRoom(key)}
                          >
                            Release Room
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── Tab 3: Match Finance ── */}
            {adminTab === 3 && (
              <div data-ocid="admin.match_finance.panel">
                {/* Per-mode fee/commission config */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
                    gap: 16,
                    marginBottom: 24,
                  }}
                >
                  {gameModes.map((mode, i) => {
                    const key = String(mode.id);
                    const prizePool =
                      (safeBI(modeEntryFees[key] ?? "0") *
                        mode.maxPlayers *
                        (100n - safeBI(modeCommissions[key] ?? "0"))) /
                      100n;
                    return (
                      <div
                        key={key}
                        data-ocid={`admin.finance.card.${i + 1}`}
                        style={S.card}
                      >
                        <div style={S.sectionTitle}>💰 {mode.name}</div>

                        {/* Prize pool preview */}
                        <div
                          style={{
                            background: C.accentDim,
                            borderRadius: 8,
                            padding: "8px 12px",
                            marginBottom: 12,
                            display: "grid",
                            gridTemplateColumns: "1fr 1fr",
                            gap: 8,
                          }}
                        >
                          <div>
                            <div
                              style={{
                                color: C.muted,
                                fontSize: 10,
                                fontWeight: 600,
                                textTransform: "uppercase",
                              }}
                            >
                              Prize Pool
                            </div>
                            <div style={{ color: C.accent, fontWeight: 700 }}>
                              ₹{fmt(prizePool)}
                            </div>
                          </div>
                          <div>
                            <div
                              style={{
                                color: C.muted,
                                fontSize: 10,
                                fontWeight: 600,
                                textTransform: "uppercase",
                              }}
                            >
                              Max Players
                            </div>
                            <div style={{ color: C.text, fontWeight: 600 }}>
                              {String(mode.maxPlayers)}
                            </div>
                          </div>
                        </div>

                        <div
                          style={{
                            display: "flex",
                            gap: 8,
                            alignItems: "flex-end",
                          }}
                        >
                          <div style={{ flex: 1 }}>
                            <FInput
                              label="Entry Fee (₹)"
                              value={modeEntryFees[key] ?? ""}
                              onChange={(v) =>
                                setModeEntryFees((prev) => ({
                                  ...prev,
                                  [key]: v,
                                }))
                              }
                              type="number"
                              placeholder="Entry fee"
                              ocid={`admin.entry_fee.input.${i + 1}`}
                            />
                          </div>
                          <button
                            type="button"
                            data-ocid={`admin.entry_fee.save_button.${i + 1}`}
                            style={{
                              ...S.primaryBtn,
                              marginBottom: 12,
                              whiteSpace: "nowrap",
                            }}
                            onClick={() => handleSaveEntryFee(key)}
                          >
                            Save
                          </button>
                        </div>

                        <div
                          style={{
                            display: "flex",
                            gap: 8,
                            alignItems: "flex-end",
                          }}
                        >
                          <div style={{ flex: 1 }}>
                            <FInput
                              label="Commission %"
                              value={modeCommissions[key] ?? ""}
                              onChange={(v) =>
                                setModeCommissions((prev) => ({
                                  ...prev,
                                  [key]: v,
                                }))
                              }
                              type="number"
                              placeholder="Commission %"
                              ocid={`admin.commission.input.${i + 1}`}
                            />
                          </div>
                          <button
                            type="button"
                            data-ocid={`admin.commission.save_button.${i + 1}`}
                            style={{
                              ...S.secondaryBtn,
                              marginBottom: 12,
                              whiteSpace: "nowrap",
                            }}
                            onClick={() => handleSaveCommission(key)}
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Active Matches Table */}
                <div style={S.card}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: 14,
                    }}
                  >
                    <div style={S.sectionTitle}>📊 Active Matches</div>
                    <button
                      type="button"
                      data-ocid="admin.load_matches.secondary_button"
                      style={S.secondaryBtn}
                      onClick={handleLoadActiveMatches}
                    >
                      Load Matches
                    </button>
                  </div>

                  {activeMatches.length === 0 ? (
                    <div
                      data-ocid="admin.matches.empty_state"
                      style={{
                        color: C.muted,
                        textAlign: "center",
                        padding: "20px 0",
                        fontSize: 13,
                      }}
                    >
                      No active matches. Click "Load Matches" to refresh.
                    </div>
                  ) : (
                    <div style={{ overflowX: "auto" }}>
                      <table style={tableStyle} data-ocid="admin.matches.table">
                        <thead>
                          <tr>
                            <th style={thStyle}>Match ID</th>
                            <th style={thStyle}>Mode</th>
                            <th style={thStyle}>Players (IDs)</th>
                            <th style={thStyle}>Entry Fees</th>
                            <th style={thStyle}>Prize Pool</th>
                            <th style={thStyle}>Commission</th>
                            <th style={thStyle}>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activeMatches.map((m, i) => (
                            <tr
                              key={String(m.id)}
                              data-ocid={`admin.matches.row.${i + 1}`}
                            >
                              <td
                                style={{
                                  ...tdStyle,
                                  color: C.accent,
                                  fontWeight: 700,
                                }}
                              >
                                #{String(m.id)}
                              </td>
                              <td style={tdStyle}>#{String(m.modeId)}</td>
                              <td style={tdStyle}>
                                <div
                                  style={{
                                    display: "flex",
                                    flexWrap: "wrap",
                                    gap: 4,
                                  }}
                                >
                                  {m.players.map((pid) => (
                                    <span
                                      key={String(pid)}
                                      style={{
                                        background: C.accentDim,
                                        color: C.accent,
                                        padding: "2px 6px",
                                        borderRadius: 4,
                                        fontSize: 11,
                                        fontWeight: 700,
                                      }}
                                    >
                                      UID:{String(pid)}
                                    </span>
                                  ))}
                                </div>
                              </td>
                              <td style={tdStyle}>
                                ₹{fmt(m.entryFeesCollected)}
                              </td>
                              <td
                                style={{
                                  ...tdStyle,
                                  color: C.accent,
                                  fontWeight: 700,
                                }}
                              >
                                ₹{fmt(m.prizePool)}
                              </td>
                              <td style={{ ...tdStyle, color: C.warn }}>
                                ₹{fmt(m.commission)}
                              </td>
                              <td style={tdStyle}>
                                <span
                                  style={{
                                    padding: "2px 8px",
                                    borderRadius: 4,
                                    fontSize: 10,
                                    fontWeight: 700,
                                    textTransform: "uppercase",
                                    background:
                                      m.status === "active"
                                        ? "rgba(0,255,136,0.15)"
                                        : "rgba(255,170,0,0.15)",
                                    color:
                                      m.status === "active"
                                        ? C.success
                                        : C.warn,
                                  }}
                                >
                                  {m.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Complete match */}
                  <div
                    style={{
                      marginTop: 20,
                      paddingTop: 16,
                      borderTop: `1px solid ${C.borderSubtle}`,
                    }}
                  >
                    <div style={{ ...S.sectionTitle, marginBottom: 10 }}>
                      🏆 Complete Match
                    </div>
                    <div
                      style={{
                        display: "flex",
                        gap: 8,
                        flexWrap: "wrap",
                        alignItems: "flex-end",
                      }}
                    >
                      <div style={{ flex: 1, minWidth: 140 }}>
                        <FInput
                          label="Match ID"
                          value={completeMatchId}
                          onChange={setCompleteMatchId}
                          type="number"
                          placeholder="Match ID"
                          ocid="admin.complete_match.input"
                        />
                      </div>
                      <div style={{ flex: 1, minWidth: 140 }}>
                        <FInput
                          label="Winner User ID"
                          value={completeWinnerId}
                          onChange={setCompleteWinnerId}
                          type="number"
                          placeholder="Winner UID"
                          ocid="admin.winner.input"
                        />
                      </div>
                      <button
                        type="button"
                        data-ocid="admin.complete_match.primary_button"
                        style={{ ...S.primaryBtn, marginBottom: 12 }}
                        onClick={handleCompleteMatch}
                      >
                        🏆 Complete
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ── Tab 4: Deposits ── */}
            {adminTab === 4 && (
              <div data-ocid="admin.deposits.panel" style={S.card}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 14,
                  }}
                >
                  <div style={S.sectionTitle}>💳 Pending Deposits</div>
                  <button
                    type="button"
                    data-ocid="admin.load_deposits.secondary_button"
                    style={S.secondaryBtn}
                    onClick={handleLoadDeposits}
                  >
                    Load Deposits
                  </button>
                </div>

                {!depositsLoaded ? (
                  <div
                    style={{
                      color: C.muted,
                      textAlign: "center",
                      padding: "20px 0",
                      fontSize: 13,
                    }}
                  >
                    Click &quot;Load Deposits&quot; to view pending requests.
                  </div>
                ) : deposits.length === 0 ? (
                  <div
                    data-ocid="admin.deposits.empty_state"
                    style={{
                      color: C.muted,
                      textAlign: "center",
                      padding: "20px 0",
                      fontSize: 13,
                    }}
                  >
                    No pending deposits.
                  </div>
                ) : (
                  <div style={{ overflowX: "auto" }}>
                    <table style={tableStyle} data-ocid="admin.deposits.table">
                      <thead>
                        <tr>
                          <th style={thStyle}>Req ID</th>
                          <th style={thStyle}>User ID</th>
                          <th style={thStyle}>UTR Number</th>
                          <th style={thStyle}>Amount</th>
                          <th style={thStyle}>Date</th>
                          <th style={thStyle}>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {deposits.map((d, i) => (
                          <tr
                            key={String(d.id)}
                            data-ocid={`admin.deposits.row.${i + 1}`}
                          >
                            <td style={{ ...tdStyle, color: C.accent }}>
                              #{String(d.id)}
                            </td>
                            <td style={tdStyle}>UID:{String(d.userId)}</td>
                            <td style={{ ...tdStyle, fontFamily: "monospace" }}>
                              {d.utrNumber}
                            </td>
                            <td
                              style={{
                                ...tdStyle,
                                color: C.success,
                                fontWeight: 700,
                              }}
                            >
                              ₹{fmt(d.amount)}
                            </td>
                            <td
                              style={{
                                ...tdStyle,
                                color: C.muted,
                                fontSize: 11,
                              }}
                            >
                              {new Date(
                                Number(d.createdAt) / 1_000_000,
                              ).toLocaleDateString()}
                            </td>
                            <td style={tdStyle}>
                              <button
                                type="button"
                                data-ocid={`admin.approve_deposit.primary_button.${i + 1}`}
                                style={{ ...S.primaryBtn, padding: "5px 12px" }}
                                onClick={() => handleApproveDeposit(d.id)}
                              >
                                ✅ Approve
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* ── Tab 5: Withdrawals ── */}
            {adminTab === 5 && (
              <div data-ocid="admin.withdrawals.panel" style={S.card}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 14,
                  }}
                >
                  <div style={S.sectionTitle}>💸 Pending Withdrawals</div>
                  <button
                    type="button"
                    data-ocid="admin.load_withdrawals.secondary_button"
                    style={S.secondaryBtn}
                    onClick={handleLoadWithdrawals}
                  >
                    Load Withdrawals
                  </button>
                </div>

                {!withdrawalsLoaded ? (
                  <div
                    style={{
                      color: C.muted,
                      textAlign: "center",
                      padding: "20px 0",
                      fontSize: 13,
                    }}
                  >
                    Click &quot;Load Withdrawals&quot; to view pending requests.
                  </div>
                ) : withdrawals.length === 0 ? (
                  <div
                    data-ocid="admin.withdrawals.empty_state"
                    style={{
                      color: C.muted,
                      textAlign: "center",
                      padding: "20px 0",
                      fontSize: 13,
                    }}
                  >
                    No pending withdrawals.
                  </div>
                ) : (
                  <div style={{ overflowX: "auto" }}>
                    <table
                      style={tableStyle}
                      data-ocid="admin.withdrawals.table"
                    >
                      <thead>
                        <tr>
                          <th style={thStyle}>Req ID</th>
                          <th style={thStyle}>User ID</th>
                          <th style={thStyle}>UPI ID</th>
                          <th style={thStyle}>Amount</th>
                          <th style={thStyle}>Date</th>
                          <th style={thStyle}>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {withdrawals.map((w, i) => (
                          <tr
                            key={String(w.id)}
                            data-ocid={`admin.withdrawals.row.${i + 1}`}
                          >
                            <td style={{ ...tdStyle, color: C.accent }}>
                              #{String(w.id)}
                            </td>
                            <td style={tdStyle}>UID:{String(w.userId)}</td>
                            <td style={{ ...tdStyle, fontFamily: "monospace" }}>
                              {w.upiId}
                            </td>
                            <td
                              style={{
                                ...tdStyle,
                                color: C.warn,
                                fontWeight: 700,
                              }}
                            >
                              ₹{fmt(w.amount)}
                            </td>
                            <td
                              style={{
                                ...tdStyle,
                                color: C.muted,
                                fontSize: 11,
                              }}
                            >
                              {new Date(
                                Number(w.createdAt) / 1_000_000,
                              ).toLocaleDateString()}
                            </td>
                            <td style={tdStyle}>
                              <button
                                type="button"
                                data-ocid={`admin.process_withdrawal.primary_button.${i + 1}`}
                                style={{ ...S.primaryBtn, padding: "5px 12px" }}
                                onClick={() => handleProcessWithdrawal(w.id)}
                              >
                                💸 Process
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* Footer */}
        <footer
          style={{
            textAlign: "center",
            color: C.muted,
            fontSize: 11,
            marginTop: 48,
            paddingTop: 16,
            borderTop: `1px solid ${C.borderSubtle}`,
          }}
        >
          © {new Date().getFullYear()}.{" "}
          <a
            href={`https://caffeine.ai?utm_source=caffeine-footer&utm_medium=referral&utm_content=${encodeURIComponent(window.location.hostname)}`}
            target="_blank"
            rel="noreferrer"
            style={{ color: C.accent, textDecoration: "none" }}
          >
            Built with ❤️ using caffeine.ai
          </a>
        </footer>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // MAIN VIEW
  // ═══════════════════════════════════════════════════════════════════════════
  return (
    <div style={{ minHeight: "100vh", background: C.bg }}>
      <NotifBanner notif={notif} />

      {/* ── Header ── */}
      <header
        style={{
          background: "rgba(15,20,26,0.95)",
          borderBottom: "1px solid rgba(201,255,0,0.2)",
          backdropFilter: "blur(12px)",
          position: "sticky",
          top: 0,
          zIndex: 100,
          padding: "0 20px",
        }}
      >
        <div
          style={{
            maxWidth: 1280,
            margin: "0 auto",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            height: 60,
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          {/* Logo */}
          <div
            style={{
              fontSize: 18,
              fontWeight: 900,
              color: C.accent,
              letterSpacing: "0.06em",
              textShadow: `0 0 16px ${C.accent}66`,
              textTransform: "uppercase",
            }}
          >
            ⚡ SONIC TOURNAMENTS
          </div>

          {/* Right side */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              flexWrap: "wrap",
            }}
          >
            {/* Username + coins */}
            {currentUser && (
              <div
                style={{
                  background: C.accentDim,
                  border: "1px solid rgba(214,255,0,0.25)",
                  borderRadius: 8,
                  padding: "5px 12px",
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  fontSize: 13,
                }}
              >
                <span style={{ color: C.accent, fontWeight: 700 }}>
                  @{currentUser.username}
                </span>
                <span style={{ color: C.borderSubtle }}>|</span>
                <span style={{ color: C.text, fontWeight: 600 }}>
                  🪙 {fmt(currentUser.coins)}
                </span>
                <span style={{ color: C.muted, fontSize: 10 }}>
                  UID:{currentUser.id}
                </span>
              </div>
            )}

            <button
              type="button"
              data-ocid="header.add_coins.open_modal_button"
              style={S.primaryBtn}
              onClick={() => {
                setShowAddCoins(!showAddCoins);
                setShowWithdraw(false);
              }}
            >
              ➕ Add Coins
            </button>

            <button
              type="button"
              data-ocid="header.withdraw.open_modal_button"
              style={S.secondaryBtn}
              onClick={() => {
                setShowWithdraw(!showWithdraw);
                setShowAddCoins(false);
              }}
            >
              💸 Withdraw
            </button>

            <button
              type="button"
              data-ocid="header.admin.open_modal_button"
              style={{
                background: "rgba(255,107,0,0.15)",
                color: "#FF6B00",
                fontWeight: 700,
                padding: "7px 12px",
                borderRadius: 8,
                border: "1px solid rgba(255,107,0,0.4)",
                cursor: "pointer",
                fontSize: 12,
              }}
              onClick={() => setView("admin")}
            >
              🔐 Admin
            </button>

            <button
              type="button"
              data-ocid="header.logout.button"
              style={S.dangerBtn}
              onClick={handleLogout}
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* ── Add Coins Panel ── */}
      {showAddCoins && (
        <div
          data-ocid="add_coins.panel"
          className="slide-down"
          style={{
            background: "#0D1218",
            borderBottom: C.neonBorder,
            padding: "20px",
          }}
        >
          <div style={{ maxWidth: 800, margin: "0 auto" }}>
            <div style={{ ...S.sectionTitle, marginBottom: 16 }}>
              ➕ Add Coins via UPI
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
                gap: 20,
              }}
            >
              {/* UPI Info */}
              <div
                style={{
                  background: C.accentDim,
                  border: "1px solid rgba(214,255,0,0.25)",
                  borderRadius: 10,
                  padding: 16,
                }}
              >
                <div
                  style={{
                    color: C.accent,
                    fontWeight: 700,
                    marginBottom: 10,
                    fontSize: 13,
                  }}
                >
                  Payment Details
                </div>
                <div style={{ marginBottom: 8 }}>
                  <div style={S.label}>UPI ID</div>
                  <div
                    style={{
                      color: C.text,
                      fontFamily: "monospace",
                      fontSize: 16,
                      fontWeight: 700,
                      letterSpacing: "0.04em",
                    }}
                  >
                    8247835354@ibl
                  </div>
                </div>
                <div style={{ marginTop: 12 }}>
                  <a
                    href="https://wa.me/917093950513"
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      background: "rgba(37,211,102,0.15)",
                      border: "1px solid rgba(37,211,102,0.3)",
                      color: "#25D366",
                      padding: "7px 14px",
                      borderRadius: 8,
                      textDecoration: "none",
                      fontWeight: 600,
                      fontSize: 13,
                    }}
                  >
                    💬 WhatsApp: +91 70939 50513
                  </a>
                </div>
              </div>

              {/* Deposit Form */}
              <div>
                <FInput
                  label="UTR / Transaction Number"
                  value={depositUtr}
                  onChange={setDepositUtr}
                  placeholder="Enter UTR number"
                  ocid="deposit.utr.input"
                />
                <FInput
                  label="Amount (₹)"
                  value={depositAmount}
                  onChange={setDepositAmount}
                  placeholder="Amount you paid"
                  type="number"
                  ocid="deposit.amount.input"
                />
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    type="button"
                    data-ocid="deposit.submit_button"
                    style={S.primaryBtn}
                    onClick={handleDepositRequest}
                    disabled={depositLoading}
                  >
                    {depositLoading ? "Submitting..." : "Submit Request"}
                  </button>
                  <button
                    type="button"
                    data-ocid="deposit.cancel_button"
                    style={S.secondaryBtn}
                    onClick={() => setShowAddCoins(false)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Withdraw Panel ── */}
      {showWithdraw && (
        <div
          data-ocid="withdraw.panel"
          className="slide-down"
          style={{
            background: "#0D1218",
            borderBottom: C.neonBorder,
            padding: "20px",
          }}
        >
          <div style={{ maxWidth: 600, margin: "0 auto" }}>
            <div style={{ ...S.sectionTitle, marginBottom: 16 }}>
              💸 Withdraw Coins
            </div>
            <div
              style={{
                background: "rgba(255,170,0,0.08)",
                border: "1px solid rgba(255,170,0,0.25)",
                borderRadius: 8,
                padding: "10px 14px",
                marginBottom: 16,
                color: C.warn,
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              ⚠️ Minimum withdrawal: ₹100 &nbsp;|&nbsp; Maximum: ₹300
            </div>
            <FInput
              label="Your UPI ID"
              value={withdrawUpi}
              onChange={setWithdrawUpi}
              placeholder="yourname@upi"
              ocid="withdraw.upi.input"
            />
            <FInput
              label="Amount (₹100 – ₹300)"
              value={withdrawAmount}
              onChange={setWithdrawAmount}
              placeholder="Enter amount"
              type="number"
              ocid="withdraw.amount.input"
            />
            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                data-ocid="withdraw.submit_button"
                style={S.primaryBtn}
                onClick={handleWithdrawRequest}
                disabled={withdrawLoading}
              >
                {withdrawLoading ? "Submitting..." : "Request Withdrawal"}
              </button>
              <button
                type="button"
                data-ocid="withdraw.cancel_button"
                style={S.secondaryBtn}
                onClick={() => setShowWithdraw(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Main Content ── */}
      <main style={{ maxWidth: 1280, margin: "0 auto", padding: "32px 20px" }}>
        {/* Hero section */}
        <div style={{ marginBottom: 32 }}>
          <div
            style={{
              fontSize: 28,
              fontWeight: 900,
              color: C.text,
              letterSpacing: "0.04em",
              textTransform: "uppercase",
            }}
          >
            Choose Your{" "}
            <span
              style={{
                color: C.accent,
                textShadow: `0 0 20px ${C.accent}66`,
              }}
            >
              Battle Mode
            </span>
          </div>
          <div style={{ color: C.muted, fontSize: 14, marginTop: 6 }}>
            Join a match, pay the entry fee, and compete for the prize pool.
          </div>
        </div>

        {/* User Dashboard Card */}
        {currentUser && (
          <div
            data-ocid="user.dashboard.card"
            style={{
              ...S.card,
              marginBottom: 28,
              display: "flex",
              flexWrap: "wrap",
              gap: 20,
              alignItems: "center",
              background: "linear-gradient(135deg, #0F141A 0%, #131A22 100%)",
            }}
          >
            <div style={{ flex: 1, minWidth: 200 }}>
              <div
                style={{
                  color: C.muted,
                  fontSize: 10,
                  fontWeight: 600,
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                  marginBottom: 4,
                }}
              >
                Your Account
              </div>
              <div style={{ fontSize: 20, fontWeight: 800, color: C.text }}>
                @{currentUser.username}
              </div>
              <div style={{ color: C.muted, fontSize: 12, marginTop: 2 }}>
                User ID: #{currentUser.id}
              </div>
            </div>
            <div
              style={{
                background: C.accentDim,
                borderRadius: 10,
                padding: "12px 20px",
                textAlign: "center",
              }}
            >
              <div
                style={{
                  color: C.muted,
                  fontSize: 10,
                  fontWeight: 600,
                  letterSpacing: "0.1em",
                  textTransform: "uppercase",
                }}
              >
                Balance
              </div>
              <div
                style={{
                  fontSize: 28,
                  fontWeight: 900,
                  color: C.accent,
                  textShadow: `0 0 16px ${C.accent}66`,
                }}
              >
                🪙 {fmt(currentUser.coins)}
              </div>
            </div>
            <div
              style={{
                background: "rgba(255,255,255,0.04)",
                borderRadius: 10,
                padding: "12px 20px",
                fontSize: 12,
                color: C.muted,
                lineHeight: 1.8,
              }}
            >
              <div>📌 Entry fees deducted on join</div>
              <div>🏆 Prizes credited automatically</div>
              <div>💳 Min withdrawal: ₹100</div>
            </div>
          </div>
        )}

        {/* Game Mode Cards */}
        {gameModes.length === 0 ? (
          <div
            data-ocid="gamemodes.loading_state"
            style={{
              textAlign: "center",
              padding: "60px 20px",
              color: C.muted,
            }}
          >
            <div style={{ fontSize: 40, marginBottom: 12 }}>⚡</div>
            <div style={{ fontSize: 14, fontWeight: 600 }}>
              Loading game modes...
            </div>
          </div>
        ) : (
          <div
            data-ocid="gamemodes.list"
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
              gap: 20,
            }}
          >
            {gameModes.map((mode, i) => {
              if (!CARD_POSTERS[i]) return null;
              return (
                <GameModeCard
                  key={String(mode.id)}
                  mode={mode}
                  onJoin={handleJoinMatch}
                  idx={i}
                />
              );
            })}
          </div>
        )}

        {/* How it works */}
        <section
          style={{
            marginTop: 48,
            ...S.card,
            background: "linear-gradient(135deg, #0F141A 0%, #0D1119 100%)",
          }}
        >
          <div style={{ ...S.sectionTitle, fontSize: 14, marginBottom: 20 }}>
            ⚡ How It Works
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: 16,
            }}
          >
            {[
              {
                icon: "1️⃣",
                title: "Choose Mode",
                desc: "Pick your battle mode and check the entry fee and prize pool.",
              },
              {
                icon: "2️⃣",
                title: "Add Coins",
                desc: "Top up via UPI and submit your UTR for admin approval.",
              },
              {
                icon: "3️⃣",
                title: "Join Match",
                desc: "Click Join Match. Entry fee is deducted from your balance.",
              },
              {
                icon: "4️⃣",
                title: "Get Credentials",
                desc: "Room ID and password appear when admin sets the room.",
              },
              {
                icon: "5️⃣",
                title: "Win & Withdraw",
                desc: "Win the match and withdraw your prize to your UPI ID.",
              },
            ].map((step) => (
              <div key={step.title} style={{ padding: "12px 0" }}>
                <div style={{ fontSize: 24, marginBottom: 6 }}>{step.icon}</div>
                <div
                  style={{
                    color: C.accent,
                    fontWeight: 700,
                    fontSize: 13,
                    marginBottom: 4,
                  }}
                >
                  {step.title}
                </div>
                <div style={{ color: C.muted, fontSize: 12, lineHeight: 1.6 }}>
                  {step.desc}
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer
        style={{
          textAlign: "center",
          color: C.muted,
          fontSize: 11,
          padding: "20px",
          marginTop: 20,
          borderTop: `1px solid ${C.borderSubtle}`,
        }}
      >
        © {new Date().getFullYear()}.{" "}
        <a
          href={`https://caffeine.ai?utm_source=caffeine-footer&utm_medium=referral&utm_content=${encodeURIComponent(window.location.hostname)}`}
          target="_blank"
          rel="noreferrer"
          style={{ color: C.accent, textDecoration: "none" }}
        >
          Built with ❤️ using caffeine.ai
        </a>
      </footer>
    </div>
  );
}
