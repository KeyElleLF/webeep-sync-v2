// Unit tests of the links shown on a course page: `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { groupLinks, sectionNote } from "../src/lib/course-links.ts";

function link(id, kind, section = "Materiali") {
  return {
    id,
    courseId: 1,
    moduleId: id,
    name: `Link ${id}`,
    section,
    url: `https://example.com/${id}`,
    kind,
    firstSeen: 0,
    seen: true,
  };
}

test("links are grouped as material, recordings, other, without empty groups", () => {
  const groups = groupLinks([link(1, "other"), link(2, "material"), link(3, "material")]);
  assert.deepEqual(
    groups.map((g) => [g.kind, g.links.map((l) => l.id)]),
    [
      ["material", [2, 3]],
      ["other", [1]],
    ],
  );
});

test("no links, no groups", () => {
  assert.deepEqual(groupLinks([]), []);
});

test("the section is hidden when it only repeats the group", () => {
  assert.equal(sectionNote(link(1, "material", "Materiali")), null);
  assert.equal(sectionNote(link(2, "recording", "Registrazioni")), null);
  assert.equal(sectionNote(link(3, "material", " materiali ")), null);
});

test("the section is kept when it says something the group does not", () => {
  assert.equal(sectionNote(link(1, "material", "Registrazioni")), "Registrazioni");
  assert.equal(sectionNote(link(2, "recording", "Introduzione")), "Introduzione");
  assert.equal(sectionNote(link(3, "other", "Progetto")), "Progetto");
  assert.equal(sectionNote(link(4, "other", "Materiali")), "Materiali");
});

test("an empty section shows nothing", () => {
  assert.equal(sectionNote(link(1, "other", "")), null);
  assert.equal(sectionNote(link(2, "other", "  ")), null);
});
