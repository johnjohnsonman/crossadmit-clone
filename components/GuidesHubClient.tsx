"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Calculator,
  CheckSquare,
  FileDown,
  Clock,
  ArrowRight,
  Sparkles,
  Check,
  Square,
  Building2,
  Globe2,
  MessageSquareHeart,
} from "lucide-react";
import { useApp } from "./AppContext";
import SimpleConciergeForm from "./SimpleConciergeForm";
import {
  GUIDE_ARTICLES,
  DOWNLOADABLE_RESOURCES,
  type GuideCategory,
  type GuideArticle,
} from "@/lib/guidesData";

type HubSection = "blog" | "calculator" | "checklist" | "resources";
type CurrencyCode = "KRW" | "USD" | "CNY" | "VND" | "JPY";
type UiLang = "ko" | "en" | "zh" | "ja" | "vi";

const FX_RATES: Record<CurrencyCode, { symbol: string; perKrw: number; label: string }> = {
  KRW: { symbol: "₩", perKrw: 1, label: "🇰🇷 KRW (원)" },
  USD: { symbol: "$", perKrw: 1 / 1380, label: "🇺🇸 USD ($)" },
  CNY: { symbol: "¥", perKrw: 1 / 192, label: "🇨🇳 CNY (人民币)" },
  VND: { symbol: "₫", perKrw: 18.4, label: "🇻🇳 VND (Đồng)" },
  JPY: { symbol: "¥", perKrw: 1 / 9.2, label: "🇯🇵 JPY (円)" },
};

const UI_COPY: Record<
  UiLang,
  {
    heroTitle: string;
    heroSub: string;
    pdfCta: string;
    consultCta: string;
    tabs: {
      blog: [string, string];
      calculator: [string, string];
      checklist: [string, string];
      resources: [string, string];
    };
    cats: Record<"all" | GuideCategory, string>;
    readMin: string;
    readMore: string;
    calcHeading: string;
    calcSub: string;
    calcCurrency: string;
    calcTuition: string;
    calcSch: string;
    calcHousing: string;
    calcLiving: string;
    calcNetLabel: string;
    calcSaveBadge: string;
    calcRows: [string, string, string, string, string];
    calcPdfBtn: string;
    calcConsultBtn: string;
    checkHeading: string;
    checkSub: string;
    checkDone: string;
    resDownload: string;
    resPreview: string;
    partnerBannerTitle: string;
    partnerBannerSub: string;
    partnerBannerBtn: string;
  }
