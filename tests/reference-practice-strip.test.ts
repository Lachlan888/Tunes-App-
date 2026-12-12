import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"

const source = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8")
const menu = source("components/library/TuneDetailActionMenu.tsx")
const modal = source("components/library/TunePracticeReviewModal.tsx")
const workspace = source("components/reference-media/ReferencePracticeWorkspace.tsx")
const dock = source("components/session-dock/SessionDock.tsx")
const page = source("app/library/[id]/reference-media/page.tsx")
const css = source("app/globals.css")

test("reference playback has one title action menu and no separate practice strip", () => {
  assert.match(page, /<TuneDetailHeaderActions data=\{tuneDetail\} redirectTo=\{redirectTo\} isReference/)
  assert.doesNotMatch(workspace, /ReferencePracticeStrip|practiceStrip/)
  assert.match(dock, /model\.context === "reference-media" && "hidden"/)
  assert.match(menu, /<LibraryTuneCardActions/)
  assert.match(menu, /id: "mark-practised", label: "Mark practised"/)
  assert.doesNotMatch(menu, /<button/)
})

test("practice ratings keep formal review and diary-only save paths", () => {
  for (const label of ["Rough", "Shaky", "Solid"]) assert.match(modal, new RegExp(label))
  assert.match(modal, /action=\{userPiece \? outcome.formalAction : logTunePracticeCheck\}/)
  assert.match(modal, /name="userPieceId" value=\{userPiece.id\}/)
  assert.match(modal, /name="piece_id" value=\{piece.id\}/)
  assert.match(modal, /name="practice_outcome"/)
})

test("reference pages reserve no duplicate dock space on mobile", () => {
  assert.match(workspace, /document.documentElement.dataset.referencePractice = "active"/)
  assert.match(css, /html\[data-session-dock="active"\]\[data-reference-practice="active"\] \{\s*--session-dock-space: 0px;/)
})
