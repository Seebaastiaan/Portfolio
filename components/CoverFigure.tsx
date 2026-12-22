import { cover } from "@/lib/data";
import Screenshot from "./Screenshot";

/** Fig. 0: one real interface on the cover, linked to its project below. */
export default function CoverFigure() {
  return (
    <figure>
      <a href={cover.href} className="frame block">
        <i className="mark tl" />
        <i className="mark tr" />
        <i className="mark bl" />
        <i className="mark br" />
        <Screenshot
          media={cover.media}
          sizes="(min-width: 1360px) 600px, (min-width: 1024px) calc(50vw - 80px), calc(100vw - 40px)"
          priority
        />
      </a>
      <figcaption className="anno mt-4 text-ink-soft">
        <span className="font-medium text-ink">Fig. 0</span> {cover.caption}{" "}
        <a href={cover.href} className="link text-ink">
          See the project <span aria-hidden>↓</span>
        </a>
      </figcaption>
    </figure>
  );
}