> = {
  ko: {
    heroTitle: "한국 유학 · 입시 가이드 & 무료 자료실",
    heroSub: "실제 31,200+건 합격 데이터와 2026 한국 유학 정책 기반 — 심층 가이드 10편, 1년 비용 계산기, D-Day 체크리스트, 무료 PDF, 30초 맞춤 추천까지 한눈에!",
    pdfCta: "2026 유학 PDF 무료 받기",
    consultCta: "30초 무료 맞춤 추천",
    tabs: {
      blog: ["심층 가이드", "유학·장학·비자 10편"],
      calculator: ["1년 비용 계산기", "5개 통화 자동 환산"],
      checklist: ["D-Day 체크리스트", "입국 D-180 → D+30"],
      resources: ["무료 PDF 자료실", "스타터킷·단가표 PDF"],
    },
    cats: {
      all: "전체 보기",
      "study-in-korea": "한국 유학",
      "cost-scholarship": "장학금·비용",
      "visa-settlement": "비자·주거·알바",
      "admissions-data": "합격 데이터 분석",
    },
    readMin: "분 읽기",
    readMore: "자세히 읽기 →",
    calcHeading: "2026 한국 유학 1년 비용 · 장학금 계산기",
    calcSub: "학교 유형, TOPIK/GKS 장학금, 숙소만 누르면 1년 실제 비용이 바로 계산됩니다.",
    calcCurrency: "표시 통화 선택",
    calcTuition: "1. 대학 유형 (연간 등록금)",
    calcSch: "2. 장학금 (TOPIK / GKS)",
    calcHousing: "3. 주거 형태 (월세)",
    calcLiving: "4. 월 식비 · 교통 · 통신비",
    calcNetLabel: "예상 1년 최종 부담액 (장학금 반영)",
    calcSaveBadge: "연간 절감액",
    calcRows: ["연간 등록금 (감면 후)", "연간 숙소 비용 (12개월)", "연간 식비·생활비", "외국인 건강보험 (NHIS)", "GKS 생활비 지원 차감"],
    calcPdfBtn: "예산표 + 체크리스트 PDF 무료 저장",
    calcConsultBtn: "🏠 이 예산으로 숙소·입학 무료 추천 받기 →",
    checkHeading: "한국 유학 D-2 / D-4 입국 준비 체크리스트",
    checkSub: "체크한 항목은 자동 저장됩니다. 입국 6개월 전부터 입국 30일 후까지 하나씩 완료해 보세요.",
    checkDone: "완료",
    resDownload: "PDF 무료 다운로드",
    resPreview: "미리보기",
    partnerBannerTitle: "유학 컨설팅 · 어학원 · 주거 · 이사 파트너 입점을 원하시나요?",
    partnerBannerSub: "공식 파트너스 페이지에서 단가표와 입점 혜택을 바로 확인하세요.",
    partnerBannerBtn: "파트너스 · 광고 문의 →",
  },
  en: {
    heroTitle: "Study in Korea & Admissions Guides + Free Kit",
    heroSub: "Built on 31,200+ real admissions records & 2026 Korea rules — 10 deep guides, 5-currency budget calculator, D-Day arrival checklist, free PDFs, and 30-second matching.",
    pdfCta: "Free 2026 Starter Kit PDF",
    consultCta: "Free 30-Sec Match",
    tabs: {
      blog: ["Deep Guides", "10 Korea & Data Guides"],
      calculator: ["Cost Calculator", "KRW·USD·CNY·VND·JPY"],
      checklist: ["D-Day Checklist", "D-180 to D+30 Steps"],
      resources: ["Free PDF Library", "Starter Kit & Media Kit"],
    },
    cats: {
      all: "All Guides",
      "study-in-korea": "Study in Korea",
      "cost-scholarship": "Scholarships & Cost",
      "visa-settlement": "Visa, Housing & Work",
      "admissions-data": "Admissions Data",
    },
    readMin: "min read",
    readMore: "Read Guide →",
    calcHeading: "2026 Study-in-Korea 1-Year Cost Calculator",
    calcSub: "Tap your university type, TOPIK/GKS scholarship, and housing to see your real annual budget.",
    calcCurrency: "Display Currency",
    calcTuition: "1. University Type (Annual Tuition)",
    calcSch: "2. Scholarship (TOPIK / GKS)",
    calcHousing: "3. Housing Type (Monthly)",
    calcLiving: "4. Monthly Food, Transit & Phone",
    calcNetLabel: "Estimated Net 1-Year Cost (After Scholarship)",
    calcSaveBadge: "Annual Savings",
    calcRows: ["Net Annual Tuition", "Annual Housing (12 mo)", "Annual Food & Living", "NHIS Health Insurance", "GKS Stipend Credit"],
    calcPdfBtn: "Download Free Budget & Checklist PDF",
    calcConsultBtn: "🏠 Get Free Housing & Admissions Match →",
    checkHeading: "D-2 / D-4 Korea Arrival Master Checklist",
    checkSub: "Progress saves automatically in your browser from D-180 before departure to D+30 in Korea.",
    checkDone: "Done",
    resDownload: "Download PDF Free",
    resPreview: "Preview",
    partnerBannerTitle: "Want to list your student service as an official CrossAdmit partner?",
    partnerBannerSub: "View transparent rates and apply in 30 seconds on our Partners hub.",
    partnerBannerBtn: "Partners & Ads →",
  },
  zh: {
    heroTitle: "韩国留学攻略 · 费用计算器 & 免费PDF资料库",
    heroSub: "基于 31,200+ 真实录取数据与 2026 韩国留学政策 — 10篇深度攻略、5币种1年费用计算器、D-2签证清单、免费PDF手册与30秒免费推荐一站搞定！",
    pdfCta: "免费下载 2026 留学PDF手册",
    consultCta: "30秒免费定制推荐",
    tabs: {
      blog: ["深度攻略博客", "学费·GKS·租房·签证"],
      calculator: ["1年费用计算器", "人民币·韩元一键换算"],
      checklist: ["签证入境清单", "出发前180天→入境后"],
      resources: ["免费PDF资料库", "留学手册·合作刊例"],
    },
    cats: {
      all: "全部攻略",
      "study-in-korea": "韩国留学",
      "cost-scholarship": "奖学金·费用",
      "visa-settlement": "签证·租房·打工",
      "admissions-data": "录取数据分析",
    },
    readMin: "分钟阅读",
    readMore: "查看全文 →",
    calcHeading: "2026 韩国留学 1年真实费用 · 奖学金计算器",
    calcSub: "点选大学类型、TOPIK/GKS奖学金与住宿方式，立即换算为人民币或韩元！",
    calcCurrency: "切换显示货币",
    calcTuition: "1. 韩国大学类型（年学费）",
    calcSch: "2. 奖学金减免（TOPIK / GKS）",
    calcHousing: "3. 住宿类型（月租）",
    calcLiving: "4. 每月伙食·交通·通讯费",
    calcNetLabel: "扣除奖学金后 · 预计1年总费用",
    calcSaveBadge: "每年节省",
    calcRows: ["折后年度学费", "年度房租/宿舍费（12个月）", "年度生活与餐饮费", "外国人国民健康保险 (NHIS)", "GKS政府每月生活费抵扣"],
    calcPdfBtn: "免费下载预算表 + 留学PDF手册",
    calcConsultBtn: "🏠 按此预算免费匹配宿舍·申请服务 →",
    checkHeading: "韩国留学 D-2 / D-4 签证与入境全流程清单",
    checkSub: "勾选进度自动保存在浏览器中，从出发前180天到落地韩国30天一步不漏。",
    checkDone: "已完成",
    resDownload: "免费下载 PDF",
    resPreview: "在线预览",
    partnerBannerTitle: "您是留学机构、语学院、租房或接机服务商吗？",
    partnerBannerSub: "立即查看 CrossAdmit 官方合作伙伴入驻与多语种推广方案。",
    partnerBannerBtn: "合作入驻 · 广告咨询 →",
  },
  ja: {
    heroTitle: "韓国留学ガイド · 費用計算機 & 無料PDF資料室",
    heroSub: "実測31,200+件の合格データと2026年最新制度に基づく詳細ガイド10選・1年費用計算機・渡韓チェックリスト・無料PDF・30秒無料相談をひとまとめに！",
    pdfCta: "2026留学PDFを無料保存",
    consultCta: "30秒無料おすすめ診断",
    tabs: {
      blog: ["詳細ガイド", "学費·GKS·ビザ10選"],
      calculator: ["1年費用計算機", "日本円·ウォン自動換算"],
      checklist: ["渡韓チェックリスト", "D-180 → 入国後D+30"],
      resources: ["無料PDF資料室", "スターターキットPDF"],
    },
    cats: {
      all: "すべて表示",
      "study-in-korea": "韓国留学",
      "cost-scholarship": "奨学金·費用",
      "visa-settlement": "ビザ·住まい·バイト",
      "admissions-data": "合格データ分析",
    },
    readMin: "分で読了",
    readMore: "詳しく読む →",
    calcHeading: "2026 韓国留学 1年間リアル費用・奨学金計算機",
    calcSub: "大学区分・TOPIK/GKS奨学金・住まいを選ぶだけで日本円・ウォン換算額がすぐわかります。",
    calcCurrency: "表示通貨を選択",
    calcTuition: "1. 大学タイプ（年間学費）",
    calcSch: "2. 奨学金（TOPIK / GKS）",
    calcHousing: "3. 住まいタイプ（月額）",
    calcLiving: "4. 月額 食費・交通・通信費",
    calcNetLabel: "奨学金適用後・1年間の実質負担額",
    calcSaveBadge: "年間節約額",
    calcRows: ["年間学費（減免後）", "年間家賃・寮費（12ヶ月）", "年間食費・生活費", "国民健康保険 (NHIS)", "GKS生活費支給控除"],
    calcPdfBtn: "予算表 + 渡韓チェックリストPDF保存",
    calcConsultBtn: "🏠 この予算で住まい・語学堂を無料相談 →",
    checkHeading: "韓国留学 D-2 / D-4 渡韓準備チェックリスト",
    checkSub: "チェック状況は自動保存されます。出発6ヶ月前から入国30日後まで漏れなく準備しましょう。",
    checkDone: "完了",
    resDownload: "PDF無料ダウンロード",
    resPreview: "プレビュー",
    partnerBannerTitle: "韓国留学エージェント・語学堂・住まいサービスのパートナー掲載をご希望ですか？",
    partnerBannerSub: "公式パートナーページで料金表と掲載メリットをご確認ください。",
    partnerBannerBtn: "パートナー・広告相談 →",
  },
  vi: {
    heroTitle: "Cẩm Nang Du Học Hàn Quốc · Tính Chi Phí & Kho PDF Miễn Phí",
    heroSub: "Dựa trên 31,200+ hồ sơ trúng tuyển thực tế & chính sách 2026 — 10 bài hướng dẫn chuyên sâu, công cụ tính chi phí 1 năm bằng VND, checklist nhập cảnh D-2 & kho PDF miễn phí!",
    pdfCta: "Tải miễn phí PDF Cẩm nang 2026",
    consultCta: "Nhận tư vấn miễn phí 30s",
    tabs: {
      blog: ["Cẩm nang chi tiết", "10 bài học bổng & visa"],
      calculator: ["Tính chi phí 1 năm", "Đổi sang VND·KRW·USD"],
      checklist: ["Checklist nhập cảnh", "Từ D-180 đến D+30"],
      resources: ["Kho PDF miễn phí", "Cẩm nang 2026 PDF"],
    },
    cats: {
      all: "Tất cả",
      "study-in-korea": "Du học Hàn Quốc",
      "cost-scholarship": "Học bổng & Chi phí",
      "visa-settlement": "Visa, Nhà ở & Làm thêm",
      "admissions-data": "Dữ liệu trúng tuyển",
    },
    readMin: "phút đọc",
    readMore: "Đọc chi tiết →",
    calcHeading: "Công Cụ Tính Chi Phí Du Học Hàn Quốc 1 Năm (2026)",
    calcSub: "Chỉ cần chọn loại trường, học bổng TOPIK/GKS và nhà ở — hệ thống tự đổi sang tiền Việt (VND) ngay lập tức!",
    calcCurrency: "Chọn đơn vị tiền tệ",
    calcTuition: "1. Loại trường đại học (Học phí/năm)",
    calcSch: "2. Học bổng (TOPIK / GKS)",
    calcHousing: "3. Loại nhà ở (Tiền thuê/tháng)",
    calcLiving: "4. Ăn uống, đi lại & điện thoại / tháng",
    calcNetLabel: "Tổng chi phí thực tế 1 năm (Sau học bổng)",
    calcSaveBadge: "Tiết kiệm/năm",
    calcRows: ["Học phí 1 năm (sau giảm)", "Tiền nhà 1 năm (12 tháng)", "Sinh hoạt & ăn uống 1 năm", "Bảo hiểm y tế (NHIS)", "Trợ cấp sinh hoạt GKS"],
    calcPdfBtn: "Tải miễn phí Bảng dự toán + PDF 2026",
    calcConsultBtn: "🏠 Nhận gợi ý trường & nhà ở phù hợp ngân sách này →",
    checkHeading: "Checklist Chuẩn Bị Visa D-2 / D-4 & Nhập Cảnh Hàn Quốc",
    checkSub: "Tiến độ tự động lưu trên trình duyệt của bạn, từ trước bay 6 tháng đến sau khi sang Hàn 30 ngày.",
    checkDone: "Hoàn thành",
    resDownload: "Tải PDF Miễn Phí",
    resPreview: "Xem trước",
    partnerBannerTitle: "Bạn là trung tâm du học, trường tiếng hoặc dịch vụ nhà ở/SIM tại Hàn?",
    partnerBannerSub: "Xem bảng giá minh bạch và đăng ký đối tác chính thức trên CrossAdmit.",
    partnerBannerBtn: "Hợp tác & Quảng cáo →",
  },
};

