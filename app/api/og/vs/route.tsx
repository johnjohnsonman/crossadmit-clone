import { ImageResponse } from "next/og";
import {
  getUniversityOrTrackBySlugOrName,
  buildAllComparisons,
  getCrossAdmitSubmissions,
} from "@/lib/dataStore";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const leftParam = searchParams.get("left") || "snu";
  const rightParam = searchParams.get("right") || "yonsei";

  const leftUni = getUniversityOrTrackBySlugOrName(leftParam);
  const rightUni = getUniversityOrTrackBySlugOrName(rightParam);

  const leftName = (leftUni?.name.en || leftParam).slice(0, 34);
  const rightName = (rightUni?.name.en || rightParam).slice(0, 34);
  const leftShort = (leftUni?.shortName || leftParam.toUpperCase()).slice(0, 8);
  const rightShort = (rightUni?.shortName || rightParam.toUpperCase()).slice(0, 8);
  const leftColor = leftUni?.color || "#1D4ED8";
  const rightColor = rightUni?.color || "#DC2626";
  const leftLoc = leftUni ? `${leftUni.city}, ${leftUni.countryCode}` : "Global";
  const rightLoc = rightUni ? `${rightUni.city}, ${rightUni.countryCode}` : "Global";

  let leftPct = 50;
  let rightPct = 50;
  let totalAdmitted = 0;
  let badgeText = "YIELD ESTIMATE";

  if (leftUni && rightUni) {
    const comparisons = buildAllComparisons(false);
    const curated = comparisons.find(
      (c) =>
        (c.slug1 === leftUni.slug && c.slug2 === rightUni.slug) ||
        (c.slug1 === rightUni.slug && c.slug2 === leftUni.slug)
    );

    if (curated) {
      const flipped = curated.slug1 === rightUni.slug && curated.slug2 === leftUni.slug;
      leftPct = Number((flipped ? curated.percentage2 : curated.percentage1).toFixed(1));
      rightPct = Number((100 - leftPct).toFixed(1));
      totalAdmitted = curated.totalAdmitted;
      badgeText = `SAMPLE n=${totalAdmitted.toLocaleString()} · 95% CI ${curated.ciMargin}`;
    } else {
      const subs = getCrossAdmitSubmissions().filter((s) => {
        const hasL =
          (s.admittedSlugs && s.admittedSlugs.includes(leftUni.slug)) ||
          s.admittedUniversities.includes(leftUni.name.ko);
        const hasR =
          (s.admittedSlugs && s.admittedSlugs.includes(rightUni.slug)) ||
          s.admittedUniversities.includes(rightUni.name.ko);
        return hasL && hasR;
      });
      if (subs.length >= 1) {
        let choseLeft = 0;
        let choseRight = 0;
        for (const s of subs) {
          if (s.registeredSlug === leftUni.slug || s.registeredUniversity === leftUni.name.ko) choseLeft++;
          else if (s.registeredSlug === rightUni.slug || s.registeredUniversity === rightUni.name.ko) choseRight++;
        }
        totalAdmitted = choseLeft + choseRight;
        if (totalAdmitted > 0) {
          leftPct = Math.round((choseLeft / totalAdmitted) * 1000) / 10;
          rightPct = Number((100 - leftPct).toFixed(1));
          badgeText = `DIRECT RECORDS n=${totalAdmitted.toLocaleString()}`;
        }
      } else {
        const diff = (leftUni.yieldRate - rightUni.yieldRate) / 10;
        const prob = 1 / (1 + Math.exp(-diff));
        leftPct = Math.min(92.0, Math.max(8.0, Math.round(prob * 1000) / 10));
        rightPct = Number((100 - leftPct).toFixed(1));
      }
    }
  }

  const pairSlug = `${leftUni?.slug || leftParam}-vs-${rightUni?.slug || rightParam}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          backgroundColor: "#FFFBEB",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "42px 48px",
          fontFamily: "sans-serif",
          border: "12px solid #111111",
        }}
      >
        {/* Top Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div
              style={{
                display: "flex",
                backgroundColor: "#111111",
                color: "#FDE047",
                padding: "10px 20px",
                fontSize: "24px",
                fontWeight: 900,
              }}
            >
              CROSSADMIT
            </div>
            <div
              style={{
                display: "flex",
                backgroundColor: "#A3E635",
                color: "#111111",
                border: "4px solid #111111",
                padding: "6px 14px",
                fontSize: "18px",
                fontWeight: 900,
              }}
            >
              GLOBAL DB
            </div>
          </div>
          <div
            style={{
              display: "flex",
              backgroundColor: "#FFFFFF",
              color: "#111111",
              border: "4px solid #111111",
              padding: "8px 18px",
              fontSize: "18px",
              fontWeight: 900,
            }}
          >
            {badgeText}
          </div>
        </div>

        {/* Main Head-to-Head Scoreboard */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "24px",
            backgroundColor: "#FDE047",
            border: "6px solid #111111",
            boxShadow: "12px 12px 0px #111111",
            padding: "30px 32px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "20px" }}>
            {/* Left University */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                width: "465px",
                height: "215px",
                backgroundColor: "#FFFFFF",
                border: "5px solid #111111",
                padding: "22px 24px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: "82px",
                    height: "82px",
                    backgroundColor: leftColor,
                    color: "#FFFFFF",
                    border: "4px solid #111111",
                    fontSize: "24px",
                    fontWeight: 900,
                  }}
                >
                  {leftShort}
                </div>
                <div
                  style={{
                    display: "flex",
                    fontSize: "74px",
                    fontWeight: 900,
                    color: leftPct >= rightPct ? leftColor : "#52525B",
                    lineHeight: 1,
                  }}
                >
                  {`${leftPct.toFixed(1)}%`}
                </div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <div style={{ display: "flex", fontSize: "24px", fontWeight: 900, color: "#111111" }}>
                  {leftName}
                </div>
                <div style={{ display: "flex", fontSize: "16px", fontWeight: 700, color: "#57534E" }}>
                  {leftLoc}
                </div>
              </div>
            </div>

            {/* VS Emblem */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: "76px",
                height: "76px",
                backgroundColor: "#111111",
                color: "#FDE047",
                border: "4px solid #FFFFFF",
                fontSize: "28px",
                fontWeight: 900,
              }}
            >
              VS
            </div>

            {/* Right University */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                width: "465px",
                height: "215px",
                backgroundColor: "#FFFFFF",
                border: "5px solid #111111",
                padding: "22px 24px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div
                  style={{
                    display: "flex",
                    fontSize: "74px",
                    fontWeight: 900,
                    color: rightPct > leftPct ? rightColor : "#52525B",
                    lineHeight: 1,
                  }}
                >
                  {`${rightPct.toFixed(1)}%`}
                </div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: "82px",
                    height: "82px",
                    backgroundColor: rightColor,
                    color: "#FFFFFF",
                    border: "4px solid #111111",
                    fontSize: "24px",
                    fontWeight: 900,
                  }}
                >
                  {rightShort}
                </div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "4px", alignItems: "flex-end" }}>
                <div style={{ display: "flex", fontSize: "24px", fontWeight: 900, color: "#111111" }}>
                  {rightName}
                </div>
                <div style={{ display: "flex", fontSize: "16px", fontWeight: 700, color: "#57534E" }}>
                  {rightLoc}
                </div>
              </div>
            </div>
          </div>

          {/* Full-Width Split Bar */}
          <div
            style={{
              display: "flex",
              width: "100%",
              height: "44px",
              border: "4px solid #111111",
              backgroundColor: "#FFFFFF",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                paddingLeft: "16px",
                width: `${leftPct}%`,
                backgroundColor: leftColor,
                color: "#FFFFFF",
                fontSize: "18px",
                fontWeight: 900,
              }}
            >
              {`${leftShort} ${leftPct.toFixed(1)}%`}
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "flex-end",
                paddingRight: "16px",
                width: `${rightPct}%`,
                backgroundColor: rightColor,
                color: "#FFFFFF",
                fontSize: "18px",
                fontWeight: 900,
              }}
            >
              {`${rightPct.toFixed(1)}% ${rightShort}`}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: "19px",
            fontWeight: 800,
            color: "#111111",
          }}
        >
          <div style={{ display: "flex" }}>
            108 Global Universities · Multi-Offer Enrollment Archive
          </div>
          <div style={{ display: "flex", color: "#1D4ED8" }}>
            {`crossadmit.com/vs/${pairSlug}`}
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    }
  );
}
