/** Two pictures small enough to be drawn here instead of downloaded. */
import { CanvasTexture } from "three";

function drawn(
  width: number,
  height: number,
  draw: (pen: CanvasRenderingContext2D, font: string) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const pen = canvas.getContext("2d")!;
  draw(pen, getComputedStyle(document.body).fontFamily);
  return new CanvasTexture(canvas);
}

/** Written on the wall in paint that shines in the dark. */
export const paintedMessage = () =>
  drawn(1024, 348, (pen, font) => {
    pen.fillRect(0, 0, 1024, 348);
    pen.fillStyle = "#fff";
    pen.textAlign = "center";
    pen.filter = "blur(1.5px)";
    pen.translate(512, 174);
    pen.rotate(-0.045);
    pen.font = `600 104px ${font}`;
    pen.fillText("Have you looked", 0, -18);
    pen.fillText("behind the chair?", 0, 102);
  });

/** What the televisions show when there is no programme. */
export function testCard() {
  const texture = drawn(1024, 768, (pen, font) => {
    const bars = ["#f3f3ee", "#e8c94a", "#4fb3bf", "#5fae57", "#b0508f", "#e2412b", "#1b2b9b"];
    bars.forEach((colour, i) => {
      pen.fillStyle = colour;
      pen.fillRect((i * 1024) / bars.length, 0, 1024 / bars.length + 1, 560);
    });
    pen.fillStyle = "#0b0c12";
    pen.fillRect(0, 560, 1024, 208);
    pen.fillStyle = "#f3f3ee";
    pen.font = `600 76px ${font}`;
    pen.textAlign = "center";
    pen.fillText("Please stand by", 512, 690);
  });
  // The screens read their pictures from the top, like the downloaded ones.
  texture.flipY = false;
  return texture;
}