const TUITION_OPTIONS = [
  {
    id: "national",
    labels: {
      ko: "국립대 (서울대·부산대·경북대)",
      en: "National Univ (SNU · PNU · KNU)",
      zh: "国立大学（首尔大·釜山大·庆北大）",
      ja: "国立大学（ソウル大・釜山大など）",
      vi: "Đại học Quốc lập (SNU · Pusan · KNU)",
    },
    annualKrw: 4_800_000,
  },
  {
    id: "stem",
    labels: {
      ko: "이공계 과기원 (KAIST·UNIST·GIST)",
      en: "STEM Institute (KAIST · UNIST)",
      zh: "理工科学院（KAIST·UNIST）",
      ja: "理工系科学技術院（KAIST・UNIST）",
      vi: "Viện Khoa học Công nghệ (KAIST · UNIST)",
    },
    annualKrw: 6_800_000,
  },
  {
    id: "private_seoul",
    labels: {
      ko: "서울 사립 명문 (연세·고려·성균관·한양)",
      en: "Top Seoul Private (Yonsei · KU · SKKU)",
      zh: "首尔私立名校（延世·高丽·成均馆·汉阳）",
      ja: "ソウル私立名門（延世・高麗・成均館）",
      vi: "Tư thục TOP Seoul (Yonsei · Korea · SKKU)",
    },
    annualKrw: 9_200_000,
  },
  {
    id: "private_general",
    labels: {
      ko: "수도권·지방 사립대 일반",
      en: "General Private University",
      zh: "首都圈·地方一般私立大学",
      ja: "首都圏・地方の一般私立大学",
      vi: "Đại học Tư thục khác (Seoul / Tỉnh)",
    },
    annualKrw: 7_400_000,
  },
];

const SCHOLARSHIP_OPTIONS = [
  {
    id: "none",
    labels: {
      ko: "장학금 없음 (자비)",
      en: "No Scholarship (Self-Funded)",
      zh: "无奖学金（自费）",
      ja: "奨学金なし（私費）",
      vi: "Tự túc (Không học bổng)",
    },
    tuitionPct: 0,
    stipendAnnualKrw: 0,
  },
  {
    id: "topik4",
    labels: {
      ko: "TOPIK 4급 (등록금 30% 감면)",
      en: "TOPIK Level 4 (30% Tuition Off)",
      zh: "TOPIK 4级（学费减免 30%）",
      ja: "TOPIK 4級（学費30%減免）",
      vi: "TOPIK 4 (Giảm 30% học phí)",
    },
    tuitionPct: 30,
    stipendAnnualKrw: 0,
  },
  {
    id: "topik5",
    labels: {
      ko: "TOPIK 5급 (등록금 50% 감면)",
      en: "TOPIK Level 5 (50% Tuition Off)",
      zh: "TOPIK 5级（学费减免 50%）",
      ja: "TOPIK 5級（学費50%減免）",
      vi: "TOPIK 5 (Giảm 50% học phí)",
    },
    tuitionPct: 50,
    stipendAnnualKrw: 0,
  },
  {
    id: "topik6",
    labels: {
      ko: "TOPIK 6급 / 성적우수 (등록금 100% 면제)",
      en: "TOPIK Level 6 / Merit (100% Off)",
      zh: "TOPIK 6级 / 优秀奖学金（100%免学费）",
      ja: "TOPIK 6級 / 成績優秀（学費100%免除）",
      vi: "TOPIK 6 / Xuất sắc (Miễn 100% học phí)",
    },
    tuitionPct: 100,
    stipendAnnualKrw: 0,
  },
  {
    id: "gks",
    labels: {
      ko: "🏆 GKS 정부장학금 (전액 + 월 ₩100만)",
      en: "🏆 GKS Full Grant (100% + ₩1M/mo)",
      zh: "🏆 GKS韩国政府全额奖学金（免学费+月发100万韩元）",
      ja: "🏆 GKS韓国政府奨学金（全額＋月100万ウォン）",
      vi: "🏆 Học bổng Chính phủ GKS (100% + 1tr KRW/tháng)",
    },
    tuitionPct: 100,
    stipendAnnualKrw: 12_000_000,
  },
];

