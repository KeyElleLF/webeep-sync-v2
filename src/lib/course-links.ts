// The links of one course, as its page shows them: grouped by kind, in a fixed order. Pure (type
// imports only), so `npm test` can run it directly with Node.
import type { CourseLink, LinkKind } from "./api";

export interface LinkGroup {
  kind: LinkKind;
  links: CourseLink[];
}

/** Material and recordings first: what a student opens while studying. */
export const LINK_KINDS: LinkKind[] = ["material", "recording", "other"];

/** The WeBeep section each kind usually comes from (contents are always in Italian). */
const USUAL_SECTION: Partial<Record<LinkKind, string>> = {
  material: "Materiali",
  recording: "Registrazioni",
};

/** The non-empty groups of a course's links, keeping the order the links came in. */
export function groupLinks(links: CourseLink[]): LinkGroup[] {
  return LINK_KINDS.map((kind) => ({ kind, links: links.filter((l) => l.kind === kind) })).filter(
    (g) => g.links.length > 0,
  );
}

/**
 * The WeBeep section worth showing next to a link: none when it only repeats the group (a
 * material link in "Materiali"), the section otherwise ("Progetto", or material in "Registrazioni").
 */
export function sectionNote(link: CourseLink): string | null {
  const section = link.section.trim();
  if (!section) return null;
  const usual = USUAL_SECTION[link.kind];
  return usual && usual.toLowerCase() === section.toLowerCase() ? null : section;
}
