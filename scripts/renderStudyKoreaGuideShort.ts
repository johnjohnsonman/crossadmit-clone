import fs from "fs";
import path from "path";
import os from "os";
import { execFileSync } from "child_process";
import sharp from "sharp";

const W = 1080;
const H = 1920;
const FPS = 24;

interface StudyKoreaVideoConfig {
  id: string;
  lang: "zh" | "en" | "vi" | "ja";
  voice: string;
  rate: string;
  fontStack: string;
  badgeTop: string;
  // Act 1: Budget Hook
  act1Tag: string;
  act1Title: string;
  box1Label: string;
  box1Val: string;
  box2Label: string;
  box2Val: string;
  box3Label: string;
  box3Val: string;
  scanStatus: string;
  hookBottom: string;
  // Act 2: Tuition Comparison Bar Chart
  act2Tag: string;
  act2Title: string;
  uniBars: Array<{ name: string; costLabel: string; pct: number; logoKey: string; color: string }>;
  act2Note: string;
  // Act 3: TOPIK / GKS Scholarship Hacks + Free Hub
  act3Tag: string;
  act3Title: string;
  hacks: Array<{ badge: string; title: string; sub: string }>;
  hubBadge: string;
  hubTitle: string;
  hubFeatures: [string, string, string];
  hubFooter: string;
  // Act 4: Viral CTA
  ctaBigNum: string;
  ctaHeadline1: string;
  ctaHeadline2: string;
  ctaSub: string;
  ctaUrl: string;
  ctaBottomLine: string;
  narration: [string, string, string, string];
  subtitles: [string, string, string, string];
  youtube: {
    title: string;
    description: string;
    tags: string[];
    pinnedComment: string;
  };
  instagram: {
    caption: string;
  };
}