const HOUSING_OPTIONS = [
  {
    id: "dorm",
    labels: {
      ko: "대학 기숙사 (월 ₩28만)",
      en: "University Dorm (₩280K/mo)",
      zh: "学校宿舍（月均 28万韩元）",
      ja: "大学寮（月28万ウォン）",
      vi: "Ký túc xá trường (~280K KRW/tháng)",
    },
    monthlyKrw: 280_000,
  },
  {
    id: "goshiwon",
    labels: {
      ko: "고시원 무보증 (월 ₩46만)",
      en: "Goshiwon No-Deposit (₩460K/mo)",
      zh: "考试院 无押金（月均 46万韩元）",
      ja: "コシウォン 保証金なし（月46万ウォン）",
      vi: "Goshiwon không cọc (~460K KRW/tháng)",
    },
    monthlyKrw: 460_000,
  },
  {
    id: "studio",
    labels: {
      ko: "신촌·안암 원룸/쉐어 (월 ₩70만)",
      en: "Seoul Studio / Share (₩700K/mo)",
      zh: "新村·安岩 单间/合租（月均 70万韩元）",
      ja: "新村・安岩ワンルーム（月70万ウォン）",
      vi: "Studio / Sharehouse Seoul (~700K KRW/tháng)",
    },
    monthlyKrw: 700_000,
  },
  {
    id: "coliving",
    labels: {
      ko: "프리미엄 코리빙 (월 ₩105만)",
      en: "Premium Co-Living (₩1.05M/mo)",
      zh: "精品留学生公寓（月均 105万韩元）",
      ja: "プレミアムコリビング（月105万ウォン）",
      vi: "Co-Living cao cấp (~1.05M KRW/tháng)",
    },
    monthlyKrw: 1_050_000,
  },
];

