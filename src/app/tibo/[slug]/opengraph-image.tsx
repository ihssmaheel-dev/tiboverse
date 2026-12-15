import fs from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import {
  TIBOS,
  formatTiboNumber,
  getPreRenderedSlugs,
  getTiboBySlug,
} from "@/lib/tibos";

export const revalidate = 86400;
export const alt = "Tiboverse portrait card";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export function generateStaticParams() {
  return getPreRenderedSlugs(TIBOS, 150).map((slug) => ({ slug }));
}

function renderFallbackCard(label: string) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#F7F5F0",
          color: "#171614",
          fontSize: 48,
          fontWeight: 600,
        }}
      >
        {label}
      </div>
    ),
    size
  );
}

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const tibo = getTiboBySlug(slug);

  if (!tibo) {
    return renderFallbackCard("tiboverse.");
  }

  const webpPath = path.join(process.cwd(), "public", "tibos", `${tibo.slug}.webp`);
  let dataUri: string;
  try {
    const fileBuf = await fs.readFile(webpPath);
    const jpegBuf = await sharp(fileBuf, { limitInputPixels: 4096 * 4096 })
      .flatten({ background: "#EFECE5" })
      .resize(460, 460)
      .jpeg({ quality: 90 })
      .toBuffer();
    dataUri = `data:image/jpeg;base64,${jpegBuf.toString("base64")}`;
  } catch {
    return renderFallbackCard(`${tibo.name} · ${formatTiboNumber(tibo.id)}`);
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
          padding: 64,
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div
          style={{
            display: "flex",
            width: 460,
            height: 460,
            border: "2px solid rgba(20,20,19,0.16)",
          }}
        >
          <img
            src={dataUri}
            width={460}
            height={460}
            alt={tibo.name}
            style={{ objectFit: "cover" }}
          />
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: 540,
            justifyContent: "space-between",
            height: 460,
            paddingTop: 12,
            paddingBottom: 12,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div
              style={{
                display: "flex",
                fontSize: 22,
                color: "#6f6c65",
                letterSpacing: "0.08em",
                textTransform: "uppercase",
              }}
            >
              {`TIBOVERSE · ${formatTiboNumber(tibo.id)}${
                tibo.contributor ? ` · @${tibo.contributor}` : ""
              }`}
            </div>
            <div
              style={{
                fontSize: 64,
                fontWeight: 700,
                lineHeight: 1.05,
                marginTop: 18,
              }}
            >
              {tibo.name}
            </div>
            <div
              style={{
                fontSize: 28,
                color: "rgba(20,20,19,0.82)",
                lineHeight: 1.4,
                marginTop: 24,
              }}
            >
              {tibo.description}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              borderTop: "1px solid rgba(20,20,19,0.15)",
              paddingTop: 20,
              fontSize: 22,
              color: "#6f6c65",
            }}
          >
            <span>tiboverse.</span>
            <span>One Tibo. Infinite possibilities.</span>
          </div>
        </div>
      </div>
    ),
    size
  );
}