const CONFIGS: StudyKoreaVideoConfig[] = [
  {
    id: "study-korea-cost-guide-zh",
    lang: "zh",
    voice: "zh-CN-YunxiNeural",
    rate: "+10%",
    fontStack: "Microsoft YaHei, SimHei, Segoe UI, sans-serif",
    badgeTop: "🇰🇷 2026 韩国留学攻略 · CROSSADMIT",
    act1Tag: "2026 韩国留学真实费用 · 实测数据",
    act1Title: "2026去韩国留学，一年到底要花多少钱？",
    box1Label: "本科学费 (1年)",
    box1Val: "¥2.7万~5万",
    box2Label: "首尔房租 (月均)",
    box2Val: "¥3,200~4,500",
    box3Label: "总计预估 (含食宿·未扣奖学金)",
    box3Val: "约 ¥8万 ~ ¥12万 / 年",
    scanStatus: "正在对比 252 所韩国大学学费与奖学金...",
    hookBottom: "首尔大比延世·高丽便宜一半？！",
    act2Tag: "💰 韩国顶级名校 1年学费实测对比",
    act2Title: "国立 vs 私立学费差距惊人！",
    uniBars: [
      { name: "延世大学 Yonsei", costLabel: "约 ¥5.0万/年", pct: 100, logoKey: "yonsei", color: "#2563EB" },
      { name: "高丽大学 Korea U", costLabel: "约 ¥4.6万/年", pct: 92, logoKey: "korea", color: "#B91C1C" },
      { name: "成均馆大学 SKKU", costLabel: "约 ¥4.4万/年", pct: 88, logoKey: "skku", color: "#047857" },
      { name: "首尔大学 SNU (国立)", costLabel: "约 ¥2.7万/年", pct: 55, logoKey: "snu", color: "#0F3460" },
    ],
    act2Note: "国立首尔大学费仅私立一半！KAIST全额奖学金更是0学费！",
    act3Tag: "🏆 省钱秘籍 · TOPIK & GKS奖学金",
    act3Title: "外国人必看的 4 大省钱通道",
    hacks: [
      { badge: "TOPIK 4级", title: "学费减免 30~50%", sub: "首学期直接抵扣" },
      { badge: "TOPIK 5~6级", title: "学费减免 50~100%", sub: "延世/高丽/成大高额" },
      { badge: "GKS 政府奖学金", title: "100%免学费+机票", sub: "每月再发 100万韩元" },
      { badge: "D-2 合法打工", title: "每周最高 25 小时", sub: "假期不限时赚生活费" },
    ],
    hubBadge: "免费一键工具 + PDF资料库",
    hubTitle: "CrossAdmit 韩国留学资料中心",
    hubFeatures: ["5币种费用计算器", "D-2签证清单", "免费PDF指南"],
    hubFooter: "支持人民币·韩元·美元自动换算 + 2026留学手册免费下载！",
    ctaBigNum: "FREE",
    ctaHeadline1: "3秒算出你的韩国留学预算",
    ctaHeadline2: "免费下载 2026 留学PDF手册",
    ctaSub: "评论区打下你的目标韩国大学👇",
    ctaUrl: "crossadmit.com/guides",
    ctaBottomLine: "🇰🇷 252所韩国大学 · 费用计算器 · GKS/TOPIK攻略 · 免费PDF",
    narration: [
      "2026年去韩国留学，一年到底要花多少钱？学费、首尔房租加生活费，没扣奖学金大约8万到12万人民币，但选对学校和奖学金，能直接省下一大半！",
      "看真实对比：延世大学一年学费约5万人民币，高丽大学约4万6，成均馆约4万4；而作为国立大学的首尔大学，学费居然只要2万7人民币，几乎是私立的一半！",
      "更关键的是奖学金！考出TOPIK四级直接减免三成到五成学费，五六级最高全免！申请GKS韩国政府奖学金不仅全免学费和机票，每月还发一百万韩元生活费。",
      "想要一键算清你的学费、房租和奖学金，还可以免费下载2026韩国留学PDF完全手册，现在就打开 crossadmit 点 com 斜杠 guides！",
    ],
    subtitles: [
      "2026韩国留学一年真实费用：约¥8万~12万（扣奖学金可砍半！）💰",
      "首尔大(国立)学费约¥2.7万，几乎只有延世·高丽大的一半！",
      "TOPIK 4~6级学费减免30~100% + GKS全额奖学金每月发100万韩元！",
      "免费1年费用计算器 + 2026留学PDF手册 👉 crossadmit.com/guides",
    ],
    youtube: {
      title: "2026韩国留学一年真实费用？首尔大竟比延世便宜一半！TOPIK+GKS奖学金攻略 🇰🇷💰 #shorts #韩国留学 #首尔大学 #延世大学",
      description:
        "2026年去韩国留学一年要花多少钱？CrossAdmit 实测整理 252 所韩国大学学费、首尔房租、TOPIK 30~100% 奖学金减免与 GKS 全额奖学金攻略！\n\n📚 免费使用【韩国留学1年费用计算器(支持人民币/韩元/美元)】+ 免费下载《2026韩国留学PDF完全手册》\n👉 https://www.crossadmit.com/guides\n🇰🇷 252所韩国大学英文授课·双录取对比中心 👉 https://www.crossadmit.com/study-in-korea?lang=zh\n\n#韩国留学 #首尔大学 #延世大学 #高丽大学 #成均馆大学 #TOPIK #GKS奖学金 #韩国留学费用 #留学攻略 #CrossAdmit #shorts",
      tags: [
        "韩国留学",
        "韩国留学费用",
        "首尔大学",
        "延世大学",
        "高丽大学",
        "成均馆大学",
        "GKS奖学金",
        "TOPIK",
        "韩国大学",
        "留学攻略",
        "CrossAdmit",
        "shorts",
      ],
      pinnedComment:
        "📚 免费韩国留学1年费用计算器(人民币/韩元一键换算) + 2026留学PDF资料免费下载 👉 https://www.crossadmit.com/guides\n你的目标韩国大学是哪一所？评论区聊聊 👇",
    },
    instagram: {
      caption:
        "2026去韩国留学一年到底要花多少钱？🇰🇷💰\n\n实测对比 252 所韩国大学：\n🏫 延世大学：约 ¥5.0万/年\n🏫 高丽大学：约 ¥4.6万/年\n🏫 成均馆大学：约 ¥4.4万/年\n🏫 首尔大学(国立)：仅约 ¥2.7万/年（几乎省一半！）\n\n✨ 加上 TOPIK 4~6级学费减免 30~100% 或 GKS 政府全额奖学金，留学成本直降！\n\n免费使用「韩国留学1年费用计算器(支持CNY/KRW/USD)」+ 免费下载《2026韩国留学PDF资料包》👉 crossadmit.com/guides (主页链接)\n\n#韩国留学 #韩国留学费用 #首尔大学 #延世大学 #高丽大学 #成均馆大学 #GKS奖学金 #TOPIK #韩国大学 #留学攻略 #CrossAdmit #reels",
    },
  },
  {
    id: "study-korea-cost-guide-en",
    lang: "en",
    voice: "en-US-AndrewNeural",
    rate: "+10%",
    fontStack: "Segoe UI, Arial, sans-serif",
    badgeTop: "🇰🇷 STUDY IN KOREA 2026 · CROSSADMIT",
    act1Tag: "2026 REAL COST BREAKDOWN · 252 KOREAN UNIS",
    act1Title: "How Much Does Studying in Korea REALLY Cost?",
    box1Label: "Annual Tuition",
    box1Val: "$3.8K – $7.2K",
    box2Label: "Seoul Housing / mo",
    box2Val: "$450 – $650",
    box3Label: "Total 1-Year Budget (Before Scholarships)",
    box3Val: "$11,000 – $17,500 / yr",
    scanStatus: "Comparing 252 Korean universities & GKS scholarships...",
    hookBottom: "SNU costs HALF of Yonsei & Korea Univ.?!",
    act2Tag: "💰 TOP KOREAN UNI TUITION COMPARISON",
    act2Title: "National vs Private Tuition Gap in 2026",
    uniBars: [
      { name: "Yonsei University", costLabel: "~$7,000 / yr", pct: 100, logoKey: "yonsei", color: "#2563EB" },
      { name: "Korea University", costLabel: "~$6,500 / yr", pct: 92, logoKey: "korea", color: "#B91C1C" },
      { name: "SKKU (Sungkyunkwan)", costLabel: "~$6,200 / yr", pct: 88, logoKey: "skku", color: "#047857" },
      { name: "Seoul National (SNU)", costLabel: "~$3,800 / yr", pct: 55, logoKey: "snu", color: "#0F3460" },
    ],
    act2Note: "SNU is ~50% cheaper — KAIST STEM can be $0 tuition!",
    act3Tag: "🏆 SCHOLARSHIP HACKS — TOPIK & GKS",
    act3Title: "4 Ways to Slash Korea Tuition",
    hacks: [
      { badge: "TOPIK Level 4", title: "30–50% Tuition Off", sub: "Automatic at top unis" },
      { badge: "TOPIK Level 5–6", title: "50–100% Tuition Off", sub: "Yonsei, KU, SKKU waivers" },
      { badge: "GKS Full Grant", title: "100% Free + Airfare", sub: "+ ₩1.0M/mo living stipend" },
      { badge: "D-2 Part-Time", title: "Up to 25 hrs / week", sub: "Legal with TOPIK 3–4+" },
    ],
    hubBadge: "FREE HUB + 2026 PDF KIT",
    hubTitle: "CrossAdmit Study-in-Korea Guides",
    hubFeatures: ["Cost Calculator", "D-2 Checklist", "Free PDF Kit"],
    hubFooter: "5-Currency Calculator + Free 2026 Starter Kit PDF!",
    ctaBigNum: "FREE",
    ctaHeadline1: "Calculate Your Korea Budget!",
    ctaHeadline2: "+ Free 2026 Starter Kit PDF",
    ctaSub: "Comment your dream Korean uni 👇",
    ctaUrl: "crossadmit.com/guides",
    ctaBottomLine: "🇰🇷 252 Korean Unis · Cost Calculator · GKS/TOPIK Guides · Free PDF",
    narration: [
      "How much does studying in South Korea really cost in 2026? Between tuition, Seoul housing, and food, one full year runs eleven to seventeen thousand dollars — a fraction of US tuition.",
      "Look at the real tuition gap! Private giants like Yonsei cost around seven thousand dollars a year, Korea University sixty-five hundred, and SKKU sixty-two hundred. Meanwhile, national powerhouse Seoul National University is just thirty-eight hundred dollars a year — almost half!",
      "And scholarships slash that even further! TOPIK Level 4 unlocks 30 to 50 percent off tuition, TOPIK 5 or 6 gets up to 100 percent off, and the Korean Government GKS scholarship pays full tuition, flights, plus a monthly stipend.",
      "Want to calculate your exact 1-year Korea budget in five currencies and download our free 2026 Starter Kit PDF? Visit crossadmit dot com slash guides right now!",
    ],
    subtitles: [
      "Studying in Korea in 2026: $11K–$17.5K/yr total (before scholarships!) 🇰🇷💰",
      "National SNU (~$3.8K/yr) is HALF the tuition of Yonsei & Korea Univ.!",
      "TOPIK 4–6 cuts tuition 30–100% + GKS pays 100% tuition, flights & stipend!",
      "Free Korea Cost Calculator + 2026 Starter Kit PDF 👉 crossadmit.com/guides",
    ],
    youtube: {
      title: "How Much Does Studying in Korea REALLY Cost in 2026? (SNU vs Yonsei + GKS) 🇰🇷💰 #shorts #studyinkorea #gks",
      description:
        "Planning to study in South Korea in 2026? Compare real annual tuition across SNU, Yonsei, Korea University, SKKU & KAIST — plus TOPIK 30–100% tuition waivers and the GKS full scholarship!\n\n📚 Free Interactive Study-in-Korea 1-Year Cost Calculator (KRW/USD/CNY/VND/JPY) + Free 2026 Starter Kit PDF\n👉 https://www.crossadmit.com/guides\n🇰🇷 Browse 252 Korean Universities (English Tracks & GKS) 👉 https://www.crossadmit.com/study-in-korea\n\n#studyinkorea #koreanuniversity #snu #yonsei #koreauniversity #gks #gksscholarship #topik #seoul #crossadmit #shorts",
      tags: [
        "Study in Korea",
        "Korea tuition cost",
        "GKS scholarship",
        "Seoul National University",
        "Yonsei University",
        "Korea University",
        "SKKU",
        "TOPIK scholarship",
        "D-2 visa Korea",
        "CrossAdmit",
        "shorts",
      ],
      pinnedComment:
        "📚 Calculate your 1-year Korea budget (5 currencies) + grab our FREE 2026 Study-in-Korea Starter Kit PDF 👉 https://www.crossadmit.com/guides\nWhich Korean university is #1 on your list? Comment below! 👇",
    },
    instagram: {
      caption:
        "How much does studying in South Korea REALLY cost in 2026? 🇰🇷💰\n\nReal 1-year undergraduate tuition breakdown:\n🏫 Yonsei University: ~$7,000/yr\n🏫 Korea University: ~$6,500/yr\n🏫 SKKU: ~$6,200/yr\n🏫 Seoul National University (National): ~$3,800/yr — almost HALF!\n\n🏆 Plus TOPIK Level 4–6 cuts tuition 30–100%, and GKS covers 100% tuition + airfare + monthly stipend.\n\nTry our FREE 5-Currency Korea Cost Calculator + Download the 2026 Study-in-Korea Starter Kit PDF 👉 crossadmit.com/guides (link in bio)\n\n#studyinkorea #koreanuniversity #snu #yonsei #koreauniversity #gks #gksscholarship #topik #seoul #internationalstudents #crossadmit #reels",
    },
  },
  {
    id: "study-korea-cost-guide-vi",
    lang: "vi",
    voice: "vi-VN-NamMinhNeural",
    rate: "+10%",
    fontStack: "Segoe UI, Arial, sans-serif",
    badgeTop: "🇰🇷 DU HỌC HÀN QUỐC 2026 · CROSSADMIT",
    act1Tag: "CHI PHÍ DU HỌC HÀN QUỐC 2026 · 252 TRƯỜNG",
    act1Title: "Du học Hàn Quốc 1 năm tốn bao nhiêu tiền?",
    box1Label: "Học phí 1 năm",
    box1Val: "95tr – 180tr ₫",
    box2Label: "Thuê nhà Seoul/th",
    box2Val: "11tr – 16tr ₫",
    box3Label: "Tổng 1 năm (Chưa trừ học bổng)",
    box3Val: "~280tr – 440tr VNĐ / năm",
    scanStatus: "Đang so sánh học phí 252 ĐH Hàn Quốc & học bổng...",
    hookBottom: "SNU rẻ gần bằng 1/2 Yonsei & Korea?!",
    act2Tag: "💰 SO SÁNH HỌC PHÍ TOP ĐH HÀN QUỐC",
    act2Title: "Công lập vs Tư thục chênh lệch cực lớn!",
    uniBars: [
      { name: "ĐH Yonsei", costLabel: "~178tr ₫/năm", pct: 100, logoKey: "yonsei", color: "#2563EB" },
      { name: "ĐH Korea", costLabel: "~165tr ₫/năm", pct: 92, logoKey: "korea", color: "#B91C1C" },
      { name: "ĐH Sungkyunkwan", costLabel: "~158tr ₫/năm", pct: 88, logoKey: "skku", color: "#047857" },
      { name: "ĐH Quốc gia Seoul", costLabel: "~96tr ₫/năm", pct: 55, logoKey: "snu", color: "#0F3460" },
    ],
    act2Note: "SNU công lập rẻ gần 50% — KAIST còn miễn 100% học phí!",
    act3Tag: "🏆 MẸO SĂN HỌC BỔNG TOPIK & GKS",
    act3Title: "4 cách giảm mạnh chi phí du học Hàn",
    hacks: [
      { badge: "TOPIK 4", title: "Giảm 30–50% học phí", sub: "Áp dụng ngay kỳ đầu" },
      { badge: "TOPIK 5–6", title: "Giảm 50–100% học phí", sub: "Yonsei, Korea, SKKU" },
      { badge: "Học bổng GKS", title: "Miễn 100% + Vé bay", sub: "+ 1tr KRW/tháng sinh hoạt" },
      { badge: "Visa D-2", title: "Làm thêm 25 giờ/tuần", sub: "Hợp pháp khi có TOPIK 3+" },
    ],
    hubBadge: "CÔNG CỤ MIỄN PHÍ + PDF 2026",
    hubTitle: "Cẩm Nang Du Học CrossAdmit",
    hubFeatures: ["Tính phí VND", "Checklist D-2", "PDF Miễn Phí"],
    hubFooter: "Tự tính chi phí ra VNĐ + Tải miễn phí PDF 2026!",
    ctaBigNum: "FREE",
    ctaHeadline1: "Tính Chi Phí Ra VNĐ Trong 3s!",
    ctaHeadline2: "+ Tải Miễn Phí Cẩm Nang PDF",
    ctaSub: "Comment trường Hàn bạn mơ ước 👇",
    ctaUrl: "crossadmit.com/guides",
    ctaBottomLine: "🇰🇷 252 Trường Hàn · Tính Phí VNĐ · Học Bổng GKS · PDF",
    narration: [
      "Du học Hàn Quốc năm 2026 một năm thực tế tốn bao nhiêu tiền? Tổng học phí, nhà ở Seoul và sinh hoạt khoảng hai trăm tám mươi đến bốn trăm bốn mươi triệu đồng nếu chưa trừ học bổng.",
      "Nhưng hãy nhìn sự chênh lệch học phí! Đại học tư thục như Yonsei khoảng một trăm bảy mươi tám triệu một năm, Korea một trăm sáu mươi lăm triệu, Sungkyunkwan một trăm năm mươi tám triệu. Trong khi đó Đại học Quốc gia Seoul chỉ khoảng chín mươi sáu triệu, gần như rẻ bằng một nửa!",
      "Quan trọng hơn là học bổng! Có TOPIK 4 được giảm ngay 30 đến 50 phần trăm học phí, TOPIK 5 hoặc 6 giảm tới 100 phần trăm, còn học bổng chính phủ GKS miễn toàn bộ học phí, vé máy bay và trợ cấp mỗi tháng một triệu won.",
      "Muốn tự tính chi phí du học ra tiền Việt Nam Đồng trong 3 giây và tải miễn phí cẩm nang PDF 2026, hãy vào ngay crossadmit chấm com gạch chéo guides!",
    ],
    subtitles: [
      "Du học Hàn Quốc 2026: ~280tr–440tr VNĐ/năm (chưa trừ học bổng!) 🇰🇷💰",
      "ĐH Quốc gia Seoul (~96tr/năm) rẻ gần bằng 1/2 Yonsei & Korea!",
      "TOPIK 4–6 giảm 30–100% học phí + GKS bao trọn gói & trợ cấp hàng tháng!",
      "Tính chi phí ra VNĐ + Tải miễn phí PDF 2026 👉 crossadmit.com/guides",
    ],
    youtube: {
      title: "Du học Hàn Quốc 2026 tốn bao nhiêu tiền 1 năm? SNU rẻ bằng 1/2 Yonsei + Học bổng GKS & TOPIK! 🇰🇷💰 #shorts #duhochanquoc",
      description:
        "Chi phí du học Hàn Quốc 2026 thực tế hết bao nhiêu tiền Việt Nam Đồng? So sánh học phí 252 trường ĐH Hàn Quốc (SNU, Yonsei, Korea, SKKU, KAIST) + Học bổng TOPIK 30–100% và GKS toàn phần!\n\n📚 Dùng miễn phí Công cụ tính chi phí du học Hàn đổi ra VNĐ + Tải PDF Cẩm nang Du học Hàn 2026\n👉 https://www.crossadmit.com/guides\n🇰🇷 Tra cứu 252 trường ĐH Hàn Quốc (Hệ tiếng Anh & GKS) 👉 https://www.crossadmit.com/study-in-korea?lang=vi\n\n#duhochanquoc #chiphiduhochanquoc #hocbonggks #topik #snu #yonsei #koreauniversity #skku #visad2 #crossadmit #shorts",
      tags: [
        "du học Hàn Quốc",
        "chi phí du học Hàn Quốc",
        "học bổng GKS",
        "TOPIK",
        "Seoul National University",
        "Yonsei",
        "Korea University",
        "SKKU",
        "visa D2",
        "CrossAdmit",
        "shorts",
      ],
      pinnedComment:
        "📚 Tính chi phí du học Hàn Quốc ra VNĐ + Tải miễn phí PDF Cẩm nang 2026 👉 https://www.crossadmit.com/guides\nBạn đang nhắm tới trường đại học Hàn Quốc nào? Comment bên dưới nhé! 👇",
    },
    instagram: {
      caption:
        "Du học Hàn Quốc 2026 thực tế tốn bao nhiêu tiền 1 năm? 🇰🇷💰\n\nSo sánh học phí bậc Cử nhân tại các trường TOP Hàn Quốc:\n🏫 ĐH Yonsei: ~178 triệu VNĐ/năm\n🏫 ĐH Korea: ~165 triệu VNĐ/năm\n🏫 ĐH Sungkyunkwan (SKKU): ~158 triệu VNĐ/năm\n🏫 ĐH Quốc gia Seoul (SNU): chỉ ~96 triệu VNĐ/năm (gần bằng một nửa!)\n\n🏆 Cộng thêm TOPIK 4–6 giảm 30–100% học phí và học bổng Chính phủ GKS toàn phần!\n\nDùng ngay Công cụ tính chi phí ra VNĐ + Tải miễn phí PDF Cẩm nang Du học Hàn 2026 👉 crossadmit.com/guides (link ở bio)\n\n#duhochanquoc #chiphiduhochanquoc #hocbonggks #topik #snu #yonsei #koreauniversity #skku #visad2 #crossadmit #reels",
    },
  },
  {
    id: "study-korea-cost-guide-ja",
    lang: "ja",
    voice: "ja-JP-KeitaNeural",
    rate: "+10%",
    fontStack: "Meiryo, Yu Gothic, Segoe UI, sans-serif",
    badgeTop: "🇰🇷 2026 韓国留学ガイド · CROSSADMIT",
    act1Tag: "2026 韓国留学リアル費用 · 252大学データ",
    act1Title: "2026年 韓国留学、1年間でいくらかかる？",
    box1Label: "年間学費（学部）",
    box1Val: "約52万〜103万円",
    box2Label: "ソウル家賃（月額）",
    box2Val: "約6.5万〜9万円",
    box3Label: "1年間合計（奨学金なし・食費込）",
    box3Val: "約165万〜250万円 / 年",
    scanStatus: "韓国252大学の学費と奨学金を比較中...",
    hookBottom: "ソウル大は延世・高麗大のほぼ半額？！",
    act2Tag: "💰 韓国トップ名門大学 1年間学費比較",
    act2Title: "国立 vs 私立の学費差がすごい！",
    uniBars: [
      { name: "延世大学 Yonsei", costLabel: "約103万円/年", pct: 100, logoKey: "yonsei", color: "#2563EB" },
      { name: "高麗大学 Korea U", costLabel: "約96万円/年", pct: 92, logoKey: "korea", color: "#B91C1C" },
      { name: "成均館大学 SKKU", costLabel: "約91万円/年", pct: 88, logoKey: "skku", color: "#047857" },
      { name: "ソウル大学 SNU(国立)", costLabel: "約56万円/年", pct: 55, logoKey: "snu", color: "#0F3460" },
    ],
    act2Note: "国立ソウル大は私立の約半額！KAISTなら学費0円も！",
    act3Tag: "🏆 節約ワザ · TOPIK & GKS奨学金",
    act3Title: "日本人留学生が使うべき4大制度",
    hacks: [
      { badge: "TOPIK 4級", title: "学費 30〜50%免除", sub: "入学初学期から適用" },
      { badge: "TOPIK 5〜6級", title: "学費 50〜100%免除", sub: "延世・高麗・成均館" },
      { badge: "GKS 政府奨学金", title: "学費100%＋航空券", sub: "毎月100万ウォン支給" },
      { badge: "D-2 バイト許可", title: "週25時間まで合法", sub: "長期休みは無制限OK" },
    ],
    hubBadge: "無料計算ツール + 2026 PDF資料",
    hubTitle: "CrossAdmit 韓国留学資料室",
    hubFeatures: ["日本円費用計算", "D-2チェック", "無料PDF保存"],
    hubFooter: "日本円・ウォン自動換算 + 2026韓国留学PDF無料保存！",
    ctaBigNum: "FREE",
    ctaHeadline1: "3秒で日本円の留学予算を計算！",
    ctaHeadline2: "2026韓国留学PDFも無料配布中",
    ctaSub: "コメントで志望校を教えてね👇",
    ctaUrl: "crossadmit.com/guides",
    ctaBottomLine: "🇰🇷 韓国252大学 · 費用計算機 · GKS/TOPIK攻略 · 無料PDF",
    narration: [
      "2026年の韓国留学、1年間でリアルにいくらかかるのでしょうか？学費、ソウル家賃、生活費を合わせると、奨学金なしで約165万円から250万円ですが、大学と奨学金選びで大きく変わります！",
      "トップ名門校の年間学費を比較すると、延世大学が約103万円、高麗大学が約96万円、成均館大学が約91万円。一方、国立のソウル大学はなんと約56万円と、私立のほぼ半額なんです！",
      "さらに奨学金が強力！TOPIK4級で学費30から50パーセント免除、5・6級なら最大全額免除！韓国政府のGKS奨学金なら学費全額・航空券に加えて毎月100万ウォンの生活費も支給されます。",
      "日本円とウォンで1年間の予算を3秒で計算でき、2026年韓国留学PDFガイドも無料ダウンロードできるクロスアドミット・ドットコム・スラッシュ・ガイズを今すぐチェック！",
    ],
    subtitles: [
      "2026韓国留学1年間：約165万〜250万円（奨学金で大幅カット！）🇰🇷💰",
      "国立ソウル大(約56万円/年)は延世・高麗大のほぼ半額！",
      "TOPIK 4〜6級で学費30〜100%免除＋GKSは全額＆月100万ウォン支給！",
      "日本円対応・1年費用計算機＋無料PDF 👉 crossadmit.com/guides",
    ],
    youtube: {
      title: "2026年 韓国留学1年間のリアル費用は？ソウル大は延世・高麗大の半額！TOPIK・GKS奨学金攻略 🇰🇷💰 #shorts #韓国留学",
      description:
        "2026年に韓国留学すると1年間でいくらかかる？ソウル大・延世大・高麗大・成均館大など韓国252大学の学費比較から、TOPIK 30〜100%免除＆GKS政府奨学金まで1分で解説！\n\n📚 日本円対応【韓国留学1年費用計算機】＋ 無料《2026韓国留学スターターPDF》\n👉 https://www.crossadmit.com/guides\n🇰🇷 韓国252大学（英語トラック・GKS・W合格率）ハブ 👉 https://www.crossadmit.com/study-in-korea?lang=ja\n\n#韓国留学 #韓国留学費用 #ソウル大学 #延世大学 #高麗大学 #成均館大学 #GKS奨学金 #TOPIK #韓国大学 #CrossAdmit #shorts",
      tags: [
        "韓国留学",
        "韓国留学費用",
        "ソウル大学",
        "延世大学",
        "高麗大学",
        "成均館大学",
        "GKS奨学金",
        "TOPIK",
        "韓国大学",
        "CrossAdmit",
        "shorts",
      ],
      pinnedComment:
        "📚 日本円対応・韓国留学1年費用計算機＋2026スターターPDF無料保存 👉 https://www.crossadmit.com/guides\nあなたの志望する韓国の大学はどこですか？コメントで教えてください！👇",
    },
    instagram: {
      caption:
        "2026年 韓国留学1年間でリアルにいくらかかる？🇰🇷💰\n\n韓国トップ名門校の年間学費比較：\n🏫 延世大学：約103万円/年\n🏫 高麗大学：約96万円/年\n🏫 成均館大学：約91万円/年\n🏫 ソウル大学（国立）：約56万円/年（ほぼ半額！）\n\n🏆 さらにTOPIK 4〜6級で学費30〜100%免除、GKS韓国政府奨学金なら学費全額＋航空券＋生活費支給！\n\n日本円・ウォン自動換算の「韓国留学1年費用計算機」＋「2026韓国留学スターターPDF」は無料 👉 crossadmit.com/guides (プロフィールリンク)\n\n#韓国留学 #韓国留学費用 #ソウル大学 #延世大学 #高麗大学 #成均館大学 #GKS奨学金 #TOPIK #韓国大学 #CrossAdmit #reels",
    },
  },
];

function escXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function clamp(v: number, lo = 0, hi = 1): number {
  return Math.max(lo, Math.min(hi, v));
}

function easeOutCubic(t: number): number {
  const x = clamp(t);
  return 1 - Math.pow(1 - x, 3);
}

function easeOutBack(t: number): number {
  const x = clamp(t);
  const c1 = 1.4;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function charUnits(ch: string): number {
  const code = ch.codePointAt(0) || 0;
  return code > 0x2e80 ? 2 : 1;
}

function wrapTextSmart(text: string, maxUnits: number, isZh: boolean): string[] {
  if (!isZh) {
    const words = text.trim().split(/\s+/);
    const lines: string[] = [];
    let cur = "";
    let curUnits = 0;
    for (const w of words) {
      const wUnits = [...w].reduce((acc, c) => acc + charUnits(c), 0);
      if (cur && curUnits + 1 + wUnits > maxUnits) {
        lines.push(cur);
        cur = w;
        curUnits = wUnits;
      } else {
        cur = cur ? `${cur} ${w}` : w;
        curUnits = curUnits ? curUnits + 1 + wUnits : wUnits;
      }
    }
    if (cur) lines.push(cur);
    return lines.slice(0, 3);
  }
  // CJK-aware wrapping so Chinese lines never overflow horizontally
  const chars = [...text.trim()];
  const lines: string[] = [];
  let cur = "";
  let curUnits = 0;
  for (const ch of chars) {
    const u = charUnits(ch);
    if (curUnits + u > maxUnits && cur) {
      lines.push(cur.trim());
      cur = ch;
      curUnits = u;
    } else {
      cur += ch;
      curUnits += u;
    }
  }
  if (cur.trim()) lines.push(cur.trim());
  return lines.slice(0, 3);
}

function probeDurationSec(filePath: string): number {
  const out = execFileSync(
    "ffprobe",
    [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "default=noprint_wrappers=1:nokey=1",
      filePath,
    ],
    { encoding: "utf-8" }
  ).trim();
  return Math.max(0.5, parseFloat(out) || 3.5);
}

function synthesizeEdgeTts(text: string, voice: string, rate: string, outMp3: string): number {
  const edgeTts = "C:\\Users\\p\\AppData\\Local\\Programs\\Python\\Python312\\Scripts\\edge-tts.exe";
  const fallbacks: Record<string, string> = {
    "vi-VN-NamMinhNeural": "vi-VN-HoaiMyNeural",
    "ja-JP-KeitaNeural": "ja-JP-NanamiNeural",
  };
  let lastErr: unknown;
  for (let attempt = 0; attempt < 4; attempt++) {
    const v = attempt >= 2 && fallbacks[voice] ? fallbacks[voice] : voice;
    try {
      execFileSync(
        edgeTts,
        ["--voice", v, `--rate=${rate}`, "--text", text, "--write-media", outMp3],
        { stdio: "pipe" }
      );
      return probeDurationSec(outMp3);
    } catch (err) {
      lastErr = err;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1500);
    }
  }
  throw lastErr;
}