const CHECKLIST_ITEMS = [
  {
    id: "step1",
    dday: "D-180",
    titles: {
      ko: "목표 대학 3~5곳 비교 & 영어트랙·GKS 여부 확인",
      en: "Compare 3–5 Korean universities & check English/GKS tracks",
      zh: "对比 3~5 所目标韩国大学，确认英文授课与 GKS 资格",
      ja: "志望校3〜5校を比較し、英語トラック・GKS有無を確認",
      vi: "So sánh 3–5 trường ĐH Hàn Quốc & kiểm tra hệ tiếng Anh / GKS",
    },
    tips: {
      ko: "Study in Korea 허브와 VS 비교에서 학비·선호도·TOPIK 조건을 먼저 확인하세요.",
      en: "Shortlist by tuition, English tracks & real dual-admit stats on CrossAdmit.",
      zh: "在 CrossAdmit 对比各校真实双录取率、学费与语言门槛。",
      ja: "CrossAdmitで学費・英語トラック・実際の併願選択率を比較しましょう。",
      vi: "Xem học phí, học bổng và tỷ lệ chọn trường thực tế trên CrossAdmit.",
    },
    ctaHref: "/study-in-korea",
  },
  {
    id: "step2",
    dday: "D-120",
    titles: {
      ko: "어학 성적 확보 (TOPIK 3~6급 또는 IELTS 6.5+)",
      en: "Secure language score (TOPIK 3–6 or IELTS 6.5+)",
      zh: "考取语言成绩（TOPIK 3~6级 或 IELTS 6.5+）",
      ja: "語学スコア取得（TOPIK 3〜6級 または IELTS 6.5+）",
      vi: "Thi chứng chỉ ngôn ngữ (TOPIK 3–6 hoặc IELTS 6.5+)",
    },
    tips: {
      ko: "TOPIK 4급 이상 취득 시 입학 첫 학기 등록금 30~100% 감면 혜택이 열립니다.",
      en: "TOPIK 4–6 unlocks automatic 30%–100% tuition scholarships at top unis.",
      zh: "TOPIK 4级以上入学首学期即可减免 30~100% 学费。",
      ja: "TOPIK 4級以上で入学初学期の学費30〜100%減免が狙えます。",
      vi: "Đạt TOPIK 4–6 được giảm ngay 30%–100% học phí kỳ đầu tại nhiều trường TOP.",
    },
    ctaHref: "/guides/topik-level-scholarships-korea",
  },
  {
    id: "step3",
    dday: "D-90",
    titles: {
      ko: "온라인 원서 접수 · 아포스티유 공증 · 은행 잔고증명",
      en: "Submit applications, Apostille docs & bank balance ($16K–$20K)",
      zh: "网申提交材料、海牙认证与银行存款证明",
      ja: "オンライン願書提出・アポスティーユ公証・残高証明",
      vi: "Nộp hồ sơ online, hợp pháp hóa lãnh sự & sổ tiết kiệm",
    },
    tips: {
      ko: "내 스펙과 유사한 실제 합격자 사례를 스펙 매칭기에서 바로 확인해 보세요.",
      en: "Check real admitted profiles on Spec Matcher before finalizing your list.",
      zh: "提交前先用 CrossAdmit 免费背景匹配器对比真实录取案例。",
      ja: "出願前に無料スペックマッチングで類似合格者のデータを確認しましょう。",
      vi: "Kiểm tra hồ sơ trúng tuyển thực tế bằng công cụ Spec Matcher miễn phí.",
    },
    ctaHref: "/match",
  },
  {
    id: "step4",
    dday: "D-45",
    titles: {
      ko: "등록금 송금 → 표준입학허가서(CoA) → D-2/D-4 비자 신청",
      en: "Pay tuition → Receive CoA → Apply for D-2 / D-4 Visa",
      zh: "缴纳学费 → 获取标准入学许可书(CoA) → 办理 D-2/D-4 签证",
      ja: "学費送金 → 標準入学許可書(CoA) → D-2/D-4ビザ申請",
      vi: "Đóng học phí → Nhận thư mời nhập học (CoA) → Xin Visa D-2/D-4",
    },
    tips: {
      ko: "해외송금 수수료 비교 및 대사관 비자 접수 일정을 여유 있게 예약하세요.",
      en: "Compare low-fee remittance options and book your embassy visa slot early.",
      zh: "提前对比低手续费跨境汇款，并尽早预约领馆签证递交。",
      ja: "海外送金手数料を比較し、大使館・領事館のビザ予約を早めに済ませましょう。",
      vi: "So sánh phí chuyển tiền quốc tế và đặt lịch nộp visa sớm tại ĐSQ/KVAC.",
    },
    ctaHref: "/guides/d2-d4-visa-arc-checklist-korea",
  },
  {
    id: "step5",
    dday: "D-21",
    titles: {
      ko: "기숙사 결과 확인 & 무보증 외국인 숙소(신촌·안암·혜화) 예약",
      en: "Confirm dorm or book low-deposit student housing (ARC-eligible)",
      zh: "确认宿舍结果或预订低押金外国人公寓（须支持办理登录证地址）",
      ja: "寮の結果確認＆保証金なし物件予約（ARC住所登録可能か確認）",
      vi: "Xác nhận KTX hoặc đặt phòng cọc thấp (có giấy chứng nhận cư trú ARC)",
    },
    tips: {
      ko: "계약 전 반드시 ARC 주소 등록(거주숙소제공확인서) 가능 여부를 확인하세요.",
      en: "Always verify the housing provides official residency proof for ARC.",
      zh: "签约前务必确认房东/公寓可开具外国人登录证(ARC)居住证明。",
      ja: "契約前に必ず外国人登録(ARC)用の居住確認書が発行可能か確認してください。",
      vi: "Luôn kiểm tra chủ nhà có cấp giấy xác nhận cư trú để làm thẻ ARC hay không.",
    },
    ctaHref: "/guides/foreign-student-housing-seoul-guide",
  },
  {
    id: "step6",
    dday: "D-7",
    titles: {
      ko: "입국 전 여권 개통 010 유심(eSIM) & 인천공항 픽업 예약",
      en: "Pre-order passport 010 SIM/eSIM & Incheon airport pickup",
      zh: "出发前预订护照开通 010 韩国手机卡(eSIM)与仁川机场接机",
      ja: "渡韓前にパスポート開通010 SIM/eSIM＆仁川空港送迎を予約",
      vi: "Đặt trước SIM 010/eSIM bằng hộ chiếu & xe đón sân bay Incheon",
    },
    tips: {
      ko: "입국 첫날 010 번호가 있어야 배달·카카오T·은행·학교 인증이 막히지 않습니다.",
      en: "Having a 010 number on Day 1 avoids lockouts on banking & campus apps.",
      zh: "落地当天拥有 010 号码，点外卖、打车、校园认证才不会受阻。",
      ja: "初日から010番号があると配車・銀行・学校アプリの認証がスムーズです。",
      vi: "Có số 010 ngay ngày đầu giúp xác thực app trường học, ngân hàng & giao đồ ăn dễ dàng.",
    },
    ctaHref: "#free-match-form",
  },
  {
    id: "step7",
    dday: "D+3",
    titles: {
      ko: "외국인등록증(ARC) 지문 등록 신청 & 건강보험(NHIS) 확인",
      en: "File Alien Registration Card (ARC) & verify NHIS insurance",
      zh: "申请外国人登录证(ARC)录指纹并确认国民健康保险(NHIS)",
      ja: "外国人登録証(ARC)指紋登録申請＆国民健康保険(NHIS)確認",
      vi: "Đăng ký thẻ cư trú (ARC) lăn tay & kiểm tra bảo hiểm y tế NHIS",
    },
    tips: {
      ko: "입국 첫 주에 학교 국제처 단체접수 또는 하이코리아로 신청하세요.",
      en: "Apply in Week 1 via your university group filing or HiKorea.",
      zh: "入境第一周通过学校国际处团体办理或 HiKorea 官网预约。",
      ja: "入国1週目に大学国際処の団体申請またはHiKoreaで予約しましょう。",
      vi: "Đăng ký ngay tuần đầu qua phòng quốc tế của trường hoặc đặt lịch HiKorea.",
    },
    ctaHref: "/guides/d2-d4-visa-arc-checklist-korea",
  },
  {
    id: "step8",
    dday: "D+30",
    titles: {
      ko: "한국 은행 계좌 · 기후동행카드 · 합법 알바(시간제취업) 허가",
      en: "Open Korean bank account, Climate Card & Part-Time Work Permit",
      zh: "办理韩国银行卡、气候同行交通卡与 D-2 合法打工许可",
      ja: "韓国銀行口座開設・気候同行カード・資格外活動(アルバイト)許可",
      vi: "Mở tài khoản ngân hàng Hàn, thẻ tàu Climate Card & xin phép làm thêm",
    },
    tips: {
      ko: "D-2 유학생은 출입국 허가 후 학기 중 주 20~30시간 합법 근무 가능합니다.",
      en: "Always get HiKorea work permission first (up to 25–30 hrs/wk with TOPIK).",
      zh: "持 D-2 签证务必先办好出入境打工许可，学期中每周可合法打工 20~30 小时。",
      ja: "アルバイト前に必ず出入国管理局の許可を取得してください（週20〜30時間）。",
      vi: "Luôn xin giấy phép làm thêm trên HiKorea trước khi đi làm (tối đa 25–30 giờ/tuần).",
    },
    ctaHref: "/guides/korean-student-part-time-job-d2-rules",
  },
];

function pickGuideTitle(g: GuideArticle, lang: UiLang): string {
  if (lang === "zh") return g.title.zh || g.title.en;
  if (lang === "ja") return g.title.ja || g.title.en;
  if (lang === "vi" && g.title.vi) return g.title.vi;
  if (lang === "ko") return g.title.ko;
  return g.title.en;
}

function pickGuideSummary(g: GuideArticle, lang: UiLang): string {
  if (lang === "zh") return g.summary.zh || g.summary.en;
  if (lang === "ja") return g.summary.ja || g.summary.en;
  if (lang === "vi" && g.summary.vi) return g.summary.vi;
  if (lang === "ko") return g.summary.ko;
  return g.summary.en;
}

