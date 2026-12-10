"use client";

import { useState } from "react";
import { CheckCircle2, FileDown, Send, Sparkles } from "lucide-react";
import { useApp } from "./AppContext";

type LeadLang = "ko" | "en" | "zh" | "ja" | "vi";

const FORM_COPY: Record<
  LeadLang,
  {
    badge: string;
    heading: string;
    sub: string;
    step1: string;
    needs: Array<{ id: string; emoji: string; title: string; desc: string }>;
    step2: string;
    intakes: string[];
    step3: string;
    contactLabel: string;
    contactPlaceholder: string;
    targetLabel: string;
    targetPlaceholder: string;
    submitBtn: string;
    submittingBtn: string;
    privacyNote: string;
    errorEmpty: string;
    successTitle: string;
    successSub: string;
    refLabel: string;
    pdfBtn: string;
    againBtn: string;
  }
> = {
  ko: {
    badge: "30초 무료 신청 · 100% 비공개",
    heading: "나에게 딱 맞는 한국 유학 · 입시 파트너 추천 받기",
    sub: "복잡한 입력 없이 3가지만 선택하세요. 검증된 입시·주거·비자·통신 파트너와 무료 유학 자료를 바로 안내해 드립니다.",
    step1: "1. 어떤 도움이 필요하신가요?",
    needs: [
      { id: "admissions", emoji: "🎓", title: "입학 · 장학금 상담", desc: "SKY·영어트랙·GKS·TOPIK" },
      { id: "housing", emoji: "🏠", title: "기숙사 · 무보증 원룸", desc: "신촌·안암·혜화 외국인 숙소" },
      { id: "settlement", emoji: "📱", title: "유심 · 비자 · 공항픽업", desc: "010 번호·ARC·계좌·이사" },
      { id: "academy", emoji: "📚", title: "어학원 · 입시 컨설팅", desc: "한국어 어학당·자소서 첨삭" },
    ],
    step2: "2. 언제 한국 입학 / 출국 예정인가요?",
    intakes: ["2026 가을학기", "2027 봄학기", "2027 가을학기", "아직 고민 중"],
    step3: "3. 연락받으실 곳만 적어주세요 (끝!)",
    contactLabel: "이메일 또는 메신저 ID (카카오톡 · WhatsApp · WeChat · Zalo) *",
    contactPlaceholder: "예: student@email.com 또는 카톡 ID",
    targetLabel: "희망 대학 / 전공 (선택)",
    targetPlaceholder: "예: 연세대 경영, 서울대, 성균관대 CS (비워두셔도 됩니다)",
    submitBtn: "무료 맞춤 추천 신청하기 →",
    submittingBtn: "안전하게 접수 중...",
    privacyNote: "연락처는 맞춤 안내 외 절대 외부에 공개되지 않습니다.",
    errorEmpty: "연락받으실 이메일 또는 메신저 ID를 입력해 주세요.",
    successTitle: "무료 맞춤 추천 신청이 완료되었습니다!",
    successSub: "영업일 24시간 이내에 입력해 주신 연락처로 검증된 파트너 및 맞춤 가이드를 보내드리겠습니다.",
    refLabel: "접수 번호",
    pdfBtn: "2026 유학 스타터킷 PDF 바로 받기",
    againBtn: "다른 항목 추가 신청하기",
  },
  en: {
    badge: "30-SEC FREE REQUEST · 100% PRIVATE",
    heading: "Get Free Matched Recommendations for Korea",
    sub: "No long forms. Just pick 2 taps and drop 1 contact — we connect you with verified admissions, housing, visa & SIM partners.",
    step1: "1. What do you need help with?",
    needs: [
      { id: "admissions", emoji: "🎓", title: "Admissions & GKS", desc: "English tracks · TOPIK · SKY" },
      { id: "housing", emoji: "🏠", title: "Low-Deposit Housing", desc: "Sinchon · Anam · Co-living" },
      { id: "settlement", emoji: "📱", title: "010 SIM · Visa · Pickup", desc: "ARC · Bank · Airport transfer" },
      { id: "academy", emoji: "📚", title: "Language & Prep", desc: "Korean academy · SOP review" },
    ],
    step2: "2. Target intake?",
    intakes: ["Fall 2026", "Spring 2027", "Fall 2027", "Just Exploring"],
    step3: "3. Where should we reply? (Done!)",
    contactLabel: "Email or Messenger ID (WhatsApp / KakaoTalk / WeChat / Zalo) *",
    contactPlaceholder: "e.g. you@email.com or WhatsApp +1...",
    targetLabel: "Target University / Major (Optional)",
    targetPlaceholder: "e.g. Yonsei, SNU, SKKU CS (optional)",
    submitBtn: "Get My Free Recommendations →",
    submittingBtn: "Submitting...",
    privacyNote: "Your contact is strictly private and never sold or published.",
    errorEmpty: "Please enter your email or messenger ID.",
    successTitle: "Request Received!",
    successSub: "We will reply within 24 business hours with verified options tailored to your intake.",
    refLabel: "Reference ID",
    pdfBtn: "Download Free 2026 Starter Kit PDF",
    againBtn: "Submit Another Request",
  },
  zh: {
    badge: "30秒免费申请 · 严格保密",
    heading: "免费获取韩国留学 · 租房 · 奖学金定制推荐",
    sub: "无需复杂填写，点选 2 步再留 1 个联系方式即可！快速对接延世/高丽/首尔大申请、无押金租房、签证与手机卡服务。",
    step1: "1. 您最需要哪方面帮助？",
    needs: [
      { id: "admissions", emoji: "🎓", title: "名校申请 · 奖学金", desc: "SKY·英文授课·GKS·TOPIK" },
      { id: "housing", emoji: "🏠", title: "宿舍 · 低押金租房", desc: "新村·安岩·惠化留学生公寓" },
      { id: "settlement", emoji: "📱", title: "手机卡 · 签证 · 接机", desc: "010号·登录证ARC·银行卡" },
      { id: "academy", emoji: "📚", title: "语学院 · 文书辅导", desc: "韩国语学堂·留学申请规划" },
    ],
    step2: "2. 计划什么时候入学 / 赴韩？",
    intakes: ["2026年秋季", "2027年春季", "2027年秋季", "还在了解中"],
    step3: "3. 留下您的联系方式即可（完成！）",
    contactLabel: "微信号 (WeChat) 或 电子邮箱 *",
    contactPlaceholder: "例：WeChat ID 或 your@email.com",
    targetLabel: "目标大学 / 专业（选填）",
    targetPlaceholder: "例：延世大学、首尔大学、成均馆大学（可留空）",
    submitBtn: "免费获取定制推荐 →",
    submittingBtn: "正在提交...",
    privacyNote: "您的联系方式严格保密，绝不对外公开。",
    errorEmpty: "请输入您的微信号或电子邮箱。",
    successTitle: "免费定制申请已收到！",
    successSub: "我们将在 24 小时内通过您预留的联系方式发送定制方案与精选服务。",
    refLabel: "申请编号",
    pdfBtn: "立即下载《2026韩国留学免费PDF手册》",
    againBtn: "提交其他需求",
  },
  ja: {
    badge: "30秒無料リクエスト · 完全非公開",
    heading: "韓国留学・住まい・奨学金の無料おすすめ診断",
    sub: "面倒な入力は不要！2つ選んで連絡先を1行入れるだけで、信頼できる語学堂・住居・ビザ・SIMパートナーをご案内します。",
    step1: "1. どのサポートが必要ですか？",
    needs: [
      { id: "admissions", emoji: "🎓", title: "大学入試・奨学金", desc: "SKY・英語トラック・GKS" },
      { id: "housing", emoji: "🏠", title: "寮・保証金なし住まい", desc: "新村・安岩・コシウォン/ワンルーム" },
      { id: "settlement", emoji: "📱", title: "010 SIM・ビザ・送迎", desc: "外国人登録証ARC・口座開設" },
      { id: "academy", emoji: "📚", title: "語学堂・願書サポート", desc: "延世/高麗語学堂・TOPIK対策" },
    ],
    step2: "2. 留学予定の時期は？",
    intakes: ["2026年 秋学期", "2027年 春学期", "2027年 秋学期", "まだ検討中"],
    step3: "3. 返信先の連絡先だけ入力してください（完了！）",
    contactLabel: "メールアドレス または LINE / Kakao ID *",
    contactPlaceholder: "例：name@email.com または LINE ID",
    targetLabel: "希望の大学・専攻（任意）",
    targetPlaceholder: "例：延世大学、高麗大学、ソウル大学（空欄OK）",
    submitBtn: "無料おすすめを受け取る →",
    submittingBtn: "送信中...",
    privacyNote: "連絡先は外部に一切公開されません。",
    errorEmpty: "メールアドレスまたはLINE/Kakao IDを入力してください。",
    successTitle: "無料リクエストを受け付けました！",
    successSub: "24時間以内にご入力いただいた連絡先へおすすめ情報をお送りします。",
    refLabel: "受付番号",
    pdfBtn: "2026韓国留学スターターPDFを無料保存",
    againBtn: "別の相談を追加する",
  },
  vi: {
    badge: "ĐĂNG KÝ MIỄN PHÍ 30 GIÂY · BẢO MẬT 100%",
    heading: "Nhận Tư Vấn & Gợi Ý Du Học Hàn Quốc Miễn Phí",
    sub: "Không cần điền dài dòng! Chỉ cần chọn 2 bước và để lại 1 liên hệ — nhận ngay gợi ý trường, học bổng GKS/TOPIK, nhà ở & SIM 010 uy tín.",
    step1: "1. Bạn đang cần hỗ trợ mục nào?",
    needs: [
      { id: "admissions", emoji: "🎓", title: "Tuyển sinh & Học bổng", desc: "SKY · Hệ tiếng Anh · GKS · TOPIK" },
      { id: "housing", emoji: "🏠", title: "KTX & Nhà thuê cọc thấp", desc: "Sinchon · Anam · Goshiwon/Studio" },
      { id: "settlement", emoji: "📱", title: "SIM 010 · Visa · Đón sân bay", desc: "Thẻ ARC · Ngân hàng · Chuyển đồ" },
      { id: "academy", emoji: "📚", title: "Trường tiếng & Hồ sơ", desc: "Học tiếng Hàn D-4 · Sửa bài luận" },
    ],
    step2: "2. Bạn dự định nhập học kỳ nào?",
    intakes: ["Kỳ Thu 2026", "Kỳ Xuân 2027", "Kỳ Thu 2027", "Đang tìm hiểu"],
    step3: "3. Để lại liên hệ của bạn (Xong!)",
    contactLabel: "Zalo / Email / KakaoTalk / WhatsApp *",
    contactPlaceholder: "VD: Zalo 09xx... hoặc your@email.com",
    targetLabel: "Trường / Ngành mong muốn (Không bắt buộc)",
    targetPlaceholder: "VD: Yonsei, SNU, SKKU, Đại học Korea...",
    submitBtn: "Nhận Gợi Ý Miễn Phí Ngay →",
    submittingBtn: "Đang gửi...",
    privacyNote: "Thông tin của bạn được bảo mật tuyệt đối, không chia sẻ công khai.",
    errorEmpty: "Vui lòng nhập Zalo, Email hoặc ID liên hệ của bạn.",
    successTitle: "Đã tiếp nhận yêu cầu thành công!",
    successSub: "Chúng tôi sẽ phản hồi trong vòng 24 giờ làm việc kèm gợi ý phù hợp nhất cho bạn.",
    refLabel: "Mã hồ sơ",
    pdfBtn: "Tải miễn phí PDF Cẩm nang Du học Hàn 2026",
    againBtn: "Gửi thêm yêu cầu khác",
  },
};