const UNI_LOGO_MAP: Record<string, { file?: string; color: string; short: string }> = (() => {
  const out: Record<string, { file?: string; color: string; short: string }> = {};
  try {
    const unis = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "data", "universities.json"), "utf8")
    ) as Array<{ slug: string; logoUrl?: string; color?: string; shortName?: string }>;
    for (const u of unis) {
      out[u.slug] = {
        file: u.logoUrl ? path.join(process.cwd(), "public", u.logoUrl.replace(/^\//, "")) : undefined,
        color: u.color || "#18181B",
        short: (u.shortName || u.slug.toUpperCase()).slice(0, 4),
      };
    }
  } catch {}
  return out;
})();

async function loadLogo(slug: string): Promise<string | null> {
  const candidates = [
    UNI_LOGO_MAP[slug]?.file,
    path.join(process.cwd(), "public", "logos", `${slug}.png`),
    path.join(process.cwd(), "public", "logos", `${slug}.svg`),
    path.join(process.cwd(), "public", "logos", `${slug}.jpg`),
    path.join(process.cwd(), "public", "logos", `${slug}.webp`),
  ].filter((x): x is string => Boolean(x));

  for (const p of candidates) {
    if (!fs.existsSync(p)) continue;
    try {
      const buf = await sharp(p, { failOn: "none" })
        .resize(120, 120, { fit: "contain", background: { r: 255, g: 255, b: 255, alpha: 0 } })
        .png()
        .toBuffer();
      return `data:image/png;base64,${buf.toString("base64")}`;
    } catch {}
  }
  return null;
}

