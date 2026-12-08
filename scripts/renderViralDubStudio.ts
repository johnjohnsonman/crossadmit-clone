import fs from "fs";
import path from "path";
import os from "os";
import { execFileSync } from "child_process";
import sharp from "sharp";

/**
 * CrossAdmit Next-Gen Viral Voice-Dubbed VS Debate Studio (JA / KO / PT / ES)
 *
 * Upgrades our winning Harvard vs Stanford format (1,627 IG views / 17 likes / 8 saves) with:
 *  - Native Neural Voice Actor Dubbing via `edge-tts` (ja-JP-KeitaNeural, ko-KR-InJoonNeural, pt-BR-AntonioNeural, es-MX-JorgeNeural)
 *  - Dynamic 24fps 1080x1920 High-Contrast Swiss/Dark Motion Graphics with real university emblems
 *  - Exact voiceover-synced 4-act pacing (0s Shock Hook -> Live Counting Bar-Race -> Spicy 2-Side Debate -> Comment War CTA)
 *  - Synced viral subtitle pills + mastered audio mix (clear voice + subtle rhythmic pulse bed + reveal chime)
 *  - Outputs MP4 + JSON metadata ready for uploadYoutubeShort.ts & uploadInstagramMedia.ts
 */

const W = 1080;
const H = 1920;
const FPS = 24;

