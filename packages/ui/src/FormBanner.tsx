import type { FormBanner as Banner } from "@conferencesuite/core/forms/types";
import { ui } from "./classes";

/**
 * The form's banner, as the first child of its card so it spans the card edge to edge
 * (the card supplies the rounded top corners; only the bottom has space). It is a picture,
 * not content to pick up: it can't be selected, dragged or long-pressed, and an empty `alt`
 * (decorative) keeps it out of the reading order. Renders nothing when the form has none.
 */
export function FormBanner({ banner }: { banner?: Banner | null }) {
  if (!banner?.url) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a plain image from the suite's public files host
    <img
      src={banner.url}
      alt={banner.alt}
      draggable={false}
      onDragStart={(e) => e.preventDefault()}
      onContextMenu={(e) => e.preventDefault()}
      className={ui.banner}
      data-testid="form-banner"
    />
  );
}