function buildFrameSvg(
  cfg: StudyKoreaVideoConfig,
  tSec: number,
  actBounds: [number, number, number, number, number],
  logos: Record<string, string | null>
): string {
  const [t0, t1, t2, t3, totalDur] = actBounds;
  const f = cfg.fontStack;
  const actIdx = tSec < t1 ? 0 : tSec < t2 ? 1 : tSec < t3 ? 2 : 3;
  const progressPct = clamp(tSec / totalDur) * 100;
  const isZh = cfg.lang === "zh" || cfg.lang === "ja";

  const topChrome = `
    <rect x="0" y="0" width="${W}" height="12" fill="#27272A"/>
    <rect x="0" y="0" width="${(W * progressPct) / 100}" height="12" fill="#FDE047"/>
    <rect x="64" y="72" width="240" height="58" rx="14" fill="#FDE047" stroke="#09090B" stroke-width="4"/>
    <text x="184" y="112" text-anchor="middle" font-family="${f}" font-size="30" font-weight="900" fill="#09090B">CROSSADMIT</text>
    <rect x="324" y="72" width="692" height="58" rx="14" fill="#18181B" stroke="#3F3F46" stroke-width="3"/>
    <text x="670" y="111" text-anchor="middle" font-family="${f}" font-size="25" font-weight="900" fill="#FDE047">${escXml(cfg.badgeTop)}</text>
  `;

  // Auto-sizing subtitle pill (CJK-safe!)
  const subLines = wrapTextSmart(cfg.subtitles[actIdx], isZh ? 40 : 38, isZh);
  const subBoxH = subLines.length === 1 ? 104 : subLines.length === 2 ? 156 : 208;
  const subBoxY = subLines.length === 3 ? 1564 : 1596;
  const subSvg = `
    <rect x="64" y="${subBoxY}" width="952" height="${subBoxH}" rx="26" fill="#09090B" fill-opacity="0.93" stroke="#FDE047" stroke-width="4"/>
    ${subLines
      .map(
        (ln, i) =>
          `<text x="540" y="${subBoxY + (subLines.length === 1 ? 65 : 60 + i * 52)}" text-anchor="middle" font-family="${f}" font-size="32" font-weight="900" fill="#FFFFFF">${escXml(ln)}</text>`
      )
      .join("")}
  `;

  let bodySvg = "";

  if (actIdx === 0) {
    // ACT 1: 2026 STUDY IN KOREA COST BREAKDOWN HOOK
    const p = easeOutBack(clamp((tSec - t0) / 0.65));
    const scanPct = Math.round(clamp((tSec - t0) / Math.max(1.5, t1 - t0)) * 100);
    const titleLines = wrapTextSmart(cfg.act1Title, isZh ? 24 : 24, isZh);
    bodySvg = `
      <g transform="translate(0, ${((1 - p) * 30).toFixed(1)})">
        <rect x="64" y="196" width="952" height="1280" rx="38" fill="#FFFFFF" stroke="#09090B" stroke-width="6"/>
        <rect x="108" y="246" width="590" height="52" rx="14" fill="#09090B"/>
        <text x="403" y="281" text-anchor="middle" font-family="${f}" font-size="23" font-weight="900" fill="#A3E635">${escXml(cfg.act1Tag)}</text>

        ${titleLines
          .map(
            (ln, i) =>
              `<text x="108" y="${388 + i * 74}" font-family="${f}" font-size="54" font-weight="900" fill="#09090B">${escXml(ln)}</text>`
          )
          .join("")}

        <!-- 2 Side-by-Side Cost Cards -->
        <rect x="108" y="568" width="415" height="196" rx="26" fill="#FAFAF9" stroke="#18181B" stroke-width="5"/>
        <text x="144" y="626" font-family="${f}" font-size="26" font-weight="800" fill="#71717A">${escXml(cfg.box1Label)}</text>
        <text x="144" y="716" font-family="${f}" font-size="48" font-weight="900" fill="#09090B">${escXml(cfg.box1Val)}</text>

        <rect x="557" y="568" width="415" height="196" rx="26" fill="#FAFAF9" stroke="#18181B" stroke-width="5"/>
        <text x="593" y="626" font-family="${f}" font-size="26" font-weight="800" fill="#71717A">${escXml(cfg.box2Label)}</text>
        <text x="593" y="716" font-family="${f}" font-size="44" font-weight="900" fill="#2563EB">${escXml(cfg.box2Val)}</text>

        <!-- Total 1-Year Estimate Box -->
        <rect x="108" y="796" width="864" height="178" rx="26" fill="#FEF9C3" stroke="#18181B" stroke-width="5"/>
        <text x="144" y="854" font-family="${f}" font-size="26" font-weight="800" fill="#52525B">${escXml(cfg.box3Label)}</text>
        <text x="144" y="936" font-family="${f}" font-size="52" font-weight="900" fill="#09090B">💰 ${escXml(cfg.box3Val)}</text>

        <!-- Animated Budget Scanner Bar -->
        <rect x="108" y="1028" width="864" height="114" rx="26" fill="#18181B"/>
        <rect x="108" y="1028" width="${Math.max(120, Math.round((864 * scanPct) / 100))}" height="114" rx="26" fill="#A3E635"/>
        <text x="540" y="1099" text-anchor="middle" font-family="${f}" font-size="35" font-weight="900" fill="${scanPct > 55 ? "#09090B" : "#FDE047"}">🧮 CALCULATING 2026... ${scanPct}%</text>

        <text x="540" y="1224" text-anchor="middle" font-family="${f}" font-size="29" font-weight="800" fill="#52525B">${escXml(cfg.scanStatus)}</text>
        <text x="540" y="1316" text-anchor="middle" font-family="${f}" font-size="38" font-weight="900" fill="#DC2626">${escXml(cfg.hookBottom)}</text>
      </g>
    `;
  } else if (actIdx === 1) {
    // ACT 2: REAL KOREAN UNIVERSITY TUITION BAR COMPARISON WITH REAL CRESTS
    const revealEase = easeOutCubic(clamp((tSec - t1) / 1.3));
    const titleLines = wrapTextSmart(cfg.act2Title, isZh ? 28 : 30, isZh);
    bodySvg = `
      <rect x="64" y="196" width="952" height="1280" rx="38" fill="#FFFFFF" stroke="#18181B" stroke-width="8"/>
      <rect x="108" y="246" width="580" height="54" rx="14" fill="#18181B"/>
      <text x="398" y="282" text-anchor="middle" font-family="${f}" font-size="25" font-weight="900" fill="#FDE047">${escXml(cfg.act2Tag)}</text>

      ${titleLines
        .map(
          (ln, i) =>
            `<text x="108" y="${378 + i * 64}" font-family="${f}" font-size="46" font-weight="900" fill="#09090B">${escXml(ln)}</text>`
        )
        .join("")}

      ${cfg.uniBars
        .map((bar, idx) => {
          const y = 490 + idx * 198;
          const barW = Math.max(180, Math.round(740 * (bar.pct / 100) * revealEase));
          const logoUri = logos[bar.logoKey];
          const isBest = idx === 3;
          return `
            <g transform="translate(108, ${y})">
              <circle cx="48" cy="54" r="46" fill="#FFFFFF" stroke="${isBest ? "#059669" : "#E4E4E7"}" stroke-width="${isBest ? 5 : 3}"/>
              ${logoUri ? `<image href="${logoUri}" x="12" y="18" width="72" height="72" preserveAspectRatio="xMidYMid meet"/>` : `<text x="48" y="66" text-anchor="middle" font-family="${f}" font-size="26" font-weight="900" fill="#09090B">#${idx + 1}</text>`}
              <text x="116" y="44" font-family="${f}" font-size="36" font-weight="900" fill="${isBest ? "#047857" : "#09090B"}">${escXml(bar.name)}</text>
              <rect x="116" y="66" width="748" height="72" rx="16" fill="#F4F4F5" stroke="#D4D4D8" stroke-width="3"/>
              <rect x="116" y="66" width="${barW}" height="72" rx="16" fill="${isBest ? "#059669" : bar.color}"/>
              <text x="${116 + Math.max(150, barW - 22)}" y="114" text-anchor="end" font-family="${f}" font-size="32" font-weight="900" fill="#FFFFFF">${escXml(bar.costLabel)}</text>
            </g>
          `;
        })
        .join("")}

      <rect x="108" y="1312" width="864" height="110" rx="22" fill="#ECFDF5" stroke="#059669" stroke-width="4"/>
      <text x="540" y="1378" text-anchor="middle" font-family="${f}" font-size="29" font-weight="900" fill="#065F46">${escXml(cfg.act2Note)}</text>
    `;
  } else if (actIdx === 2) {
    // ACT 3: TOPIK & GKS SCHOLARSHIP HACKS + FREE HUB CARD
    const p1 = easeOutCubic(clamp((tSec - t2) / 0.55));
    const p2 = easeOutBack(clamp((tSec - t2 - 1.0) / 0.55));
    bodySvg = `
      <rect x="64" y="196" width="952" height="1280" rx="38" fill="#FFFFFF" stroke="#059669" stroke-width="8"/>
      <rect x="108" y="244" width="600" height="54" rx="14" fill="#059669"/>
      <text x="408" y="280" text-anchor="middle" font-family="${f}" font-size="25" font-weight="900" fill="#FFFFFF">${escXml(cfg.act3Tag)}</text>
      <text x="108" y="376" font-family="${f}" font-size="46" font-weight="900" fill="#09090B">${escXml(cfg.act3Title)}</text>

      <!-- 2x2 Scholarship & Work Grid -->
      <g opacity="${p1.toFixed(2)}">
        ${cfg.hacks
          .map((h, idx) => {
            const col = idx % 2;
            const row = Math.floor(idx / 2);
            const x = 108 + col * 444;
            const y = 424 + row * 184;
            return `
              <rect x="${x}" y="${y}" width="420" height="162" rx="24" fill="#ECFDF5" stroke="#10B981" stroke-width="4"/>
              <rect x="${x + 22}" y="${y + 20}" width="210" height="38" rx="10" fill="#059669"/>
              <text x="${x + 127}" y="${y + 46}" text-anchor="middle" font-family="${f}" font-size="21" font-weight="900" fill="#FFFFFF">${escXml(h.badge)}</text>
              <text x="${x + 22}" y="${y + 100}" font-family="${f}" font-size="31" font-weight="900" fill="#064E3B">${escXml(h.title)}</text>
              <text x="${x + 22}" y="${y + 138}" font-family="${f}" font-size="22" font-weight="700" fill="#047857">${escXml(h.sub)}</text>
            `;
          })
          .join("")}
      </g>

      <!-- Free Guides + Calculator + PDF Resource Library Card -->
      <g opacity="${clamp(p2).toFixed(2)}" transform="translate(0, ${((1 - clamp(p2)) * 45).toFixed(1)})">
        <rect x="108" y="834" width="864" height="576" rx="34" fill="#18181B" stroke="#FDE047" stroke-width="6"/>
        <rect x="150" y="882" width="440" height="58" rx="14" fill="#FDE047"/>
        <text x="370" y="921" text-anchor="middle" font-family="${f}" font-size="26" font-weight="900" fill="#09090B">📚 ${escXml(cfg.hubBadge)}</text>

        <text x="150" y="1028" font-family="${f}" font-size="44" font-weight="900" fill="#FFFFFF">${escXml(cfg.hubTitle)}</text>

        <rect x="150" y="1088" width="246" height="82" rx="16" fill="#059669"/>
        <text x="273" y="1138" text-anchor="middle" font-family="${f}" font-size="23" font-weight="900" fill="#FFFFFF">🧮 ${escXml(cfg.hubFeatures[0])}</text>

        <rect x="416" y="1088" width="246" height="82" rx="16" fill="#2563EB"/>
        <text x="539" y="1138" text-anchor="middle" font-family="${f}" font-size="23" font-weight="900" fill="#FFFFFF">✅ ${escXml(cfg.hubFeatures[1])}</text>

        <rect x="682" y="1088" width="246" height="82" rx="16" fill="#D97706"/>
        <text x="805" y="1138" text-anchor="middle" font-family="${f}" font-size="23" font-weight="900" fill="#FFFFFF">📄 ${escXml(cfg.hubFeatures[2])}</text>

        <rect x="150" y="1216" width="778" height="128" rx="22" fill="#27272A" stroke="#A3E635" stroke-width="3"/>
        <text x="539" y="1290" text-anchor="middle" font-family="${f}" font-size="26" font-weight="900" fill="#A3E635">${escXml(cfg.hubFooter)}</text>
      </g>
    `;
  } else {
    // ACT 4: HIGH-CONVERSION YELLOW CTA CARD
    const pop = easeOutBack(clamp((tSec - t3) / 0.55));
    bodySvg = `
      <rect x="64" y="220" width="952" height="1220" rx="40" fill="#FDE047" stroke="#09090B" stroke-width="8"/>
      <g transform="translate(540, 440) scale(${(0.84 + 0.16 * pop).toFixed(3)})">
        <circle cx="0" cy="0" r="126" fill="#09090B"/>
        <text x="0" y="24" text-anchor="middle" font-family="${f}" font-size="78" font-weight="900" fill="#A3E635">${escXml(cfg.ctaBigNum)}</text>
      </g>

      <text x="540" y="688" text-anchor="middle" font-family="${f}" font-size="56" font-weight="900" fill="#09090B">${escXml(cfg.ctaHeadline1)}</text>
      <text x="540" y="778" text-anchor="middle" font-family="${f}" font-size="48" font-weight="900" fill="#18181B">${escXml(cfg.ctaHeadline2)}</text>

      <rect x="140" y="852" width="800" height="94" rx="22" fill="#FFFFFF" stroke="#09090B" stroke-width="5"/>
      <text x="540" y="912" text-anchor="middle" font-family="${f}" font-size="35" font-weight="900" fill="#DC2626">${escXml(cfg.ctaSub)}</text>

      <rect x="130" y="1018" width="820" height="184" rx="28" fill="#09090B"/>
      <text x="540" y="1088" text-anchor="middle" font-family="${f}" font-size="27" font-weight="800" fill="#A1A1AA">COST CALCULATOR · D-DAY CHECKLIST · FREE 2026 PDF</text>
      <text x="540" y="1158" text-anchor="middle" font-family="${f}" font-size="46" font-weight="900" fill="#A3E635">${escXml(cfg.ctaUrl)}</text>

      <text x="540" y="1312" text-anchor="middle" font-family="${f}" font-size="28" font-weight="900" fill="#09090B">${escXml(cfg.ctaBottomLine)}</text>
    `;
  }

  const footer = `
    <text x="540" y="1862" text-anchor="middle" font-family="${f}" font-size="26" font-weight="800" fill="#71717A">CROSSADMIT.COM/GUIDES · STUDY IN KOREA 2026 HUB</text>
  `;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <rect x="0" y="0" width="${W}" height="${H}" fill="#09090B"/>
    ${topChrome}
    ${bodySvg}
    ${subSvg}
    ${footer}
  </svg>`;
}

async function renderOne(cfg: StudyKoreaVideoConfig) {
  const outDir = path.join(process.cwd(), "out", "social", "dub");
  fs.mkdirSync(outDir, { recursive: true });
  const tmpDir = path.join(os.tmpdir(), `ca-korea-guide-${cfg.id}-${Date.now()}`);
  fs.mkdirSync(tmpDir, { recursive: true });

  console.log(`\n=== Rendering Study-in-Korea Guide Short [${cfg.id}] (${cfg.voice}) ===`);

  const segPaths: string[] = [];
  const segDurs: number[] = [];
  for (let i = 0; i < 4; i++) {
    const p = path.join(tmpDir, `seg_${i}.mp3`);
    const dur = synthesizeEdgeTts(cfg.narration[i], cfg.voice, cfg.rate, p);
    segPaths.push(p);
    segDurs.push(dur + 0.25);
  }

  const voiceWav = path.join(tmpDir, "voice.wav");
  const filterParts: string[] = [];
  const concatInputs: string[] = [];
  for (let i = 0; i < 4; i++) {
    filterParts.push(`[${i}:a]aresample=44100,aformat=channel_layouts=stereo,apad=pad_dur=0.25[a${i}]`);
    concatInputs.push(`[a${i}]`);
  }
  execFileSync(
    "ffmpeg",
    [
      "-y",
      ...segPaths.flatMap((p) => ["-i", p]),
      "-filter_complex",
      `${filterParts.join(";")};${concatInputs.join("")}concat=n=4:v=0:a=1[vout]`,
      "-map",
      "[vout]",
      voiceWav,
    ],
    { stdio: "pipe" }
  );

  const totalDur = probeDurationSec(voiceWav) + 0.35;
  const t1 = segDurs[0];
  const t2 = t1 + segDurs[1];
  const t3 = t2 + segDurs[2];
  const actBounds: [number, number, number, number, number] = [0, t1, t2, t3, totalDur];
  const totalFrames = Math.ceil(totalDur * FPS);

  console.log(`  Voiceover ready: ${totalDur.toFixed(1)}s (${totalFrames} frames)`);

  const logoKeys = ["snu", "yonsei", "korea", "skku"];
  const logos: Record<string, string | null> = {};
  await Promise.all(
    logoKeys.map(async (k) => {
      logos[k] = await loadLogo(k);
    })
  );

  const frameDir = path.join(tmpDir, "frames");
  fs.mkdirSync(frameDir, { recursive: true });
  const CONCURRENCY = 14;
  for (let i = 0; i < totalFrames; i += CONCURRENCY) {
    const batch: Promise<void>[] = [];
    for (let j = i; j < Math.min(i + CONCURRENCY, totalFrames); j++) {
      const idx = j;
      const svg = buildFrameSvg(cfg, idx / FPS, actBounds, logos);
      const outPng = path.join(frameDir, `frame_${String(idx).padStart(5, "0")}.png`);
      batch.push(
        sharp(Buffer.from(svg))
          .png({ compressionLevel: 2 })
          .toFile(outPng)
          .then(() => undefined)
      );
    }
    await Promise.all(batch);
  }

  const mp4Path = path.join(outDir, `${cfg.id}.mp4`);
  const chimeT = (t1 + 0.15).toFixed(2);
  const bgExpr =
    `0.026*(sin(2*PI*110*t)*(0.5+0.5*sin(2*PI*2.2*t))+0.5*sin(2*PI*220*t)+0.35*sin(2*PI*330*t))*min(1,t/0.5)*min(1,(${totalDur.toFixed(2)}-t)/0.6)` +
    `+0.09*sin(2*PI*740*(t-${chimeT}))*exp(-7*max(0,t-${chimeT}))*between(t,${chimeT},${(Number(chimeT) + 0.5).toFixed(2)})`;

  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-framerate",
      String(FPS),
      "-i",
      path.join(frameDir, "frame_%05d.png"),
      "-i",
      voiceWav,
      "-f",
      "lavfi",
      "-i",
      `aevalsrc='${bgExpr}':s=44100:d=${totalDur.toFixed(2)}`,
      "-filter_complex",
      "[1:a]volume=1.35[vo];[2:a]volume=0.85[bg];[vo][bg]amix=inputs=2:duration=first:dropout_transition=1,loudnorm=I=-15:TP=-1.5[aout]",
      "-map",
      "0:v:0",
      "-map",
      "[aout]",
      "-c:v",
      "libx264",
      "-preset",
      "medium",
      "-crf",
      "20",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-b:a",
      "192k",
      "-movflags",
      "+faststart",
      "-shortest",
      mp4Path,
    ],
    { stdio: "pipe" }
  );

  const metaPath = path.join(outDir, `${cfg.id}.json`);
  fs.writeFileSync(
    metaPath,
    JSON.stringify(
      {
        id: cfg.id,
        lang: cfg.lang,
        voice: cfg.voice,
        durationSec: Number(totalDur.toFixed(2)),
        mp4Path,
        youtube: cfg.youtube,
        instagram: cfg.instagram,
      },
      null,
      2
    ),
    "utf-8"
  );

  // Save Act 2 + Act 3 previews so we can visually inspect both logo bars & scholarship hub card!
  const previewAct2 = path.join(frameDir, `frame_${String(Math.min(totalFrames - 1, Math.floor((t1 + 1.8) * FPS))).padStart(5, "0")}.png`);
  const previewAct3 = path.join(frameDir, `frame_${String(Math.min(totalFrames - 1, Math.floor((t2 + 1.6) * FPS))).padStart(5, "0")}.png`);
  if (fs.existsSync(previewAct2)) {
    fs.copyFileSync(previewAct2, path.join(outDir, `${cfg.id}-preview-act2.png`));
  }
  if (fs.existsSync(previewAct3)) {
    fs.copyFileSync(previewAct3, path.join(outDir, `${cfg.id}-preview.png`));
  }

  fs.rmSync(tmpDir, { recursive: true, force: true });
  console.log(`  DONE -> ${mp4Path} (${(fs.statSync(mp4Path).size / 1024 / 1024).toFixed(2)} MB)`);
}

async function main() {
  const onlyArg = process.argv.find((a) => a.startsWith("--only="))?.split("=")[1];
  const allow = onlyArg ? new Set(onlyArg.split(",").map((s) => s.trim())) : null;
  for (const cfg of CONFIGS) {
    if (allow && !allow.has(cfg.lang) && !allow.has(cfg.id)) continue;
    await renderOne(cfg);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
