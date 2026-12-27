"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Star,
  Coffee,
  Database,
  MessageSquare,
  EyeOff,
  Trash2,
  Search,
  RefreshCw,
  LogOut,
  ExternalLink,
  Zap,
  CheckCircle2,
  Plus,
} from "lucide-react";
import type { LiveWireRecord } from "@/app/api/livewire/route";

type AdminTab = "overview" | "picks" | "connect" | "submissions" | "comments" | "hidden";

interface AdminOverviewData {
  summary: {
    totalPicks: number;
    totalHidden: number;
    totalLikes: number;
    totalDbComments: number;
    pendingConnectReqs: number;
    totalConnectReqs: number;
    liveMentorCount: number;
    totalMentors: number;
    userSubmissionCount: number;
    userCommunityCount: number;
  };
  popularPicks: Array<{
    recordId: string;
    rank: number;
    badge?: string;
    note?: string;
    pickedAt: string;
    university: string;
    major: string;
    year: number;
    reviewSnippet: string;
    likes: number;
    comments: number;
  }>;
  hiddenIds: string[];
  connectRequests: Array<{
    id: string;
    mentorId: string;
    mentorNickname: string;
    mentorSchool: string;
    mentorMajor: string;
    mentorPrivateContact: string;
    requesterNick: string;
    requesterRole: string;
    topic: string;
    preferredFormat: string;
    message: string;
    replyContact: string;
    isPassHolder?: boolean;
    createdAt: string;
    status: "pending" | "notified" | "matched";
  }>;
  liveMentors: Array<{
    id: string;
    nickname: string;
    school: string;
    major: string;
    greeting: string;
    priceKrw: number;
    privateContact: string;
    createdAt: string;
  }>;
  userSubmissions: Array<{
    id: string;
    university: string;
    major: string;
    year: number;
    status: string;
    admitted: string[];
    review: string;
    createdAt: string;
  }>;
  recentDbComments: Array<{
    recordId: string;
    commentId: string;
    author: string;
    flair?: string;
    content: string;
    createdAt: string;
  }>;
  userCommunityPosts: Array<{
    id: string;
    board: string;
    title: string;
    author: string;
    authorFlair?: string;
    likes: number;
    commentCount: number;
    createdAt: string;
  }>;
}

