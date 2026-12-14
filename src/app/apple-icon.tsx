import fs from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default async function AppleIcon() {
  try {
    const webp = await fs.readFile(
      path.join(process.cwd(), "public", "tibos", "prime.webp")
    );
    const pngBuf = await sharp(webp)
      .resize(180, 180, { fit: "cover" })
      .png()
      .toBuffer();
    const dataUri = `data:image/png;base64,${pngBuf.toString("base64")}`;

    return new ImageResponse(
      (
        <div style={{ width: "100%", height: "100%", display: "flex" }}>
          <img src={dataUri} width={180} height={180} alt="tiboverse" />
        </div>
      ),
      size
    );
  } catch {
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
            fontSize: 72,
            fontWeight: 700,
          }}
        >
          t.
        </div>
      ),
      size
    );
  }
}
