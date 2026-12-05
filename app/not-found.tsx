import Link from "next/link";

export default function NotFound() {
  return (
    <main className="max-w-3xl mx-auto px-4 py-16 text-center space-y-6">
      <div className="nb-box bg-white p-8 sm:p-10 space-y-5">
        <div className="inline-flex items-center gap-2 rounded-md bg-[#FDE047] border-2 border-[#111111] px-3 py-1 text-xs font-black text-[#111111]">
          CROSSADMIT GLOBAL DB · 120 COUNTRIES · 806 UNIVERSITIES
        </div>
        <h1 className="text-3xl sm:text-4xl font-black text-[#111111]">
          페이지 주소가 새롭게 개편되었습니다
        </h1>
        <p className="text-sm sm:text-base text-stone-600 font-medium leading-relaxed">
          요청하신 구버전 페이지는 CrossAdmit v2 개편으로 이동되었거나 삭제되었습니다.
          아래 주요 메뉴에서 전 세계 806개 대학 동시합격 데이터와 랭킹을 바로 확인하실 수 있습니다.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/"
            className="nb-btn bg-[#111111] text-[#FDE047] px-5 py-2.5 text-sm font-black"
          >
            🏠 CrossAdmit 홈 (VS 비교)
          </Link>
          <Link
            href="/rankings"
            className="nb-btn bg-[#FDE047] text-[#111111] px-5 py-2.5 text-sm font-black"
          >
            🏆 글로벌 806개 대학 랭킹
          </Link>
          <Link
            href="/raw"
            className="nb-btn bg-white text-[#111111] px-5 py-2.5 text-sm font-black"
          >
            📊 실제 합격 DB (11,473건)
          </Link>
          <Link
            href="/lounge"
            className="nb-btn bg-white text-[#111111] px-5 py-2.5 text-sm font-black"
          >
            🏛️ 대학별 라운지
          </Link>
        </div>
      </div>
    </main>
  );
}