export default function AdminConsoleClient() {
  const [authChecked, setAuthChecked] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [password, setPassword] = useState("");
  const [loginErr, setLoginErr] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  const [tab, setTab] = useState<AdminTab>("overview");
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Popular DB live search & manual add
  const [dbSearch, setDbSearch] = useState("");
  const [dbResults, setDbResults] = useState<LiveWireRecord[]>([]);
  const [dbSearching, setDbSearching] = useState(false);
  const [pickBadgeDraft, setPickBadgeDraft] = useState("인기 추천");
  const [manualPickId, setManualPickId] = useState("");
  const [manualHideId, setManualHideId] = useState("");

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (res.status === 401) {
        setIsAdmin(false);
        return;
      }
      const json = await res.json();
      if (json.success) {
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetch("/api/admin/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (j?.isAdmin) {
          setIsAdmin(true);
          void loadOverview();
        }
      })
      .finally(() => setAuthChecked(true));
  }, [loadOverview]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginErr("");
    setLoggingIn(true);
    try {
      const res = await fetch("/api/admin/me", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setLoginErr(json.error || "로그인 실패");
        return;
      }
      setIsAdmin(true);
      setPassword("");
      await loadOverview();
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/me", { method: "DELETE" });
    setIsAdmin(false);
    setData(null);
  };

  const searchRawDb = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setDbSearching(true);
    try {
      const sp = new URLSearchParams({
        mode: "query",
        sort: "rich",
        limit: "15",
      });
      if (dbSearch.trim()) sp.set("q", dbSearch.trim());
      const res = await fetch(`/api/livewire?${sp.toString()}`, { cache: "no-store" });
      const json = await res.json();
      if (json.success && Array.isArray(json.records)) {
        setDbResults(json.records);
      }
    } finally {
      setDbSearching(false);
    }
  };

  const addOrUpdatePick = async (recordId: string, badge?: string, rank?: number) => {
    const res = await fetch("/api/admin/picks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "add",
        recordId,
        badge: badge || pickBadgeDraft || "인기 추천",
        rank,
      }),
    });
    if (res.ok) {
      showToast(`⭐ 인기 DB에 등록했습니다 (${recordId})`);
      setManualPickId("");
      await loadOverview();
    }
  };

  const removePick = async (recordId: string) => {
    const res = await fetch("/api/admin/picks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "remove", recordId }),
    });
    if (res.ok) {
      showToast("인기 DB에서 해제했습니다.");
      await loadOverview();
    }
  };

  const toggleHideRecord = async (recordId: string, action: "hide" | "unhide") => {
    const res = await fetch("/api/admin/hidden", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, recordId }),
    });
    if (res.ok) {
      showToast(action === "hide" ? `🙈 숨김 처리 완료 (${recordId})` : `👁️ 숨김 해제 완료 (${recordId})`);
      setManualHideId("");
      await loadOverview();
    }
  };

  const moderate = async (payload: Record<string, unknown>, okMsg: string) => {
    const res = await fetch("/api/admin/moderate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      showToast(okMsg);
      await loadOverview();
    }
  };

  if (!authChecked) {
    return (
      <main className="max-w-md mx-auto px-4 py-20 text-center text-sm font-bold text-stone-500">
        Loading Admin...
      </main>
    );
  }

  if (!isAdmin) {
    return (
      <main className="max-w-md mx-auto px-4 py-16">
        <form onSubmit={handleLogin} className="nb-box bg-white p-6 sm:p-8 space-y-5">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1 rounded bg-[#18181B] text-[#FDE047] px-2.5 py-0.5 text-[11px] font-black">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>CROSSADMIT ADMIN</span>
            </span>
            <h1 className="text-xl font-black text-[#111111]">관리자 로그인</h1>
            <p className="text-xs text-stone-500 font-medium">
              인기 DB 큐레이션 · 커넥팅 1:1 요청 관리 · 실유저 제보 &amp; 오염 DB 즉시 차단 콘솔
            </p>
          </div>

          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="관리자 비밀번호 입력"
            autoFocus
            className="w-full rounded-xl border-2 border-[#18181B] px-3.5 py-2.5 text-sm font-bold focus:outline-none"
          />

          {loginErr && <p className="text-xs font-black text-rose-600">{loginErr}</p>}

          <button
            type="submit"
            disabled={loggingIn || !password}
            className="nb-btn w-full bg-[#18181B] text-[#FDE047] py-3 text-sm font-black cursor-pointer disabled:opacity-50"
          >
            {loggingIn ? "확인 중..." : "어드민 접속 →"}
          </button>
        </form>
      </main>
    );
  }

  const s = data?.summary;
  const pickedIdSet = new Set((data?.popularPicks || []).map((p) => p.recordId));

  return (
    <main className="max-w-7xl mx-auto px-4 py-6 space-y-5">
      {/* Header */}
      <header className="nb-box bg-[#18181B] text-white p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="rounded bg-[#FDE047] text-[#111111] px-2 py-0.5 text-[11px] font-black">
              ADMIN CONSOLE
            </span>
            <span className="text-xs text-emerald-400 font-bold">
              ● 로그인 활성 (사이트 브라우징 중 원클릭 ⭐픽 · 🙈숨김 버튼 자동 표시)
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black">크로스어드밋 통합 운영 어드민</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/raw?sort=popular"
            className="rounded-lg bg-[#FDE047] text-[#111111] px-3 py-1.5 text-xs font-black inline-flex items-center gap-1"
          >
            <span>🔥 인기 DB 라이브 보기</span>
            <ExternalLink className="w-3 h-3" />
          </Link>
          <button
            type="button"
            onClick={() => void loadOverview()}
            disabled={loading}
            className="rounded-lg border border-white/20 bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>새로고침</span>
          </button>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="rounded-lg border border-rose-400/40 bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>로그아웃</span>
          </button>
        </div>
      </header>

      {toast && (
        <div className="rounded-xl border-2 border-[#18181B] bg-[#A3E635] text-[#111111] px-4 py-2.5 text-xs font-black">
          {toast}
        </div>
      )}

      {/* 6 Tabs */}
      <nav className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { k: "overview", label: "📊 대시보드" },
            { k: "picks", label: `⭐ 인기 DB 픽 (${s?.totalPicks ?? 0})` },
            { k: "connect", label: `☕ 커넥팅 요청 (${s?.pendingConnectReqs ?? 0} 대기 / ${s?.totalConnectReqs ?? 0})` },
            { k: "submissions", label: `📝 실유저 제보 (${s?.userSubmissionCount ?? 0})` },
            { k: "comments", label: `💬 댓글·커뮤니티 (${(s?.totalDbComments ?? 0) + (s?.userCommunityCount ?? 0)})` },
            { k: "hidden", label: `🧹 숨김 DB (${s?.totalHidden ?? 0})` },
          ] as Array<{ k: AdminTab; label: string }>
        ).map((t) => (
          <button
            key={t.k}
            type="button"
            onClick={() => setTab(t.k)}
            className={`rounded-xl border px-3.5 py-2 text-xs font-black cursor-pointer transition ${
              tab === t.k
                ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                : "bg-white text-stone-700 border-stone-300 hover:border-[#18181B]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {/* TAB 1: OVERVIEW */}
      {tab === "overview" && s && (
        <section className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: "에디터 인기 DB 픽", val: s.totalPicks, accent: "text-amber-600", jump: "picks" as AdminTab },
              { label: "커넥팅 대기 요청", val: s.pendingConnectReqs, accent: "text-rose-600", jump: "connect" as AdminTab },
              { label: "신규 2027 멘토", val: s.liveMentorCount, accent: "text-emerald-600", jump: "connect" as AdminTab },
              { label: "실유저 합격 제보", val: s.userSubmissionCount, accent: "text-sky-600", jump: "submissions" as AdminTab },
              { label: "DB 좋아요 / 댓글", val: `${s.totalLikes} / ${s.totalDbComments}`, accent: "text-[#111111]", jump: "comments" as AdminTab },
              { label: "오염 DB 숨김", val: s.totalHidden, accent: "text-stone-600", jump: "hidden" as AdminTab },
            ].map((card) => (
              <button
                key={card.label}
                type="button"
                onClick={() => setTab(card.jump)}
                className="nb-box bg-white p-4 text-left hover:border-[#FDE047] cursor-pointer space-y-1"
              >
                <div className="text-[11px] font-bold text-stone-500">{card.label}</div>
                <div className={`text-2xl font-black tabular ${card.accent}`}>{card.val}</div>
              </button>
            ))}
          </div>

          <div className="nb-box bg-[#FFFBEB] p-5 space-y-2 text-xs sm:text-sm">
            <div className="font-black text-[#111111]">
              💡 대표님 전용 브라우징 원클릭 모드 활성화됨!
            </div>
            <p className="text-stone-700 font-medium leading-relaxed">
              지금 어드민에 로그인된 이 브라우저에서{" "}
              <Link href="/raw" className="underline font-black">/raw 합격 DB</Link>나{" "}
              개별 합격 상세 페이지(<code>/admissions/[id]</code>)를 평소처럼 둘러보시면, 대표님 화면에만{" "}
              <strong>[⭐ 픽]</strong> · <strong>[🙈 숨김]</strong> 버튼이 나타납니다. 좋은 사례를 보자마자
              1초 만에 인기 DB에 올리거나 잘못된 기록을 즉시 숨길 수 있습니다.
            </p>
          </div>
        </section>
      )}

      {/* TAB 2: POPULAR DB PICKS */}
      {tab === "picks" && (
        <section className="space-y-5">
          {/* Current Picks */}
          <div className="nb-box bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-black text-[#111111] flex items-center gap-1.5">
                <Star className="w-4 h-4 text-amber-500 fill-current" />
                <span>현재 대표님 선택 인기 DB ({data?.popularPicks.length || 0}건 — 홈 &amp; /raw 최상단 노출)</span>
              </h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (manualPickId.trim()) void addOrUpdatePick(manualPickId.trim());
                }}
                className="flex flex-wrap items-center gap-1.5"
              >
                <input
                  type="text"
                  value={manualPickId}
                  onChange={(e) => setManualPickId(e.target.value)}
                  placeholder="레코드 ID 또는 /admissions/... URL"
                  className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-bold w-60"
                />
                <input
                  type="text"
                  value={pickBadgeDraft}
                  onChange={(e) => setPickBadgeDraft(e.target.value)}
                  placeholder="배지 문구"
                  className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-bold w-28"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[#18181B] text-[#FDE047] px-3 py-1.5 text-xs font-black inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>바로 추가</span>
                </button>
              </form>
            </div>

            {!data?.popularPicks.length ? (
              <p className="text-xs text-stone-500 py-4 text-center bg-[#FAFAF9] rounded-xl border border-stone-200">
                아직 수동 픽한 인기 DB가 없습니다. 아래에서 검색해 원클릭으로 추가하거나 `/raw`에서 ⭐ 픽 버튼을 눌러보세요!
              </p>
            ) : (
              <div className="divide-y divide-stone-200">
                {data.popularPicks.map((p) => (
                  <div key={p.recordId} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-[#18181B] text-[#FDE047] px-1.5 py-0.5 text-[10px] font-black">
                          #{p.rank}
                        </span>
                        <span className="rounded bg-[#FDE047] border border-[#18181B] px-1.5 py-0.5 text-[10px] font-black text-[#111111]">
                          ⭐ {p.badge || "인기 추천"}
                        </span>
                        <Link
                          href={`/admissions/${encodeURIComponent(p.recordId)}`}
                          className="font-black text-[#111111] hover:underline"
                        >
                          {p.university} {p.major ? `· ${p.major}` : ""} ({p.year || "-"})
                        </Link>
                        <span className="text-stone-400 font-mono text-[10px]">{p.recordId}</span>
                      </div>
                      {p.reviewSnippet && (
                        <p className="text-stone-600 line-clamp-1">{p.reviewSnippet}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-stone-500 font-bold">👍 {p.likes} · 💬 {p.comments}</span>
                      <button
                        type="button"
                        onClick={() => void removePick(p.recordId)}
                        className="rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 px-2.5 py-1 font-black cursor-pointer"
                      >
                        해제
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Search 105K DB to Pick */}
          <div className="nb-box bg-white p-5 space-y-3">
            <h3 className="text-sm font-black text-[#111111] flex items-center gap-1.5">
              <Database className="w-4 h-4" />
              <span>105,700+ 전체 DB 검색해서 원클릭 인기 픽</span>
            </h3>
            <form onSubmit={searchRawDb} className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  value={dbSearch}
                  onChange={(e) => setDbSearch(e.target.value)}
                  placeholder="학교명·학과·키워드 검색 (예: 서울대 의예, 장학금, Harvard, 반전)"
                  className="w-full rounded-xl border border-stone-300 pl-8 pr-3 py-2 text-xs font-bold"
                />
              </div>
              <button
                type="submit"
                disabled={dbSearching}
                className="nb-btn bg-[#18181B] text-[#FDE047] px-4 py-2 text-xs font-black cursor-pointer"
              >
                {dbSearching ? "검색 중..." : "DB 검색"}
              </button>
            </form>

            {dbResults.length > 0 && (
              <div className="divide-y divide-stone-200 border-t border-stone-200 pt-2">
                {dbResults.map((r) => {
                  const picked = pickedIdSet.has(r.id);
                  return (
                    <div key={r.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="font-black text-[#111111]">
                          {r.registeredUniversity} · {r.major} ({r.year}) · {r.offerCount}관왕
                        </div>
                        <p className="text-stone-600 line-clamp-1">
                          {[r.gpa, r.testScore, r.scholarship, r.review].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => (picked ? void removePick(r.id) : void addOrUpdatePick(r.id))}
                          className={`rounded-lg border px-3 py-1 font-black cursor-pointer ${
                            picked
                              ? "bg-[#FDE047] text-[#111111] border-[#18181B]"
                              : "bg-white text-stone-700 border-stone-300 hover:border-[#18181B]"
                          }`}
                        >
                          {picked ? "⭐ 픽됨 (해제)" : "⭐ 인기 DB로 픽"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleHideRecord(r.id, "hide")}
                          className="rounded-lg border border-rose-300 bg-rose-50 text-rose-700 px-2 py-1 font-bold cursor-pointer"
                        >
                          숨김
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 3: CONNECT REQUESTS & LIVE MENTORS */}
      {tab === "connect" && (
        <section className="space-y-5">
          <div className="nb-box bg-white p-5 space-y-3">
            <h2 className="text-base font-black text-[#111111] flex items-center gap-1.5">
              <Coffee className="w-4 h-4 text-amber-600" />
              <span>커넥팅 1:1 질문 요청 ({data?.connectRequests.length || 0}건)</span>
            </h2>
            {!data?.connectRequests.length ? (
              <p className="text-xs text-stone-500 py-5 text-center">아직 접수된 1:1 연결 요청이 없습니다.</p>
            ) : (
              <div className="space-y-3">
                {data.connectRequests.map((req) => (
                  <div key={req.id} className="rounded-xl border border-stone-200 bg-[#FAFAF9] p-4 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {req.isPassHolder && (
                          <span className="rounded bg-[#FDE047] border border-[#18181B] px-1.5 py-0.5 text-[10px] font-black text-[#111111] inline-flex items-center gap-0.5">
                            <Zap className="w-2.5 h-2.5" />
                            PASS 우선
                          </span>
                        )}
                        <span className="font-black text-[#111111]">
                          → {req.mentorSchool} {req.mentorMajor} ({req.mentorNickname})
                        </span>
                        <span className="text-stone-500">· {req.topic} ({req.preferredFormat})</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {(["pending", "notified", "matched"] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() =>
                              void moderate(
                                { action: "updateConnectRequest", id: req.id, status: st },
                                `상태 변경: ${st}`
                              )
                            }
                            className={`rounded-md border px-2 py-0.5 text-[10px] font-black cursor-pointer ${
                              req.status === st
                                ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                                : "bg-white text-stone-600 border-stone-300"
                            }`}
                          >
                            {st === "pending" ? "대기" : st === "notified" ? "전달완료" : "매칭성사"}
                          </button>
                        ))}
                      </div>
                    </div>

                    <p className="bg-white rounded-lg border border-stone-200 p-3 text-stone-800 whitespace-pre-line">
                      {req.message}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
                      <span>
                        질문자({req.requesterNick}/{req.requesterRole}) 연락처:{" "}
                        <code className="bg-sky-50 text-sky-900 px-1.5 py-0.5 rounded">{req.replyContact}</code>
                      </span>
                      <span>
                        멘토 비공개 연락처:{" "}
                        <code className="bg-emerald-50 text-emerald-900 px-1.5 py-0.5 rounded">
                          {req.mentorPrivateContact}
                        </code>
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="nb-box bg-white p-5 space-y-3">
            <h3 className="text-sm font-black text-[#111111]">
              신규 셀프 등록 멘토 (2026–2027 · {data?.liveMentors.length || 0}명)
            </h3>
            {!data?.liveMentors.length ? (
              <p className="text-xs text-stone-500 py-4 text-center">아직 신규 셀프 등록 멘토가 없습니다.</p>
            ) : (
              <div className="divide-y divide-stone-200">
                {data.liveMentors.map((m) => (
                  <div key={m.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <Link href={`/connect/${encodeURIComponent(m.id)}`} className="font-black text-[#111111] hover:underline">
                        {m.school} · {m.major} ({m.nickname})
                      </Link>
                      <div className="text-[11px] text-stone-500">
                        연락처: <code>{m.privateContact}</code> · {m.greeting}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void moderate({ action: "deleteConnectMentor", id: m.id }, "멘토 프로필을 삭제했습니다.")
                      }
                      className="rounded-lg border border-rose-300 bg-rose-50 text-rose-700 px-2.5 py-1 font-black inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>삭제</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 4: REAL USER SUBMISSIONS */}
      {tab === "submissions" && (
        <section className="nb-box bg-white p-5 space-y-3">
          <h2 className="text-base font-black text-[#111111] flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>실유저 직접 합격 제보 ({data?.userSubmissions.length || 0}건)</span>
          </h2>
          <div className="divide-y divide-stone-200">
            {(data?.userSubmissions || []).map((u) => {
              const picked = pickedIdSet.has(u.id);
              return (
                <div key={u.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link href={`/admissions/${encodeURIComponent(u.id)}`} className="font-black text-[#111111] hover:underline">
                        {u.university} · {u.major} ({u.year})
                      </Link>
                      <span className="text-stone-400">{u.createdAt?.slice(0, 10)}</span>
                    </div>
                    {u.admitted.length > 0 && (
                      <div className="text-[11px] text-stone-600">합격: {u.admitted.join(", ")}</div>
                    )}
                    {u.review && <p className="text-stone-600 line-clamp-1">“{u.review}”</p>}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => (picked ? void removePick(u.id) : void addOrUpdatePick(u.id, "실제 제보"))}
                      className={`rounded-lg border px-2.5 py-1 font-black cursor-pointer ${
                        picked
                          ? "bg-[#FDE047] text-[#111111] border-[#18181B]"
                          : "bg-white text-stone-700 border-stone-300"
                      }`}
                    >
                      {picked ? "⭐ 픽됨" : "⭐ 인기 승격"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void moderate(
                          { action: "deleteUserSubmission", id: u.id },
                          `제보 삭제 완료 (${u.id})`
                        )
                      }
                      className="rounded-lg border border-rose-300 bg-rose-50 text-rose-700 px-2.5 py-1 font-black cursor-pointer"
                    >
                      삭제
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 5: DB COMMENTS & USER COMMUNITY */}
      {tab === "comments" && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="nb-box bg-white p-5 space-y-3">
            <h2 className="text-sm font-black text-[#111111] flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4 text-amber-600" />
              <span>최근 합격 DB 댓글 ({data?.recentDbComments.length || 0})</span>
            </h2>
            {!data?.recentDbComments.length ? (
              <p className="text-xs text-stone-500 py-4 text-center">아직 등록된 DB 댓글이 없습니다.</p>
            ) : (
              <div className="divide-y divide-stone-200">
                {data.recentDbComments.map((c) => (
                  <div key={c.commentId} className="py-2.5 flex items-start justify-between gap-2 text-xs">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-black text-[#111111]">{c.author}</span>
                        {c.flair && <span className="rounded bg-[#FEF9C3] px-1 text-[10px] font-bold">🎓 {c.flair}</span>}
                        <Link href={`/admissions/${encodeURIComponent(c.recordId)}#comments`} className="text-sky-700 underline text-[10px]">
                          {c.recordId}
                        </Link>
                      </div>
                      <p className="text-stone-700">{c.content}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void moderate(
                          { action: "deleteDbComment", recordId: c.recordId, commentId: c.commentId },
                          "댓글을 삭제했습니다."
                        )
                      }
                      className="text-rose-600 hover:text-rose-800 p-1 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="nb-box bg-white p-5 space-y-3">
            <h2 className="text-sm font-black text-[#111111]">
              실유저 커뮤니티 글 ({data?.userCommunityPosts.length || 0})
            </h2>
            {!data?.userCommunityPosts.length ? (
              <p className="text-xs text-stone-500 py-4 text-center">아직 작성된 실유저 커뮤니티 글이 없습니다.</p>
            ) : (
              <div className="divide-y divide-stone-200">
                {data.userCommunityPosts.map((p) => (
                  <div key={p.id} className="py-2.5 flex items-start justify-between gap-2 text-xs">
                    <div className="min-w-0 flex-1">
                      <Link href={`/lounge/${encodeURIComponent(p.id)}`} className="font-black text-[#111111] hover:underline">
                        [{p.board}] {p.title}
                      </Link>
                      <div className="text-[11px] text-stone-500">
                        {p.author} · 👍 {p.likes} · 💬 {p.commentCount} · {p.createdAt.slice(0, 10)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void moderate({ action: "deleteCommunityPost", id: p.id }, "커뮤니티 글을 삭제했습니다.")
                      }
                      className="text-rose-600 hover:text-rose-800 p-1 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 6: HIDDEN / BLOCKLISTED RECORDS */}
      {tab === "hidden" && (
        <section className="nb-box bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-black text-[#111111] flex items-center gap-1.5">
                <EyeOff className="w-4 h-4 text-rose-600" />
                <span>오염 DB 즉시 숨김 목록 (코드 재배포 없이 30초 내 라이브 차단)</span>
              </h2>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (manualHideId.trim()) void toggleHideRecord(manualHideId.trim(), "hide");
              }}
              className="flex items-center gap-1.5"
            >
              <input
                type="text"
                value={manualHideId}
                onChange={(e) => setManualHideId(e.target.value)}
                placeholder="숨길 레코드 ID 또는 URL 붙여넣기"
                className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-bold w-64"
              />
              <button
                type="submit"
                className="rounded-lg bg-rose-600 text-white px-3 py-1.5 text-xs font-black cursor-pointer"
              >
                즉시 숨김
              </button>
            </form>
          </div>

          {!data?.hiddenIds.length ? (
            <p className="text-xs text-stone-500 py-4 text-center">현재 숨김 처리된 레코드가 없습니다.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {data.hiddenIds.map((hid) => (
                <div
                  key={hid}
                  className="inline-flex items-center gap-2 rounded-lg border border-stone-300 bg-[#FAFAF9] px-3 py-1.5 text-xs font-mono"
                >
                  <span>{hid}</span>
                  <button
                    type="button"
                    onClick={() => void toggleHideRecord(hid, "unhide")}
                    className="text-sky-700 hover:underline font-sans font-black cursor-pointer"
                  >
                    복구
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </main>
  );
}