interface DubMatchupSpec {
  id: string;
  lang: "ja" | "ko" | "pt" | "es";
  voice: string;
  rate: string;
  fontStack: string;
  badgeTop: string;
  left: {
    slug: string;
    name: string;
    short: string;
    color: string;
    logoFile?: string;
    pct: number;
    perkTitle: string;
    perkDetail: string;
  };
  right: {
    slug: string;
    name: string;
    short: string;
    color: string;
    logoFile?: string;
    pct: number;
    perkTitle: string;
    perkDetail: string;
  };
  sampleLabel: string;
  hookTop: string;
  hookBottom: string;
  revealHeadline: string;
  debateTitle: string;
  ctaQuestion: string;
  ctaSub: string;
  siteUrl: string;
  // 4 narration segments synced to the 4 visual acts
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

const SPECS: DubMatchupSpec[] = [
  // 1. JAPAN (Japanese Voice Actor Dubbing: ja-JP-KeitaNeural)
  {
    id: "utokyo-vs-kyoto-dub-ja",
    lang: "ja",
    voice: "ja-JP-KeitaNeural",
    rate: "+10%",
    fontStack: "Yu Gothic, Malgun Gothic, Segoe UI, sans-serif",
    badgeTop: "🔥 日本頂点ガチ対決 · CROSS-ADMIT",
    left: {
      slug: "utokyo",
      name: "東京大学",
      short: "東大",
      color: "#2563EB",
      logoFile: "public/logos/utokyo.png",
      pct: 61,
      perkTitle: "東京・官僚・外資金融の絶対王者",
      perkDetail: "首都圏インターン＆進振り制度が圧倒的",
    },
    right: {
      slug: "kyoto",
      name: "京都大学",
      short: "京大",
      color: "#D97706",
      logoFile: "public/logos/kyoto.png",
      pct: 39,
      perkTitle: "ノーベル賞＆自由な研究の聖地",
      perkDetail: "基礎研究志望層では48%まで肉薄！",
    },
    sampleLabel: "CrossAdmit 進学選好データ (n=284)",
    hookTop: "東大 vs 京大",
    hookBottom: "両方受かったら、リアルにどっち行く？",
    revealHeadline: "東大 61% vs 京大 39% — でも理系研究は激戦！",
    debateTitle: "合格者が本音で選んだ決定打",
    ctaQuestion: "あなたなら 東大？ 京大？",
    ctaSub: "コメント欄でガチ投票して！👇",
    siteUrl: "crossadmit.com/vs/utokyo-vs-kyoto?lang=ja",
    narration: [
      "東大と京大、もし両方合格したら、あなたはどっちを選びますか？",
      "クロスアドミットの実データ結果を発表します。東京大学が61パーセント、京都大学が39パーセントで東大の勝利！",
      "決め手は真っ二つ。東大派は東京のインターンと外資就職の強さ。一方、京大派は自由な学風とノーベル賞レベルの基礎研究で、理系志望に限ると48パーセントまで迫ります！",
      "就職の東大か、研究と自由の京大か。あなたならどっち？コメント欄で教えてください！",
    ],
    subtitles: [
      "東大 vs 京大、両方受かったらどっち行く？🔥",
      "実データ結果：東京大学 61% vs 京都大学 39%！",
      "東京キャリアの東大 vs ノーベル賞・基礎研究の京大(48%肉薄)",
      "あなたなら 東大？京大？コメントで投票！👇",
    ],
    youtube: {
      title: "東大 vs 京大 — 両方合格したら61%が選ぶのはどっち？リアル進学データ公開！ #Shorts",
      description:
        "東京大学 vs 京都大学、もし両方受かったら学生は本当にどちらを選ぶのか？\nCrossAdmitのリアル進学選好データ（基礎研究では京大48%まで肉薄！）を徹底比較。\n\n📊 詳細データ・口コミを見る: https://www.crossadmit.com/vs/utokyo-vs-kyoto?lang=ja\n🌏 日本の大学比較一覧: https://www.crossadmit.com/?region=JP&lang=ja\n\n#東大 #京大 #東京大学 #京都大学 #大学受験 #学歴 #CrossAdmit #Shorts",
      tags: ["東大", "京大", "東京大学", "京都大学", "大学受験", "受験", "W合格", "CrossAdmit", "Shorts"],
      pinnedComment: "あなたなら就職・東京の東大？それとも自由・研究の京大？本音をコメントで教えてください！📊 全データはこちら 👉 https://www.crossadmit.com/vs/utokyo-vs-kyoto?lang=ja",
    },
    instagram: {
      caption:
        "東大 vs 京大 🔥 もし両方受かったら、本当に選ぶのはどっち？\n\nCrossAdmit 進学選好データでは\n🔵 東京大学 61% vs 🟡 京都大学 39%\nただし「基礎研究・理学系」に限ると京大が48%まで大接戦！\n\n東京インターン・外資就職の東大か、自由な学風とノーベル賞研究の京大か。\nあなたならどっち？コメントで教えて👇\n\n🔗 詳細データ: crossadmit.com/vs/utokyo-vs-kyoto?lang=ja\n\n#東大 #京大 #東京大学 #京都大学 #大学受験 #受験生 #高校3年生 #大学比較 #CrossAdmit #reels",
    },
  },

  // 2. KOREA (Korean Voice Actor Dubbing: ko-KR-InJoonNeural)
  {
    id: "skku-vs-hanyang-dub-ko",
    lang: "ko",
    voice: "ko-KR-InJoonNeural",
    rate: "+10%",
    fontStack: "Malgun Gothic, Segoe UI, sans-serif",
    badgeTop: "🔥 서성한 자존심 대전 · 실측 CROSS-ADMIT",
    left: {
      slug: "skku",
      name: "성균관대학교",
      short: "성균관대",
      color: "#15803D",
      logoFile: "public/logos/skku.png",
      pct: 46,
      perkTitle: "삼성 재단 + 글로벌 QS 랭킹 파워",
      perkDetail: "반도체·글로벌경영·의대 시너지 압도적",
    },
    right: {
      slug: "hanyang",
      name: "한양대학교",
      short: "한양대",
      color: "#1D4ED8",
      logoFile: "public/logos/hanyang.jpg",
      pct: 54,
      perkTitle: "서울 왕십리 공대·실무 취업 깡패",
      perkDetail: "서울 단일 캠퍼스 + 대기업 공대 아웃풋 최강",
    },
    sampleLabel: "CrossAdmit 실제 동시합격 실측 (n=13)",
    hookTop: "성균관대 vs 한양대",
    hookBottom: "둘 다 붙으면 의외로 여기가 이긴다?!",
    revealHeadline: "한양대 54% vs 성균관대 46% — 초접전 반전!",
    debateTitle: "둘 다 붙은 합격생들의 진짜 속마음",
    ctaQuestion: "성대 vs 한양대, 당신의 선택은?",
    ctaSub: "댓글로 이유까지 한 줄 투표! 👇",
    siteUrl: "crossadmit.com/vs/skku-vs-hanyang",
    narration: [
      "삼성의 성균관대, 공대의 한양대! 둘 다 붙으면 대체 어디를 더 많이 갈까요?",
      "실제 크로스어드밋 동시합격 데이터를 까봤습니다. 결과는 충격적인 초접전! 한양대 54퍼센트, 성균관대 46퍼센트로 한양대가 근소하게 앞섰습니다!",
      "이유가 진짜 갈립니다. 한양대는 서울 왕십리 단일 캠퍼스에 공대 실무 취업 아웃풋이 미쳤고, 성균관대는 삼성 재단 지원과 글로벌 랭킹, 반도체 계약학과가 막강하죠.",
      "수원 이공계냐, 서울 왕십리냐! 둘 다 합격하면 성대? 한양대? 댓글로 바로 투표해 주세요!",
    ],
    subtitles: [
      "삼성의 성대 vs 공대의 한양대, 둘 다 붙으면 어디 갈까?🔥",
      "실측 결과 반전! 한양대 54% vs 성균관대 46% 초접전!",
      "서울 왕십리 실무 깡패 한양대 vs 삼성·글로벌 랭킹 성균관대",
      "둘 다 붙으면 성대 vs 한양대? 댓글로 투표해줘! 👇",
    ],
    youtube: {
      title: "성균관대 vs 한양대 — 둘 다 붙으면 의외로 54%가 여기 간다?! 실제 동시합격 결과 #Shorts",
      description:
        "삼성의 성균관대학교 vs 공대 실무 최강 한양대학교! 둘 다 합격한 수험생들은 실제로 어디에 최종 등록했을까요?\nCrossAdmit 실측 동시합격 데이터(한양대 54% vs 성균관대 46%)와 실제 합격자 선택 사유를 확인하세요!\n\n📊 실시간 비교 & 합격 스펙 로우데이터: https://www.crossadmit.com/vs/skku-vs-hanyang\n✍️ 내 복수합격 기록 남기기: https://www.crossadmit.com/crossadmit/register\n\n#성균관대 #한양대 #서성한 #대학입시 #수시 #정시 #복수합격 #CrossAdmit #Shorts",
      tags: ["성균관대", "한양대", "성균관대학교", "한양대학교", "서성한", "입시", "대학비교", "복수합격", "CrossAdmit", "Shorts"],
      pinnedComment: "삼성의 성대(46%) vs 서울 왕십리 한양대(54%)! 여러분이라면 어디에 등록하시겠어요? 댓글로 투표해 주세요 👇 📊 실시간 통계: https://www.crossadmit.com/vs/skku-vs-hanyang",
    },
    instagram: {
      caption:
        "삼성의 성균관대 vs 공대의 한양대 🔥 둘 다 붙으면 실제로 어디 갈까?\n\nCrossAdmit 실제 동시합격 데이터 결과:\n🔵 한양대학교 54% vs 🟢 성균관대학교 46% (초접전!)\n\n• 한양대 선택 이유: 서울 왕십리 단일 캠퍼스 + 공대·취업 실무 깡패\n• 성균관대 선택 이유: 삼성 재단 + 글로벌 QS 랭킹 + 반도체·글경 파워\n\n둘 다 합격증 쥐고 있다면 당신의 선택은? 댓글로 투표해 주세요 👇\n\n🔗 상세 스펙 & 비교: crossadmit.com/vs/skku-vs-hanyang\n\n#성균관대 #한양대 #서성한 #대입 #수능 #수시 #정시 #고3 #재수생 #대학서열 #CrossAdmit #릴스",
    },
  },

  // 3. LATIN AMERICA #1 — BRAZIL (Brazilian Portuguese Voice Actor: pt-BR-AntonioNeural)
  {
    id: "usp-vs-unicamp-dub-pt",
    lang: "pt",
    voice: "pt-BR-AntonioNeural",
    rate: "+10%",
    fontStack: "Segoe UI, Arial, sans-serif",
    badgeTop: "🔥 O CLÁSSICO DO BRASIL · CROSS-ADMIT",
    left: {
      slug: "usp",
      name: "USP (São Paulo)",
      short: "USP",
      color: "#005DAA",
      pct: 75,
      perkTitle: "Faria Lima, Poli-USP & Maior Rede do Brasil",
      perkDetail: "Estágios em big tech, bancos e duplo diploma na Europa",
    },
    right: {
      slug: "unicamp",
      name: "UNICAMP",
      short: "UNICAMP",
      color: "#CC0000",
      logoFile: "public/logos/unicamp.png",
      pct: 25,
      perkTitle: "Pesquisa em IA & Vida em Barão Geraldo",
      perkDetail: "Campus mais seguro, custo menor e elite em computação",
    },
    sampleLabel: "Dados Reais de Dupla Aprovação · CrossAdmit",
    hookTop: "USP vs UNICAMP",
    hookBottom: "Passou nas duas? 75% escolhem ESTA!",
    revealHeadline: "USP 75% vs UNICAMP 25% — Domínio em SP!",
    debateTitle: "Por que os aprovados decidem assim?",
    ctaQuestion: "Se passasse nas duas: USP ou UNICAMP?",
    ctaSub: "Comenta sua escolha e o porquê! 👇",
    siteUrl: "crossadmit.com/vs/usp-vs-unicamp?lang=pt",
    narration: [
      "U S P ou Unicamp? Se você passasse na Fuvest e na Comvest no mesmo ano, qual escolheria?",
      "Olha o resultado real no CrossAdmit: 75 por cento dos alunos aprovados nas duas escolhem a U S P, contra 25 por cento na Unicamp!",
      "Quem vai pra U S P cita acesso direto aos estágios na Faria Lima, Poli-U S P e a maior rede de ex-alunos da América Latina. Já quem escolhe a Unicamp defende a pesquisa forte em inteligência artificial e a qualidade de vida em Campinas.",
      "E aí: prestígio e mercado em São Paulo ou vida de campus na Unicamp? Comenta aí embaixo!",
    ],
    subtitles: [
      "USP vs UNICAMP: passou nas duas, qual você escolhe? 🔥",
      "Resultado CrossAdmit: USP 75% vs UNICAMP 25%!",
      "Faria Lima e rede global (USP) vs Pesquisa em IA e Campinas (UNICAMP)",
      "USP ou UNICAMP? Comenta sua escolha agora! 👇",
    ],
    youtube: {
      title: "USP vs UNICAMP — Passou nas Duas? 75% dos Aprovados Escolhem ESTA! #Shorts",
      description:
        "Passou na FUVEST (USP) e na COMVEST (UNICAMP) ao mesmo tempo? Veja qual universidade os aprovados realmente escolhem segundo dados reais do CrossAdmit!\n\n📊 Veja a comparação completa: https://www.crossadmit.com/vs/usp-vs-unicamp?lang=pt\n🌎 Universidades da América Latina: https://www.crossadmit.com/en?region=LATAM\n\n#USP #UNICAMP #FUVEST #ENEM #Vestibular #Brasil #Universidades #CrossAdmit #Shorts",
      tags: ["USP", "UNICAMP", "FUVEST", "COMVEST", "ENEM", "vestibular", "universidade", "Brasil", "CrossAdmit", "Shorts"],
      pinnedComment: "Se você passasse na USP e na UNICAMP hoje, qual escolheria? Comenta aí! 👇 📊 Dados completos: https://www.crossadmit.com/vs/usp-vs-unicamp?lang=pt",
    },
    instagram: {
      caption:
        "USP vs UNICAMP 🔥 Passou na FUVEST e na COMVEST — qual os aprovados realmente escolhem?\n\nDados reais no CrossAdmit:\n🔵 USP 75% vs 🔴 UNICAMP 25%\n\n• USP: Faria Lima, Poli/IME/FEA, estágios em Big Tech e bancos + maior rede de alumni do Brasil\n• UNICAMP: Pesquisa de ponta em IA/Computação e qualidade de vida em Barão Geraldo\n\nE você, iria de USP ou UNICAMP? Comenta aí embaixo 👇\n\n🔗 Comparação completa: crossadmit.com/vs/usp-vs-unicamp?lang=pt\n\n#USP #UNICAMP #FUVEST #ENEM #Vestibular #Estudos #Faculdade #Brasil #CrossAdmit #reels",
    },
  },

  // 4. LATIN AMERICA #2 — MEXICO (Mexican Spanish Voice Actor: es-MX-JorgeNeural)
  {
    id: "unam-vs-tec-monterrey-dub-es",
    lang: "es",
    voice: "es-MX-JorgeNeural",
    rate: "+10%",
    fontStack: "Segoe UI, Arial, sans-serif",
    badgeTop: "🔥 EL DEBATE DE MÉXICO · CROSS-ADMIT",
    left: {
      slug: "unam",
      name: "UNAM",
      short: "UNAM",
      color: "#002B7A",
      logoFile: "public/logos/unam.png",
      pct: 50,
      perkTitle: "Gratuita, Ciencia Pura y Líder Histórica",
      perkDetail: "Prestigio público #1 en México y cero deuda",
    },
    right: {
      slug: "tec-monterrey",
      name: "Tec de Monterrey",
      short: "TEC",
      color: "#0284C7",
      logoFile: "public/logos/tec-monterrey.png",
      pct: 50,
      perkTitle: "Becas Talento, Tech EE.UU. y Emprendimiento",
      perkDetail: "Red empresarial top y convenios con Silicon Valley",
    },
    sampleLabel: "Datos Reales de Doble Admisión · CrossAdmit",
    hookTop: "UNAM vs Tec de Monterrey",
    hookBottom: "¿Pública gratis o privada con beca? ¡EMPATE!",
    revealHeadline: "UNAM 50% vs TEC 50% — ¡Empate Total en México!",
    debateTitle: "El choque más polémico de Latinoamérica",
    ctaQuestion: "Si te aceptan en ambas: ¿UNAM o Tec?",
    ctaSub: "¡Desempata en los comentarios! 👇",
    siteUrl: "crossadmit.com/vs/unam-vs-tec-monterrey?lang=es",
    narration: [
      "¿UNAM o Tec de Monterrey? Si te aceptan en las dos universidades más famosas de México, ¿a cuál te vas?",
      "En CrossAdmit el resultado está en empate total: 50 por ciento elige la UNAM y 50 por ciento elige el Tec de Monterrey.",
      "Los de la UNAM destacan que es gratuita, líder absoluta en ciencia e investigación y con un prestigio histórico imbatible. Los del Tec, con beca de talento, apuestan por contactos empresariales, emprendimiento y reclutamiento directo en Estados Unidos.",
      "¿Universidad pública legendaria o privada con red global? ¡Desempata esta pelea en los comentarios!",
    ],
    subtitles: [
      "UNAM vs Tec de Monterrey: ¿cuál eligen los admitidos? 🔥",
      "¡EMPATE TOTAL! UNAM 50% vs Tec de Monterrey 50%",
      "Ciencia y cero deuda (UNAM) vs Becas y red tech EE.UU. (Tec)",
      "¿UNAM o Tec de Monterrey? ¡Desempata en comentarios! 👇",
    ],
    youtube: {
      title: "UNAM vs Tec de Monterrey — ¿Pública Gratis o Privada Top? ¡Empate 50% vs 50%! #Shorts",
      description:
        "¿Te aceptaron en la UNAM y en el Tecnológico de Monterrey? Descubre por qué los estudiantes admitidos en ambas dividen su decisión exactamente 50% vs 50% en CrossAdmit.\n\n📊 Ver estadísticas completas: https://www.crossadmit.com/vs/unam-vs-tec-monterrey?lang=es\n🌎 Ranking Latinoamérica: https://www.crossadmit.com/en?region=LATAM\n\n#UNAM #TecDeMonterrey #ITESM #UniversidadesMexico #Admision #LATAM #CrossAdmit #Shorts",
      tags: ["UNAM", "Tec de Monterrey", "ITESM", "universidades Mexico", "examen UNAM", "becas", "CrossAdmit", "Shorts"],
      pinnedComment: "¿Pública legendaria sin deuda (UNAM) o privada con beca y red global (Tec)? ¡Desempata en los comentarios! 👇 📊 https://www.crossadmit.com/vs/unam-vs-tec-monterrey?lang=es",
    },
    instagram: {
      caption:
        "UNAM vs Tec de Monterrey 🔥 El debate eterno de México llega a CrossAdmit:\n\n🔵 UNAM 50% vs 💠 Tec de Monterrey 50% (¡EMPATE TOTAL!)\n\n• UNAM: Gratuita, líder en ciencia e investigación, orgullo histórico de México\n• Tec de Monterrey: Becas de talento, emprendimiento y puente directo a empresas tech de EE.UU.\n\nSi tuvieras las dos cartas de admisión hoy, ¿cuál elegirías? ¡Desempata abajo! 👇\n\n🔗 Datos completos: crossadmit.com/vs/unam-vs-tec-monterrey?lang=es\n\n#UNAM #TecDeMonterrey #ITESM #Mexico #Universidad #Estudiantes #Becas #LATAM #CrossAdmit #reels",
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

function clamp(v: number, min = 0, max = 1): number {
  return Math.max(min, Math.min(max, v));
}

function easeOutCubic(t: number): number {
  const x = clamp(t);
  return 1 - Math.pow(1 - x, 3);
}

function easeOutBack(t: number): number {
  const x = clamp(t);
  const c1 = 1.5;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function wrapText(text: string, maxChars: number): string[] {
  // Handle both spaced languages and CJK cleanly
  const hasSpaces = text.includes(" ");
  if (!hasSpaces) {
    const out: string[] = [];
    for (let i = 0; i < text.length; i += maxChars) {
      out.push(text.slice(i, i + maxChars));
    }
    return out.slice(0, 3);
  }
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length > maxChars && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = next;
    }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 3);
}

async function loadLogoDataUri(logoFile?: string): Promise<string | null> {
  if (!logoFile) return null;
  const abs = path.join(process.cwd(), logoFile);
  if (!fs.existsSync(abs)) return null;
  try {
    const png = await sharp(abs)
      .resize(200, 200, { fit: "contain", background: { r: 255, g: 255, b: 255, alpha: 0 } })
      .png()
      .toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return null;
  }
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
  execFileSync(
    edgeTts,
    ["--voice", voice, `--rate=${rate}`, "--text", text, "--write-media", outMp3],
    { stdio: "pipe" }
  );
  return probeDurationSec(outMp3);
}

function renderLogoSvg(
  cx: number,
  cy: number,
  size: number,
  color: string,
  short: string,
  logoUri: string | null,
  fontStack: string
): string {
  const r = size / 2;
  const pad = 16;
  return `
    <g>
      <rect x="${cx - r}" y="${cy - r}" width="${size}" height="${size}" rx="34" fill="#FFFFFF" stroke="#111111" stroke-width="6"/>
      ${
        logoUri
          ? `<image href="${logoUri}" x="${cx - r + pad}" y="${cy - r + pad}" width="${size - pad * 2}" height="${size - pad * 2}" preserveAspectRatio="xMidYMid meet"/>`
          : `<rect x="${cx - r + 14}" y="${cy - r + 14}" width="${size - 28}" height="${size - 28}" rx="24" fill="${color}"/>
             <text x="${cx}" y="${cy + 16}" text-anchor="middle" font-family="${fontStack}" font-size="${short.length <= 4 ? 54 : 38}" font-weight="900" fill="#FFFFFF">${escXml(short)}</text>`
      }
    </g>
  `;
}

function buildFrameSvg(
  spec: DubMatchupSpec,
  tSec: number,
  actBounds: [number, number, number, number, number],
  leftLogo: string | null,
  rightLogo: string | null
): string {
  const [t0, t1, t2, t3, tEnd] = actBounds;
  const f = spec.fontStack;
  const actIdx = tSec < t1 ? 0 : tSec < t2 ? 1 : tSec < t3 ? 2 : 3;
  const actStart = actBounds[actIdx];
  const actDur = actBounds[actIdx + 1] - actStart;
  const localT = clamp((tSec - actStart) / Math.max(0.2, actDur));
  const progressPct = clamp(tSec / tEnd) * 100;

  // Subtitle pill synced to current voiceover act
  const subLines = wrapText(spec.subtitles[actIdx], spec.lang === "ja" || spec.lang === "ko" ? 21 : 32);
  const subBoxH = 44 + subLines.length * 46;
  const subY = 1670 - subBoxH / 2;
  const subSvg = `
    <g>
      <rect x="70" y="${subY}" width="940" height="${subBoxH}" rx="22" fill="#09090B" fill-opacity="0.92" stroke="#FDE047" stroke-width="4"/>
      ${subLines
        .map(
          (ln, i) =>
            `<text x="540" y="${subY + 52 + i * 46}" text-anchor="middle" font-family="${f}" font-size="36" font-weight="900" fill="#FFFFFF">${escXml(
              ln
            )}</text>`
        )
        .join("")}
    </g>
  `;

  // Top Header Chrome + Progress Bar (consistent high-trust CrossAdmit editorial framing)
  const topChrome = `
    <rect x="0" y="0" width="${W}" height="12" fill="#27272A"/>
    <rect x="0" y="0" width="${(W * progressPct) / 100}" height="12" fill="#FDE047"/>
    <rect x="64" y="76" width="236" height="58" rx="14" fill="#FDE047" stroke="#09090B" stroke-width="4"/>
    <text x="182" y="116" text-anchor="middle" font-family="${f}" font-size="30" font-weight="900" fill="#09090B">CROSSADMIT</text>
    <rect x="320" y="76" width="696" height="58" rx="14" fill="#18181B" stroke="#3F3F46" stroke-width="3"/>
    <text x="668" y="115" text-anchor="middle" font-family="${f}" font-size="25" font-weight="900" fill="#FDE047">${escXml(spec.badgeTop)}</text>
  `;

  let bodySvg = "";

  if (actIdx === 0) {
    // ACT 1: SHOCK DUOTONE SPLIT HOOK
    const s = easeOutBack(clamp((tSec - t0) / 0.55));
    const hookLines = wrapText(spec.hookBottom, spec.lang === "ja" || spec.lang === "ko" ? 15 : 22);
    bodySvg = `
      <!-- Left & Right Split Cards -->
      <rect x="64" y="210" width="460" height="560" rx="36" fill="${spec.left.color}" stroke="#FFFFFF" stroke-width="5"/>
      <rect x="556" y="210" width="460" height="560" rx="36" fill="${spec.right.color}" stroke="#FFFFFF" stroke-width="5"/>

      ${renderLogoSvg(294, 415, 220, spec.left.color, spec.left.short, leftLogo, f)}
      ${renderLogoSvg(786, 415, 220, spec.right.color, spec.right.short, rightLogo, f)}

      <text x="294" y="610" text-anchor="middle" font-family="${f}" font-size="${spec.left.name.length > 10 ? 38 : 48}" font-weight="900" fill="#FFFFFF">${escXml(spec.left.name)}</text>
      <text x="786" y="610" text-anchor="middle" font-family="${f}" font-size="${spec.right.name.length > 10 ? 38 : 48}" font-weight="900" fill="#FFFFFF">${escXml(spec.right.name)}</text>

      <text x="294" y="695" text-anchor="middle" font-family="${f}" font-size="68" font-weight="900" fill="#FDE047">??%</text>
      <text x="786" y="695" text-anchor="middle" font-family="${f}" font-size="68" font-weight="900" fill="#FDE047">??%</text>

      <!-- Center VS Lightning Badge -->
      <g transform="translate(540, 485) scale(${(0.75 + 0.25 * s).toFixed(3)})">
        <circle cx="0" cy="0" r="68" fill="#09090B" stroke="#FDE047" stroke-width="8"/>
        <text x="0" y="22" text-anchor="middle" font-family="${f}" font-size="56" font-weight="900" fill="#FDE047">VS</text>
      </g>

      <!-- Provocative Hook Box -->
      <rect x="64" y="830" width="952" height="450" rx="36" fill="#FFFFFF" stroke="#09090B" stroke-width="6"/>
      <rect x="104" y="868" width="380" height="50" rx="12" fill="#DC2626"/>
      <text x="294" y="902" text-anchor="middle" font-family="${f}" font-size="26" font-weight="900" fill="#FFFFFF">REAL CROSS-ADMIT DATA</text>
      <text x="104" y="1005" font-family="${f}" font-size="${spec.hookTop.length > 18 ? 54 : 64}" font-weight="900" fill="#09090B">${escXml(spec.hookTop)}</text>
      ${hookLines
        .map(
          (ln, i) =>
            `<text x="104" y="${1095 + i * 74}" font-family="${f}" font-size="54" font-weight="900" fill="#18181B">${escXml(ln)}</text>`
        )
        .join("")}
      <text x="104" y="1245" font-family="${f}" font-size="28" font-weight="700" fill="#52525B">${escXml(spec.sampleLabel)}</text>
    `;
  } else if (actIdx === 1) {
    // ACT 2: ANIMATED 24FPS BAR-RACE REVEAL!
    const revealEase = easeOutCubic(clamp((tSec - t1) / 1.45));
    const curL = Math.round(spec.left.pct * revealEase);
    const curR = Math.round(spec.right.pct * revealEase);
    const maxBarW = 860;
    const wL = Math.max(90, (maxBarW * curL) / 100);
    const wR = Math.max(90, (maxBarW * curR) / 100);
    const leftWins = spec.left.pct > spec.right.pct;
    const rightWins = spec.right.pct > spec.left.pct;
    const showCrown = tSec - t1 > 1.35;
    const headlineLines = wrapText(spec.revealHeadline, spec.lang === "ja" || spec.lang === "ko" ? 18 : 26);
    const sampleEstW = Array.from(spec.sampleLabel).reduce((acc, ch) => acc + (/[^\x00-\x7F]/.test(ch) ? 25 : 15), 0);
    const samplePillW = Math.min(860, Math.max(480, Math.round(sampleEstW + 64)));

    bodySvg = `
      <rect x="64" y="196" width="952" height="1230" rx="38" fill="#FFFFFF" stroke="#09090B" stroke-width="6"/>
      <rect x="108" y="242" width="${samplePillW}" height="52" rx="12" fill="#09090B"/>
      <text x="${108 + Math.round(samplePillW / 2)}" y="277" text-anchor="middle" font-family="${f}" font-size="24" font-weight="900" fill="#FDE047">${escXml(spec.sampleLabel)}</text>

      ${headlineLines
        .map(
          (ln, i) =>
            `<text x="108" y="${368 + i * 62}" font-family="${f}" font-size="48" font-weight="900" fill="#09090B">${escXml(ln)}</text>`
        )
        .join("")}

      <!-- LEFT SCHOOL BAR -->
      <g transform="translate(108, 520)">
        ${renderLogoSvg(74, 74, 136, spec.left.color, spec.left.short, leftLogo, f)}
        <text x="170" y="64" font-family="${f}" font-size="44" font-weight="900" fill="#09090B">${escXml(spec.left.name)}</text>
        <text x="170" y="122" font-family="${f}" font-size="26" font-weight="700" fill="#52525B">${escXml(spec.left.perkTitle)}</text>
        ${
          showCrown && leftWins
            ? `<rect x="660" y="16" width="200" height="52" rx="14" fill="#FDE047" stroke="#09090B" stroke-width="4"/>
               <text x="760" y="51" text-anchor="middle" font-family="${f}" font-size="28" font-weight="900" fill="#09090B">👑 WINNER</text>`
            : ""
        }
        <rect x="0" y="176" width="${maxBarW}" height="122" rx="22" fill="#F4F4F5" stroke="#18181B" stroke-width="4"/>
        <rect x="0" y="176" width="${wL}" height="122" rx="22" fill="${spec.left.color}"/>
        <text x="${Math.min(maxBarW - 30, Math.max(150, wL - 28))}" y="256" text-anchor="end" font-family="${f}" font-size="68" font-weight="900" fill="#FFFFFF">${curL}%</text>
      </g>

      <!-- RIGHT SCHOOL BAR -->
      <g transform="translate(108, 920)">
        ${renderLogoSvg(74, 74, 136, spec.right.color, spec.right.short, rightLogo, f)}
        <text x="170" y="64" font-family="${f}" font-size="44" font-weight="900" fill="#09090B">${escXml(spec.right.name)}</text>
        <text x="170" y="122" font-family="${f}" font-size="26" font-weight="700" fill="#52525B">${escXml(spec.right.perkTitle)}</text>
        ${
          showCrown && rightWins
            ? `<rect x="660" y="16" width="200" height="52" rx="14" fill="#FDE047" stroke="#09090B" stroke-width="4"/>
               <text x="760" y="51" text-anchor="middle" font-family="${f}" font-size="28" font-weight="900" fill="#09090B">👑 WINNER</text>`
            : showCrown && !leftWins && !rightWins
            ? `<rect x="660" y="16" width="200" height="52" rx="14" fill="#FDE047" stroke="#09090B" stroke-width="4"/>
               <text x="760" y="51" text-anchor="middle" font-family="${f}" font-size="28" font-weight="900" fill="#09090B">⚡ 50/50 TIE</text>`
            : ""
        }
        <rect x="0" y="176" width="${maxBarW}" height="122" rx="22" fill="#F4F4F5" stroke="#18181B" stroke-width="4"/>
        <rect x="0" y="176" width="${wR}" height="122" rx="22" fill="${spec.right.color}"/>
        <text x="${Math.min(maxBarW - 30, Math.max(150, wR - 28))}" y="256" text-anchor="end" font-family="${f}" font-size="68" font-weight="900" fill="#FFFFFF">${curR}%</text>
      </g>
    `;
  } else if (actIdx === 2) {
    // ACT 3: SPICY 2-SIDE REAL DEBATE CARDS
    const p1 = easeOutCubic(clamp((tSec - t2) / 0.5));
    const p2 = easeOutCubic(clamp((tSec - t2 - actDur * 0.42) / 0.5));
    const lDet = wrapText(spec.left.perkDetail, spec.lang === "ja" || spec.lang === "ko" ? 18 : 30);
    const rDet = wrapText(spec.right.perkDetail, spec.lang === "ja" || spec.lang === "ko" ? 18 : 30);

    bodySvg = `
      <text x="540" y="252" text-anchor="middle" font-family="${f}" font-size="50" font-weight="900" fill="#FFFFFF">${escXml(spec.debateTitle)}</text>

      <!-- Card 1: Left Reason -->
      <g opacity="${p1.toFixed(2)}" transform="translate(0, ${((1 - p1) * 50).toFixed(1)})">
        <rect x="64" y="308" width="952" height="510" rx="34" fill="#FFFFFF" stroke="${spec.left.color}" stroke-width="8"/>
        <rect x="64" y="308" width="952" height="124" rx="28" fill="${spec.left.color}"/>
        <text x="116" y="388" font-family="${f}" font-size="46" font-weight="900" fill="#FFFFFF">${escXml(spec.left.name)} (${spec.left.pct}%)</text>
        ${renderLogoSvg(914, 370, 96, spec.left.color, spec.left.short, leftLogo, f)}
        <text x="116" y="514" font-family="${f}" font-size="42" font-weight="900" fill="#09090B">⚡ ${escXml(spec.left.perkTitle)}</text>
        ${lDet
          .map(
            (ln, i) =>
              `<text x="116" y="${598 + i * 58}" font-family="${f}" font-size="38" font-weight="700" fill="#3F3F46">${escXml(ln)}</text>`
          )
          .join("")}
      </g>

      <!-- Card 2: Right Reason -->
      <g opacity="${p2.toFixed(2)}" transform="translate(0, ${((1 - p2) * 50).toFixed(1)})">
        <rect x="64" y="868" width="952" height="510" rx="34" fill="#FFFFFF" stroke="${spec.right.color}" stroke-width="8"/>
        <rect x="64" y="868" width="952" height="124" rx="28" fill="${spec.right.color}"/>
        <text x="116" y="948" font-family="${f}" font-size="46" font-weight="900" fill="#FFFFFF">${escXml(spec.right.name)} (${spec.right.pct}%)</text>
        ${renderLogoSvg(914, 930, 96, spec.right.color, spec.right.short, rightLogo, f)}
        <text x="116" y="1074" font-family="${f}" font-size="42" font-weight="900" fill="#09090B">🔥 ${escXml(spec.right.perkTitle)}</text>
        ${rDet
          .map(
            (ln, i) =>
              `<text x="116" y="${1158 + i * 58}" font-family="${f}" font-size="38" font-weight="700" fill="#3F3F46">${escXml(ln)}</text>`
          )
          .join("")}
      </g>
    `;
  } else {
    // ACT 4: COMMENT WAR CTA + CROSSADMIT BRAND CARD
    const pop = easeOutBack(clamp((tSec - t3) / 0.55));
    const qLines = wrapText(spec.ctaQuestion, spec.lang === "ja" || spec.lang === "ko" ? 14 : 22);
    bodySvg = `
      <rect x="64" y="230" width="952" height="1140" rx="40" fill="#FDE047" stroke="#09090B" stroke-width="8"/>
      <g transform="translate(540, 460) scale(${(0.85 + 0.15 * pop).toFixed(3)})">
        ${renderLogoSvg(-210, 0, 210, spec.left.color, spec.left.short, leftLogo, f)}
        ${renderLogoSvg(210, 0, 210, spec.right.color, spec.right.short, rightLogo, f)}
        <circle cx="0" cy="0" r="64" fill="#09090B"/>
        <text x="0" y="20" text-anchor="middle" font-family="${f}" font-size="48" font-weight="900" fill="#FDE047">VS</text>
      </g>
      <text x="330" y="635" text-anchor="middle" font-family="${f}" font-size="52" font-weight="900" fill="#09090B">${spec.left.pct}%</text>
      <text x="750" y="635" text-anchor="middle" font-family="${f}" font-size="52" font-weight="900" fill="#09090B">${spec.right.pct}%</text>

      ${qLines
        .map(
          (ln, i) =>
            `<text x="540" y="${790 + i * 84}" text-anchor="middle" font-family="${f}" font-size="64" font-weight="900" fill="#09090B">${escXml(ln)}</text>`
        )
        .join("")}

      <text x="540" y="1025" text-anchor="middle" font-family="${f}" font-size="44" font-weight="900" fill="#DC2626">${escXml(spec.ctaSub)}</text>

      <rect x="130" y="1130" width="820" height="118" rx="24" fill="#09090B"/>
      <text x="540" y="1182" text-anchor="middle" font-family="${f}" font-size="28" font-weight="800" fill="#A1A1AA">120 COUNTRIES · 1,142 UNIVERSITIES · 16,400+ RECORDS</text>
      <text x="540" y="1226" text-anchor="middle" font-family="${f}" font-size="32" font-weight="900" fill="#FDE047">${escXml(spec.siteUrl)}</text>
    `;
  }

  // Watermark footer
  const footer = `
    <text x="540" y="1862" text-anchor="middle" font-family="${f}" font-size="26" font-weight="800" fill="#71717A">CROSSADMIT.COM · REAL REVEALED PREFERENCE DATA</text>
  `;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <rect x="0" y="0" width="${W}" height="${H}" fill="#09090B"/>
    ${topChrome}
    ${bodySvg}
    ${subSvg}
    ${footer}
  </svg>`;
}

async function renderSpec(spec: DubMatchupSpec) {
  const outDir = path.join(process.cwd(), "out", "social", "dub");
  fs.mkdirSync(outDir, { recursive: true });
  const tmpDir = path.join(os.tmpdir(), `ca-dub-${spec.id}-${Date.now()}`);
  fs.mkdirSync(tmpDir, { recursive: true });

  console.log(`\n=== Rendering [${spec.id}] (${spec.voice}) ===`);

  // 1. Generate 4 neural TTS audio clips via edge-tts
  const segPaths: string[] = [];
  const segDurs: number[] = [];
  for (let i = 0; i < 4; i++) {
    const p = path.join(tmpDir, `seg_${i}.mp3`);
    const dur = synthesizeEdgeTts(spec.narration[i], spec.voice, spec.rate, p);
    segPaths.push(p);
    segDurs.push(dur + 0.25); // crisp 0.25s breath pause between acts
  }

  // Concat TTS segments with 0.25s silence gaps into master voiceover WAV
  const voiceWav = path.join(tmpDir, "voice.wav");
  const filterParts: string[] = [];
  const concatInputs: string[] = [];
  for (let i = 0; i < 4; i++) {
    filterParts.push(`[${i}:a]aresample=44100,aformat=channel_layouts=stereo,apad=pad_dur=0.25[a${i}]`);
    concatInputs.push(`[a${i}]`);
  }
  const concatFilter = `${filterParts.join(";")};${concatInputs.join("")}concat=n=4:v=0:a=1[vout]`;
  execFileSync(
    "ffmpeg",
    [
      "-y",
      ...segPaths.flatMap((p) => ["-i", p]),
      "-filter_complex",
      concatFilter,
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

  console.log(
    `  Voiceover ready: ${totalDur.toFixed(1)}s (${totalFrames} frames) | Act cuts: ${t1.toFixed(1)}s / ${t2.toFixed(1)}s / ${t3.toFixed(1)}s`
  );

  // 2. Load real local university emblems
  const [leftLogo, rightLogo] = await Promise.all([
    loadLogoDataUri(spec.left.logoFile),
    loadLogoDataUri(spec.right.logoFile),
  ]);

  // 3. Render 24fps frames in parallel batches
  const frameDir = path.join(tmpDir, "frames");
  fs.mkdirSync(frameDir, { recursive: true });
  const CONCURRENCY = 14;
  for (let i = 0; i < totalFrames; i += CONCURRENCY) {
    const batch: Promise<void>[] = [];
    for (let j = i; j < Math.min(i + CONCURRENCY, totalFrames); j++) {
      const idx = j;
      const svg = buildFrameSvg(spec, idx / FPS, actBounds, leftLogo, rightLogo);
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

  // 4. Master MP4: crisp neural voiceover + subtle rhythmic pulse bed + reveal chime SFX at Act 2!
  const mp4Path = path.join(outDir, `${spec.id}.mp4`);
  const chimeT = (t1 + 0.15).toFixed(2);
  const bgExpr =
    `0.028*(sin(2*PI*110*t)*(0.5+0.5*sin(2*PI*2.2*t))+0.5*sin(2*PI*220*t)+0.35*sin(2*PI*330*t))*min(1,t/0.5)*min(1,(${totalDur.toFixed(2)}-t)/0.6)` +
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

  // 5. Write metadata JSON compatible with uploadYoutubeShort.ts & uploadInstagramMedia.ts
  const metaPath = path.join(outDir, `${spec.id}.json`);
  const meta = {
    id: spec.id,
    lang: spec.lang,
    voice: spec.voice,
    durationSec: Number(totalDur.toFixed(2)),
    mp4Path,
    youtube: spec.youtube,
    instagram: spec.instagram,
  };
  fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2), "utf-8");

  // Save a preview PNG frame from Act 2 (reveal) for quick visual QA!
  const previewFrame = path.join(frameDir, `frame_${String(Math.min(totalFrames - 1, Math.floor((t1 + 1.6) * FPS))).padStart(5, "0")}.png`);
  if (fs.existsSync(previewFrame)) {
    fs.copyFileSync(previewFrame, path.join(outDir, `${spec.id}-preview.png`));
  }

  fs.rmSync(tmpDir, { recursive: true, force: true });
  const sizeMb = (fs.statSync(mp4Path).size / (1024 * 1024)).toFixed(2);
  console.log(`  DONE -> ${mp4Path} (${sizeMb} MB) | meta -> ${metaPath}`);
}

async function main() {
  const only = process.argv.find((a) => a.startsWith("--id="))?.split("=")[1];
  const targets = only ? SPECS.filter((s) => s.id === only) : SPECS;
  for (const s of targets) {
    await renderSpec(s);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
