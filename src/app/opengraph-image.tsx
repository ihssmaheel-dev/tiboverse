import fs from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { TIBOS } from "@/lib/tibos";

export const alt = "tiboverse. — One Tibo. Infinite possibilities.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const GRID_COLS = 4;
const GRID_ROWS = 3;
const TOTAL_CELLS = GRID_COLS * GRID_ROWS; // 12 tiles (4x3 specimen wall)

async function toTileDataUri(filePath: string): Promise<string | null> {
  try {
    const raw = await fs.readFile(filePath);
    const jpeg = await sharp(raw, { limitInputPixels: 4096 * 4096 })
      .flatten({ background: "#EFECE5" })
      .resize(164, 164, { fit: "cover" })
      .jpeg({ quality: 88 })
      .toBuffer();
    return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
  } catch {
    return null;
  }
}

export default async function OpenGraphImage() {
  const publicDir = path.join(process.cwd(), "public");
  const silhouetteUri = await toTileDataUri(path.join(publicDir, "silhouette.webp"));

  const liveSample = TIBOS.slice(0, TOTAL_CELLS);
  const liveUris = await Promise.all(
    liveSample.map((tibo) =>
      toTileDataUri(path.join(publicDir, "tibos", `${tibo.slug}.webp`))
    )
  );

  const cells: Array<{ src: string | null; isLive: boolean; label?: string }> = [];
  for (let i = 0; i < TOTAL_CELLS; i += 1) {
    if (i < liveSample.length && liveUris[i]) {
      cells.push({ src: liveUris[i], isLive: true, label: liveSample[i].name });
    } else {
      cells.push({ src: silhouetteUri, isLive: false });
    }
  }

  const rows: typeof cells[] = [];
  for (let r = 0; r < GRID_ROWS; r += 1) {
    rows.push(cells.slice(r * GRID_COLS, (r + 1) * GRID_COLS));
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          backgroundColor: "#F7F5F0",
          color: "#171614",
          padding: "52px 56px",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        {/* Left Editorial Info Column */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            width: 440,
            height: 468,
            paddingTop: 12,
            paddingBottom: 12,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 14,
              }}
            >
              <div
                style={{
                  display: "flex",
                  fontSize: 64,
                  fontWeight: 700,
                  letterSpacing: "-0.04em",
                  lineHeight: 1,
                }}
              >
                tiboverse.
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  padding: "6px 12px",
                  border: "1px solid rgba(23,22,20,0.16)",
                  backgroundColor: "#EFECE5",
                  fontSize: 16,
                  color: "#5F5C55",
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  marginTop: 6,
                }}
              >
                {`${TIBOS.length} LIVE`}
              </div>
            </div>

            <div
              style={{
                display: "flex",
                fontSize: 28,
                fontWeight: 600,
                lineHeight: 1.25,
                marginTop: 26,
                color: "#171614",
              }}
            >
              One Tibo. Infinite possibilities.
            </div>

            <div
              style={{
                display: "flex",
                fontSize: 21,
                lineHeight: 1.45,
                marginTop: 18,
                color: "#5F5C55",
              }}
            >
              One photograph. Alternate realities contributed by the community via GitHub Pull Requests.
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              borderTop: "2px solid rgba(23,22,20,0.14)",
              paddingTop: 18,
              fontSize: 18,
              color: "#737069",
            }}
          >
            <span>Same wall · Same pose</span>
            <span style={{ color: "#171614", fontWeight: 600 }}>+ Claim a slot</span>
          </div>
        </div>

        {/* Right 4x3 Architectural Tibo Grid */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 2,
            padding: 2,
            backgroundColor: "rgba(23,22,20,0.12)",
            border: "2px solid rgba(23,22,20,0.16)",
          }}
        >
          {rows.map((row, rIdx) => (
            <div key={rIdx} style={{ display: "flex", gap: 2 }}>
              {row.map((cell, cIdx) => {
                const slotIndex = rIdx * GRID_COLS + cIdx + 1;
                return (
                  <div
                    key={cIdx}
                    style={{
                      display: "flex",
                      width: 152,
                      height: 152,
                      backgroundColor: cell.isLive ? "#EFECE5" : "#F3F0E9",
                      overflow: "hidden",
                      position: "relative",
                    }}
                  >
                    {cell.src ? (
                      <img
                        src={cell.src}
                        width={152}
                        height={152}
                        alt={cell.label ?? "Open Tibo slot"}
                        style={{
                          objectFit: "cover",
                          opacity: cell.isLive ? 1 : 0.16,
                        }}
                      />
                    ) : null}
                    {!cell.isLive ? (
                      <div
                        style={{
                          position: "absolute",
                          top: 8,
                          left: 10,
                          fontSize: 12,
                          color: "rgba(23,22,20,0.34)",
                        }}
                      >
                        {`#${String(slotIndex).padStart(3, "0")}`}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    ),
    size
  );
}
