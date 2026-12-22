import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { personalInfo } from "./data";

export const ogSize = { width: 1200, height: 630 };

const PAPER = "#f3f3ee";
const INK = "#1b2b9b";
const INK_SOFT = "#55629f";
const LINE = "rgba(27, 43, 155, 0.26)";
const ACCENT = "#e2412b";
const NIGHT = "#121319";

const read = (...path: string[]) => readFile(join(process.cwd(), ...path));

const readFonts = async () => {
  const [archivo, mono] = await Promise.all([
    read("assets", "fonts", "Archivo-Expanded-Light.ttf"),
    read("assets", "fonts", "IBMPlexMono-Medium.ttf"),
  ]);
  return [
    { name: "Archivo", data: archivo, weight: 300 as const },
    { name: "Plex Mono", data: mono, weight: 500 as const },
  ];
};

const asJpeg = (image: Buffer) =>
  `data:image/jpeg;base64,${image.toString("base64")}`;

/** The front page's share card: the room at night, lettered like its cover. */
export async function roomCard() {
  const [fonts, image] = await Promise.all([
    readFonts(),
    read("assets", "room.jpg"),
  ]);

  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        background: NIGHT,
        color: PAPER,
        fontFamily: "Archivo",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- drawn by next/og, not by a browser */}
      <img
        src={asJpeg(image)}
        alt=""
        width={ogSize.width}
        height={ogSize.height}
        style={{ position: "absolute", top: 0, left: 0 }}
      />
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          width: "100%",
          height: "100%",
          padding: "0 64px",
          background:
            "linear-gradient(to right, rgba(11,12,18,0.88), rgba(11,12,18,0) 62%)",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            fontSize: 84,
            lineHeight: 0.95,
            letterSpacing: -3,
          }}
        >
          {personalInfo.name.split(" ").map((word) => (
            <div key={word}>{word}</div>
          ))}
        </div>
        <div style={{ marginTop: 26, fontSize: 36 }}>{personalInfo.role}</div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            alignSelf: "flex-start",
            marginTop: 40,
            padding: "14px 22px",
            background: PAPER,
            color: INK,
            fontFamily: "Plex Mono",
            fontSize: 22,
          }}
        >
          Sit down. You’re the interviewer.
        </div>
      </div>
    </div>,
    { ...ogSize, fonts },
  );
}

/** The share card: lettering on the left, a real capture on the right. */
export async function shareCard({
  title,
  line,
  capture,
}: {
  title: string;
  line: string;
  /** Path of a JPEG inside /public. */
  capture: string;
}) {
  const [fonts, image] = await Promise.all([
    readFonts(),
    read("public", capture),
  ]);

  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        background: PAPER,
        color: INK,
        fontFamily: "Archivo",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          width: 500,
          padding: "56px 40px 52px 56px",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            fontFamily: "Plex Mono",
            fontSize: 22,
          }}
        >
          <div
            style={{ width: 12, height: 12, marginRight: 14, background: ACCENT }}
          />
          {personalInfo.role}
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 68, lineHeight: 1, letterSpacing: -2 }}>
            {title}
          </div>
          <div
            style={{
              marginTop: 24,
              fontSize: 28,
              lineHeight: 1.3,
              color: INK_SOFT,
            }}
          >
            {line}
          </div>
        </div>
        <div style={{ fontFamily: "Plex Mono", fontSize: 22 }}>
          {personalInfo.name}
        </div>
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          width: 700,
          borderLeft: `1px solid ${LINE}`,
          paddingLeft: 40,
          overflow: "hidden",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- drawn by next/og, not by a browser */}
        <img
          src={asJpeg(image)}
          alt=""
          width={800}
          height={500}
          style={{ border: `1px solid ${INK}`, objectFit: "cover" }}
        />
      </div>
    </div>,
    { ...ogSize, fonts },
  );
}