export default function GuidesHubClient() {
  const { lang } = useApp();
  const safeLang: UiLang =
    lang === "ko" || lang === "zh" || lang === "ja" || lang === "vi" ? lang : "en";
  const u = UI_COPY[safeLang];
  const isKo = safeLang === "ko";

  const [section, setSection] = useState<HubSection>("blog");
  const [catFilter, setCatFilter] = useState<"all" | GuideCategory>("all");

  // Calculator state
  const [tuitionId, setTuitionId] = useState("private_seoul");
  const [scholarshipId, setScholarshipId] = useState("topik5");
  const [housingId, setHousingId] = useState("studio");
  const [monthlyLivingKrw, setMonthlyLivingKrw] = useState(550_000);
  const [currency, setCurrency] = useState<CurrencyCode>(
    safeLang === "zh" ? "CNY" : safeLang === "vi" ? "VND" : safeLang === "ja" ? "JPY" : safeLang === "ko" ? "KRW" : "USD"
  );

  // Auto-switch calculator display currency when user switches language
  useEffect(() => {
    const nextCurr: CurrencyCode =
      safeLang === "zh" ? "CNY" : safeLang === "vi" ? "VND" : safeLang === "ja" ? "JPY" : safeLang === "ko" ? "KRW" : "USD";
    setCurrency(nextCurr);
  }, [safeLang]);

  // Checklist state
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("ca_study_kr_checklist_v1");
      if (saved) setCheckedMap(JSON.parse(saved));
    } catch {}
  }, []);

  const toggleCheck = (id: string) => {
    setCheckedMap((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        window.localStorage.setItem("ca_study_kr_checklist_v1", JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  // Cost calculation
  const tuitionOpt = TUITION_OPTIONS.find((x) => x.id === tuitionId) || TUITION_OPTIONS[2];
  const schOpt = SCHOLARSHIP_OPTIONS.find((x) => x.id === scholarshipId) || SCHOLARSHIP_OPTIONS[0];
  const houseOpt = HOUSING_OPTIONS.find((x) => x.id === housingId) || HOUSING_OPTIONS[2];

  const tuitionDiscount = Math.round((tuitionOpt.annualKrw * schOpt.tuitionPct) / 100);
  const netTuition = Math.max(0, tuitionOpt.annualKrw - tuitionDiscount);
  const annualHousing = houseOpt.monthlyKrw * 12;
  const annualLiving = monthlyLivingKrw * 12;
  const annualNhis = 912_000;
  const grossTotal = tuitionOpt.annualKrw + annualHousing + annualLiving + annualNhis;
  const netTotal = Math.max(0, netTuition + annualHousing + annualLiving + annualNhis - schOpt.stipendAnnualKrw);
  const totalSavings = Math.max(0, grossTotal - netTotal);

  const fx = FX_RATES[currency];
  const fmtMoney = (krw: number) => {
    const val = Math.round(krw * fx.perKrw);
    return `${fx.symbol}${val.toLocaleString()}`;
  };

  const filteredArticles =
    catFilter === "all"
      ? GUIDE_ARTICLES
      : GUIDE_ARTICLES.filter((a) => a.category === catFilter);

  const completedCount = CHECKLIST_ITEMS.filter((i) => checkedMap[i.id]).length;

  const scrollToForm = () => {
    const el = document.getElementById("free-match-form");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <main className="max-w-7xl mx-auto px-4 py-6 sm:py-8 space-y-8">
      {/* HERO HEADER + BIG 4-IN-1 HUB SWITCHER */}
      <section className="nb-box bg-[#18181B] text-white p-6 sm:p-9 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="space-y-3 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[#FDE047] text-[#111111] px-3 py-1 text-xs sm:text-sm font-black">
                CROSSADMIT GUIDES &amp; FREE KIT
              </span>
              <span className="rounded-md bg-[#A3E635] text-[#111111] px-3 py-1 text-xs sm:text-sm font-black">
                STUDY IN KOREA 2026–2027
              </span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight leading-tight">
              {u.heroTitle}
            </h1>
            <p className="text-sm sm:text-base text-stone-300 font-medium leading-relaxed">
              {u.heroSub}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0">
            <a
              href="/resources/Study-in-Korea-2026-Starter-Kit.pdf"
              download="Study-in-Korea-2026-Starter-Kit.pdf"
              className="nb-btn bg-[#FDE047] text-[#111111] px-5 py-3.5 text-sm sm:text-base font-black inline-flex items-center justify-center gap-2"
            >
              <FileDown className="w-5 h-5" />
              <span>{u.pdfCta}</span>
            </a>
            <button
              type="button"
              onClick={scrollToForm}
              className="nb-btn bg-[#A3E635] text-[#111111] px-5 py-3.5 text-sm sm:text-base font-black inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <MessageSquareHeart className="w-5 h-5" />
              <span>{u.consultCta} →</span>
            </button>
          </div>
        </div>

        {/* BIG 4 UNIFIED HUB TABS */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          {[
            {
              key: "blog" as HubSection,
              icon: BookOpen,
              title: `${u.tabs.blog[0]} (${GUIDE_ARTICLES.length})`,
              sub: u.tabs.blog[1],
            },
            {
              key: "calculator" as HubSection,
              icon: Calculator,
              title: u.tabs.calculator[0],
              sub: u.tabs.calculator[1],
            },
            {
              key: "checklist" as HubSection,
              icon: CheckSquare,
              title: `${u.tabs.checklist[0]} (${completedCount}/8)`,
              sub: u.tabs.checklist[1],
            },
            {
              key: "resources" as HubSection,
              icon: FileDown,
              title: `${u.tabs.resources[0]} (${DOWNLOADABLE_RESOURCES.length})`,
              sub: u.tabs.resources[1],
            },
          ].map((t) => {
            const Icon = t.icon;
            const active = section === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setSection(t.key)}
                className={`rounded-2xl p-4 sm:p-5 text-left transition cursor-pointer border-2 ${
                  active
                    ? "bg-[#A3E635] text-[#111111] border-white shadow-[4px_4px_0_#FDE047]"
                    : "bg-white/10 text-white border-white/15 hover:bg-white/20"
                }`}
              >
                <div className="flex items-center gap-2 text-sm sm:text-base font-black">
                  <Icon className="w-5 h-5 shrink-0" />
                  <span className="truncate">{t.title}</span>
                </div>
                <div className={`text-xs font-bold mt-1 ${active ? "text-stone-800" : "text-stone-400"}`}>
                  {t.sub}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* ==================== TAB 1: BLOG & GUIDES ==================== */}
      {section === "blog" && (
        <section className="space-y-5">
          {/* Category Filter Chips (Big & Clear) */}
          <div className="flex flex-wrap items-center gap-2.5">
            {(["all", "study-in-korea", "cost-scholarship", "visa-settlement", "admissions-data"] as const).map((cat) => {
              const active = catFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCatFilter(cat)}
                  className={`rounded-xl border-2 px-4 py-2.5 text-sm font-black transition cursor-pointer ${
                    active
                      ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                      : "bg-white text-stone-700 border-stone-300 hover:border-[#18181B]"
                  }`}
                >
                  {u.cats[cat]}
                </button>
              );
            })}
          </div>

          {/* 10 Guides Grid — Larger, Cleaner Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredArticles.map((art) => (
              <Link
                key={art.slug}
                href={`/guides/${art.slug}`}
                className="nb-box bg-white p-6 flex flex-col justify-between gap-4 hover:-translate-y-0.5 hover:bg-[#FFFBEB] transition group"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-lg bg-[#FEF9C3] border-2 border-[#18181B] px-3 py-1 text-xs font-black text-[#111111]">
                      {isKo ? art.badgeKo : art.badgeEn}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-stone-500">
                      <Clock className="w-3.5 h-3.5" />
                      <span>
                        {art.readTimeMin} {u.readMin}
                      </span>
                    </span>
                  </div>

                  <h2 className="text-lg sm:text-xl font-black text-[#111111] leading-snug group-hover:underline">
                    {pickGuideTitle(art, safeLang)}
                  </h2>

                  <p className="text-sm text-stone-600 font-medium leading-relaxed line-clamp-3">
                    {pickGuideSummary(art, safeLang)}
                  </p>
                </div>

                <div className="space-y-3 pt-3 border-t border-stone-200">
                  <div className="grid grid-cols-2 gap-2">
                    {art.keyStats.slice(0, 2).map((st) => (
                      <div key={st.labelEn} className="rounded-xl bg-[#FAFAF9] border border-stone-200 px-3 py-2">
                        <div className="text-[11px] font-bold text-stone-500 truncate">
                          {isKo ? st.labelKo : st.labelEn}
                        </div>
                        <div className="text-sm font-black text-[#111111] tabular truncate">
                          {st.value}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center justify-between text-sm font-black text-[#111111]">
                    <span className="text-xs text-stone-400 font-bold">Updated {art.updatedAt}</span>
                    <span className="inline-flex items-center gap-1 text-emerald-700 group-hover:translate-x-0.5 transition">
                      {u.readMore}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ==================== TAB 2: BIG INTERACTIVE 1-YEAR COST CALCULATOR ==================== */}
      {section === "calculator" && (
        <section className="nb-box bg-white p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-black text-[#111111]">🧮 {u.calcHeading}</h2>
              <p className="text-sm sm:text-base text-stone-600 font-semibold mt-1">{u.calcSub}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(FX_RATES) as CurrencyCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setCurrency(code)}
                  className={`rounded-xl border-2 px-3.5 py-2 text-sm font-black cursor-pointer transition ${
                    currency === code
                      ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                      : "bg-white text-stone-700 border-stone-300 hover:border-[#18181B]"
                  }`}
                >
                  {FX_RATES[code].label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Big Controls */}
            <div className="lg:col-span-7 space-y-5">
              <div className="space-y-2">
                <div className="text-base font-black text-[#111111]">{u.calcTuition}</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {TUITION_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTuitionId(opt.id)}
                      className={`rounded-xl border-2 p-4 text-left cursor-pointer transition ${
                        tuitionId === opt.id
                          ? "bg-[#FEF9C3] border-[#18181B] font-black"
                          : "bg-[#FAFAF9] border-stone-200 hover:border-[#18181B]"
                      }`}
                    >
                      <div className="text-sm font-black text-[#111111]">{opt.labels[safeLang]}</div>
                      <div className="text-sm font-extrabold text-stone-600 tabular mt-1">
                        {fmtMoney(opt.annualKrw)} / yr
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-base font-black text-[#111111]">{u.calcSch}</div>
                <div className="grid grid-cols-1 gap-2">
                  {SCHOLARSHIP_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setScholarshipId(opt.id)}
                      className={`rounded-xl border-2 px-4 py-3.5 text-left text-sm sm:text-base font-black cursor-pointer transition flex items-center justify-between gap-2 ${
                        scholarshipId === opt.id
                          ? "bg-[#A3E635] text-[#111111] border-[#18181B]"
                          : "bg-[#FAFAF9] text-stone-700 border-stone-200 hover:border-[#18181B]"
                      }`}
                    >
                      <span>{opt.labels[safeLang]}</span>
                      {opt.tuitionPct > 0 && (
                        <span className="rounded-lg bg-[#18181B] text-[#FDE047] px-2.5 py-0.5 text-xs font-black shrink-0">
                          -{opt.tuitionPct}%
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-base font-black text-[#111111]">{u.calcHousing}</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {HOUSING_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setHousingId(opt.id)}
                      className={`rounded-xl border-2 p-4 text-left cursor-pointer transition ${
                        housingId === opt.id
                          ? "bg-[#FEF9C3] border-[#18181B]"
                          : "bg-[#FAFAF9] border-stone-200 hover:border-[#18181B]"
                      }`}
                    >
                      <div className="text-sm font-black text-[#111111]">{opt.labels[safeLang]}</div>
                      <div className="text-xs font-bold text-stone-600 tabular mt-0.5">
                        {fmtMoney(opt.monthlyKrw * 12)} / yr
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 rounded-xl border-2 border-stone-200 bg-[#FAFAF9] p-4">
                <div className="flex items-center justify-between text-base font-black text-[#111111]">
                  <span>{u.calcLiving}</span>
                  <span className="text-emerald-700 tabular">{fmtMoney(monthlyLivingKrw)} / mo</span>
                </div>
                <input
                  type="range"
                  min={350_000}
                  max={1_200_000}
                  step={50_000}
                  value={monthlyLivingKrw}
                  onChange={(e) => setMonthlyLivingKrw(Number(e.target.value))}
                  className="w-full accent-[#18181B] h-3 cursor-pointer"
                />
              </div>
            </div>

            {/* Right Giant Live Summary Card */}
            <div className="lg:col-span-5 rounded-2xl bg-[#18181B] text-white p-6 sm:p-7 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <div className="text-xs sm:text-sm font-black text-[#FDE047] uppercase tracking-wide">
                  {u.calcNetLabel}
                </div>
                <div className="text-4xl sm:text-5xl font-black text-[#A3E635] tabular tracking-tight">
                  {fmtMoney(netTotal)}
                </div>
                {totalSavings > 0 && (
                  <div className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 px-3 py-1.5 text-sm font-black text-emerald-300">
                    <Sparkles className="w-4 h-4" />
                    <span>
                      {u.calcSaveBadge}: -{fmtMoney(totalSavings)}
                    </span>
                  </div>
                )}
              </div>

              <div className="space-y-3 text-sm sm:text-base border-t border-white/15 pt-4">
                <div className="flex justify-between gap-2">
                  <span className="text-stone-300">{u.calcRows[0]}</span>
                  <span className="font-black tabular">{fmtMoney(netTuition)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-stone-300">{u.calcRows[1]}</span>
                  <span className="font-black tabular">{fmtMoney(annualHousing)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-stone-300">{u.calcRows[2]}</span>
                  <span className="font-black tabular">{fmtMoney(annualLiving)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-stone-300">{u.calcRows[3]}</span>
                  <span className="font-black tabular">{fmtMoney(annualNhis)}</span>
                </div>
                {schOpt.stipendAnnualKrw > 0 && (
                  <div className="flex justify-between gap-2 text-[#A3E635]">
                    <span>{u.calcRows[4]}</span>
                    <span className="font-black tabular">-{fmtMoney(schOpt.stipendAnnualKrw)}</span>
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-3 pt-2">
                <a
                  href="/resources/Study-in-Korea-2026-Starter-Kit.pdf"
                  download="Study-in-Korea-2026-Starter-Kit.pdf"
                  className="nb-btn bg-[#FDE047] text-[#111111] py-3.5 text-sm sm:text-base font-black text-center inline-flex items-center justify-center gap-2"
                >
                  <FileDown className="w-5 h-5" />
                  <span>{u.calcPdfBtn}</span>
                </a>
                <button
                  type="button"
                  onClick={scrollToForm}
                  className="rounded-xl border-2 border-[#A3E635] bg-[#A3E635]/15 hover:bg-[#A3E635] hover:text-[#111111] py-3.5 px-4 text-sm sm:text-base font-black text-center text-[#A3E635] transition cursor-pointer"
                >
                  {u.calcConsultBtn}
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ==================== TAB 3: BIG D-DAY CHECKLIST ==================== */}
      {section === "checklist" && (
        <section className="nb-box bg-white p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl sm:text-3xl font-black text-[#111111]">✅ {u.checkHeading}</h2>
              <p className="text-sm sm:text-base text-stone-600 font-semibold mt-1">{u.checkSub}</p>
            </div>
            <div className="rounded-xl bg-[#18181B] text-[#FDE047] px-5 py-2.5 text-base font-black tabular">
              {completedCount} / {CHECKLIST_ITEMS.length} {u.checkDone}
            </div>
          </div>

          <div className="h-3.5 w-full rounded-full bg-stone-200 overflow-hidden">
            <div
              style={{ width: `${Math.round((completedCount / CHECKLIST_ITEMS.length) * 100)}%` }}
              className="h-full bg-[#A3E635] transition-all duration-300"
            />
          </div>

          <div className="space-y-3">
            {CHECKLIST_ITEMS.map((item) => {
              const done = Boolean(checkedMap[item.id]);
              return (
                <div
                  key={item.id}
                  className={`rounded-2xl border-2 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition ${
                    done ? "border-emerald-400 bg-emerald-50/70" : "border-stone-200 bg-[#FAFAF9] hover:border-[#18181B]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleCheck(item.id)}
                    className="flex items-start gap-4 text-left flex-1 cursor-pointer"
                  >
                    <span className="mt-0.5 shrink-0 text-[#18181B]">
                      {done ? (
                        <span className="w-7 h-7 rounded-lg bg-emerald-600 text-white inline-flex items-center justify-center">
                          <Check className="w-5 h-5" />
                        </span>
                      ) : (
                        <Square className="w-7 h-7 text-stone-400" />
                      )}
                    </span>
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-lg bg-[#18181B] text-[#FDE047] px-2.5 py-0.5 text-xs font-black tabular">
                          {item.dday}
                        </span>
                        <span className={`text-base sm:text-lg font-black ${done ? "line-through text-stone-500" : "text-[#111111]"}`}>
                          {item.titles[safeLang]}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-stone-600">{item.tips[safeLang]}</p>
                    </div>
                  </button>

                  {item.ctaHref.startsWith("#") ? (
                    <button
                      type="button"
                      onClick={scrollToForm}
                      className="shrink-0 rounded-xl border-2 border-[#18181B] bg-[#FDE047] hover:bg-[#A3E635] px-4 py-2.5 text-sm font-black text-[#111111] text-center transition cursor-pointer"
                    >
                      {u.consultCta} →
                    </button>
                  ) : (
                    <Link
                      href={item.ctaHref}
                      className="shrink-0 rounded-xl border-2 border-[#18181B] bg-white hover:bg-[#FDE047] px-4 py-2.5 text-sm font-black text-[#111111] text-center transition inline-flex items-center justify-center gap-1"
                    >
                      <span>{u.readMore}</span>
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ==================== TAB 4: FREE PDF RESOURCE LIBRARY ==================== */}
      {section === "resources" && (
        <section className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {DOWNLOADABLE_RESOURCES.map((res) => (
              <article key={res.id} className="nb-box bg-white p-6 sm:p-7 flex flex-col justify-between gap-5">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-lg bg-[#A3E635] border-2 border-[#18181B] px-3 py-1 text-xs font-black">
                      {res.badge}
                    </span>
                    <span className="text-xs sm:text-sm font-bold text-stone-500">{res.format}</span>
                  </div>
                  <h2 className="text-xl font-black text-[#111111] leading-snug">
                    {isKo ? res.titleKo : res.titleEn}
                  </h2>
                  <p className="text-sm sm:text-base text-stone-600 font-medium leading-relaxed">
                    {isKo ? res.descKo : res.descEn}
                  </p>
                </div>
                <div className="flex flex-wrap gap-3 pt-2">
                  <a
                    href={res.href}
                    download
                    className="nb-btn bg-[#18181B] text-[#FDE047] px-5 py-3 text-sm sm:text-base font-black inline-flex items-center gap-2"
                  >
                    <FileDown className="w-5 h-5" />
                    <span>{u.resDownload}</span>
                  </a>
                  <a
                    href={res.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-xl border-2 border-stone-300 hover:border-[#18181B] px-5 py-3 text-sm sm:text-base font-black text-[#111111]"
                  >
                    {u.resPreview}
                  </a>
                </div>
              </article>
            ))}
          </div>

          <div className="nb-box bg-[#FFFBEB] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-[#18181B] text-[#FDE047] flex items-center justify-center shrink-0">
                <Building2 className="w-6 h-6" />
              </div>
              <div>
                <div className="text-base sm:text-lg font-black text-[#111111]">{u.partnerBannerTitle}</div>
                <div className="text-sm font-semibold text-stone-600">{u.partnerBannerSub}</div>
              </div>
            </div>
            <Link
              href="/partners"
              className="nb-btn bg-[#A3E635] text-[#111111] px-5 py-3 text-sm sm:text-base font-black shrink-0 inline-flex items-center gap-1.5"
            >
              <Globe2 className="w-4 h-4" />
              <span>{u.partnerBannerBtn}</span>
            </Link>
          </div>
        </section>
      )}

      {/* ==================== ALWAYS-VISIBLE BIG & SIMPLE 30-SEC CONCIERGE FORM ==================== */}
      <SimpleConciergeForm sourcePath="/guides" />
    </main>
  );
}