export default function SimpleConciergeForm({
  sourcePath = "/guides",
  defaultNeed = "admissions",
}: {
  sourcePath?: string;
  defaultNeed?: string;
}) {
  const { lang } = useApp();
  const safeLang: LeadLang =
    lang === "ko" || lang === "zh" || lang === "ja" || lang === "vi" ? lang : "en";
  const c = FORM_COPY[safeLang];

  const [need, setNeed] = useState(defaultNeed);
  const [intakeIdx, setIntakeIdx] = useState(1);
  const [contact, setContact] = useState("");
  const [targetUni, setTargetUni] = useState("");
  const [hp, setHp] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (!contact.trim() || contact.trim().length < 3) {
      setErrorMsg(c.errorEmpty);
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/guides/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          need,
          intake: c.intakes[intakeIdx] || c.intakes[0],
          contact: contact.trim(),
          targetUni: targetUni.trim(),
          lang: safeLang,
          sourcePath,
          websiteHp: hp,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMsg(json.error || c.errorEmpty);
      } else {
        setSubmittedRef(json.referenceId || "LEAD-OK");
        setContact("");
        setTargetUni("");
      }
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      id="free-match-form"
      className="nb-box bg-[#FFFBEB] border-[3px] border-[#18181B] p-6 sm:p-9 space-y-6 scroll-mt-24"
    >
      <div className="space-y-2">
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#18181B] text-[#A3E635] px-3 py-1 text-xs sm:text-sm font-black">
          <Sparkles className="w-4 h-4" />
          <span>{c.badge}</span>
        </span>
        <h2 className="text-2xl sm:text-3xl font-black text-[#111111] leading-tight">
          {c.heading}
        </h2>
        <p className="text-sm sm:text-base font-semibold text-stone-700 leading-relaxed max-w-3xl">
          {c.sub}
        </p>
      </div>

      {submittedRef ? (
        <div className="rounded-2xl border-[3px] border-emerald-600 bg-white p-7 sm:p-9 text-center space-y-4">
          <CheckCircle2 className="w-14 h-14 text-emerald-600 mx-auto" />
          <h3 className="text-xl sm:text-2xl font-black text-emerald-950">{c.successTitle}</h3>
          <p className="text-sm sm:text-base font-semibold text-stone-700 max-w-xl mx-auto leading-relaxed">
            {c.successSub}
          </p>
          <div className="inline-block rounded-xl bg-emerald-50 border-2 border-emerald-300 px-4 py-2 text-sm font-black text-emerald-900">
            {c.refLabel}: <span className="font-mono">{submittedRef}</span>
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <a
              href="/resources/Study-in-Korea-2026-Starter-Kit.pdf"
              download="Study-in-Korea-2026-Starter-Kit.pdf"
              className="nb-btn bg-[#FDE047] text-[#111111] px-6 py-3.5 text-sm sm:text-base font-black inline-flex items-center gap-2"
            >
              <FileDown className="w-5 h-5" />
              <span>{c.pdfBtn}</span>
            </a>
            <button
              type="button"
              onClick={() => setSubmittedRef(null)}
              className="rounded-xl border-2 border-[#18181B] bg-white hover:bg-stone-100 px-5 py-3.5 text-sm sm:text-base font-black text-[#111111] cursor-pointer"
            >
              {c.againBtn}
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          <input
            type="text"
            value={hp}
            onChange={(e) => setHp(e.target.value)}
            tabIndex={-1}
            autoComplete="off"
            className="hidden"
            aria-hidden="true"
          />

          {/* STEP 1: GIANT 4-CARD TAP SELECTOR */}
          <div className="space-y-2.5">
            <div className="text-base sm:text-lg font-black text-[#111111]">{c.step1}</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {c.needs.map((item) => {
                const active = need === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setNeed(item.id)}
                    className={`rounded-2xl border-2 p-4 sm:p-5 text-left transition cursor-pointer flex items-center gap-4 ${
                      active
                        ? "bg-[#18181B] text-white border-[#18181B] shadow-[4px_4px_0_#A3E635]"
                        : "bg-white text-[#111111] border-stone-300 hover:border-[#18181B]"
                    }`}
                  >
                    <span className="text-3xl sm:text-4xl shrink-0">{item.emoji}</span>
                    <div className="min-w-0">
                      <div className={`text-base sm:text-lg font-black ${active ? "text-[#FDE047]" : "text-[#111111]"}`}>
                        {item.title}
                      </div>
                      <div className={`text-xs sm:text-sm font-semibold mt-0.5 ${active ? "text-stone-300" : "text-stone-600"}`}>
                        {item.desc}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* STEP 2: BIG 4-CHIP INTAKE SELECTOR */}
          <div className="space-y-2.5">
            <div className="text-base sm:text-lg font-black text-[#111111]">{c.step2}</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {c.intakes.map((label, idx) => {
                const active = intakeIdx === idx;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setIntakeIdx(idx)}
                    className={`rounded-xl border-2 px-4 py-3.5 text-sm sm:text-base font-black transition cursor-pointer ${
                      active
                        ? "bg-[#A3E635] text-[#111111] border-[#18181B]"
                        : "bg-white text-stone-700 border-stone-300 hover:border-[#18181B]"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* STEP 3: ONE BIG CONTACT BOX + OPTIONAL UNI BOX */}
          <div className="space-y-3 bg-white rounded-2xl border-2 border-[#18181B] p-5 sm:p-6">
            <div className="text-base sm:text-lg font-black text-[#111111]">{c.step3}</div>

            {errorMsg && (
              <div className="rounded-xl border-2 border-rose-400 bg-rose-50 px-4 py-3 text-sm font-black text-rose-800">
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="space-y-1.5 block">
                <span className="text-sm font-black text-[#111111] block">{c.contactLabel}</span>
                <input
                  type="text"
                  required
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder={c.contactPlaceholder}
                  className="w-full rounded-xl border-2 border-[#18181B] bg-[#FAFAF9] focus:bg-white px-4 py-4 text-base sm:text-lg font-bold text-[#111111] outline-none"
                />
              </label>

              <label className="space-y-1.5 block">
                <span className="text-sm font-black text-stone-600 block">{c.targetLabel}</span>
                <input
                  type="text"
                  value={targetUni}
                  onChange={(e) => setTargetUni(e.target.value)}
                  placeholder={c.targetPlaceholder}
                  className="w-full rounded-xl border-2 border-stone-300 focus:border-[#18181B] bg-[#FAFAF9] focus:bg-white px-4 py-4 text-base sm:text-lg font-semibold text-[#111111] outline-none"
                />
              </label>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
              <span className="text-xs sm:text-sm font-semibold text-stone-500">
                🔒 {c.privacyNote}
              </span>
              <button
                type="submit"
                disabled={submitting}
                className="nb-btn bg-[#18181B] text-[#FDE047] hover:bg-black disabled:opacity-50 px-8 py-4 text-base sm:text-lg font-black inline-flex items-center justify-center gap-2 cursor-pointer shrink-0"
              >
                <Send className="w-5 h-5" />
                <span>{submitting ? c.submittingBtn : c.submitBtn}</span>
              </button>
            </div>
          </div>
        </form>
      )}
    </section>
  );
}
