import { ImageResponse } from "next/og";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const enrolled = (searchParams.get("enrolled") || "Seoul National University").slice(0, 48);
  const major = (searchParams.get("major") || "Computer Science").slice(0, 48);
  const admitted = (searchParams.get("admitted") || "KAIST, Yonsei University, Korea University").slice(0, 96);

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
          padding: "48px",
          fontFamily: "sans-serif",
          border: "12px solid #111111",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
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
            CROSSADMIT · GLOBAL DB
          </div>
          <div
            style={{
              display: "flex",
              backgroundColor: "#A3E635",
              color: "#111111",
              border: "4px solid #111111",
              padding: "8px 18px",
              fontSize: "20px",
              fontWeight: 900,
            }}
          >
            2027 ADMISSION RECORD
          </div>
        </div>

        <div
          style={{
            backgroundColor: "#FFFFFF",
            border: "6px solid #111111",
            boxShadow: "12px 12px 0px #111111",
            padding: "36px",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
          }}
        >
          <div style={{ display: "flex", fontSize: "20px", fontWeight: 800, color: "#1D4ED8" }}>
            ENROLLED
          </div>
          <div style={{ display: "flex", fontSize: "48px", fontWeight: 900, color: "#111111", lineHeight: 1.1 }}>
            {enrolled}
          </div>
          <div style={{ display: "flex", fontSize: "28px", fontWeight: 700, color: "#44403C" }}>
            {major}
          </div>
          <div
            style={{
              display: "flex",
              marginTop: "12px",
              backgroundColor: "#FEF9C3",
              border: "3px solid #111111",
              padding: "14px 20px",
              fontSize: "22px",
              fontWeight: 700,
              color: "#111111",
            }}
          >
            {`Also Admitted: ${admitted}`}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: "20px",
            fontWeight: 800,
            color: "#111111",
          }}
        >
          <span>108+ Global Universities · World Map · Study in Korea</span>
          <span>crossadmit.com</span>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    }
  );
}
