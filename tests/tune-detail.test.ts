import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import {
  getLegacyTuneDetailHash,
  getTuneDetailHref,
  resolveTuneDetailView,
} from "../lib/tune-detail-view.ts"

test("tune detail has separate history, Info and Reference routes", () => {
  assert.equal(resolveTuneDetailView(undefined), "info")
  assert.equal(resolveTuneDetailView("info"), "info")
  assert.equal(resolveTuneDetailView("history"), "history")
  assert.equal(resolveTuneDetailView(["history", "info"]), "history")
  assert.equal(getTuneDetailHref(42, "history"), "/library/42?view=history")
  assert.equal(resolveTuneDetailView("practice"), "history")
  assert.equal(resolveTuneDetailView("reference"), "reference")
  assert.equal(resolveTuneDetailView("about"), "info")
  assert.equal(resolveTuneDetailView(["about", "reference"]), "info")
  assert.equal(resolveTuneDetailView("community"), "info")
  assert.equal(resolveTuneDetailView("overview"), "info")
  assert.equal(resolveTuneDetailView("unexpected"), "info")
  assert.equal(getTuneDetailHref(42, "info"), "/library/42")
  assert.equal(getTuneDetailHref(42, "reference"), "/library/42/reference-media")
  assert.equal(getLegacyTuneDetailHash("practice"), "#practice")
  assert.equal(getLegacyTuneDetailHash("about"), "#catalogue")
  assert.equal(getLegacyTuneDetailHash("community"), "#community")
  assert.equal(getLegacyTuneDetailHash("overview"), "")
})

test("the tune identity and three views use one header action menu", () => {
  const page = readFileSync(
    new URL("../app/library/[id]/page.tsx", import.meta.url),
    "utf8"
  )
  const navigation = readFileSync(
    new URL("../components/library/TuneDetailViewNav.tsx", import.meta.url),
    "utf8"
  )
  const headerActions = readFileSync(
    new URL("../components/library/TuneDetailHeaderActions.tsx", import.meta.url), "utf8"
  )

  assert.match(page, /<TuneIdentity/)
  assert.match(page, /informant: "Source"/)
  assert.match(page, /<InfoView/)
  assert.match(page, /activeView === "reference"/)
  assert.doesNotMatch(page, /<AboutView/)
  assert.match(page, /redirect\(getReferencePracticeHref/)
  assert.doesNotMatch(page, /function ReferenceView/)
  assert.match(page, /typedReviewHistory/)
  assert.match(page, /Already in practice/)
  assert.doesNotMatch(navigation, /label: "Overview"/)
  assert.doesNotMatch(navigation, /label: "Community"/)
  assert.match(navigation, /label: "My practice history"/)
  assert.match(navigation, /buttonStyles.primary : buttonStyles.secondary/)
  assert.doesNotMatch(navigation, /border-b|border-t|border-y/)
  assert.match(page, /activeView === "history" \? <MyPracticeHistoryView/)
  const historyView = page.slice(page.indexOf("function MyPracticeHistoryView"), page.indexOf("function InfoView"))
  const infoView = page.slice(page.indexOf("function InfoView"), page.indexOf("export default async"))
  assert.match(historyView, /TunePrivateNotesSection/)
  assert.match(historyView, /TunePracticeHistorySection/)
  assert.doesNotMatch(historyView, /CatalogueContext/)
  assert.match(infoView, /CatalogueContext/)
  assert.doesNotMatch(infoView, /TunePrivateNotesSection|TunePracticeHistorySection/)
  assert.match(navigation, /label: "Info"/)
  assert.match(navigation, /label: "Reference"/)
  assert.doesNotMatch(navigation, /label: "About"/)
  assert.match(page, /<TuneDetailHeaderActions/)
  assert.doesNotMatch(page, /TuneDetailSessionDock|PracticeProgress|Open Practice queue|PersonalPracticeSection|Review schedule|Last result/)
  assert.match(headerActions, /<TuneDetailActionMenu/)
  assert.match(headerActions, /currentUserRole=\{data.currentUserRole\}/)
})

test("Manage and route recovery expose permission-safe tune actions", () => {
  const canonicalDetails = readFileSync(
    new URL(
      "../components/library/TuneCanonicalDetailsCard.tsx",
      import.meta.url
    ),
    "utf8"
  )
  const pageOptions = readFileSync(
    new URL("../components/library/TuneDetailActionMenu.tsx", import.meta.url),
    "utf8"
  )
  const loading = readFileSync(
    new URL("../app/library/[id]/loading.tsx", import.meta.url),
    "utf8"
  )
  const error = readFileSync(
    new URL("../app/library/[id]/error.tsx", import.meta.url),
    "utf8"
  )
  const notFound = readFileSync(
    new URL("../app/library/[id]/not-found.tsx", import.meta.url),
    "utf8"
  )

  assert.match(pageOptions, /label: "Manage tune"/)
  assert.match(canonicalDetails, /Report possible duplicate/)
  assert.match(canonicalDetails, /Request correction/)
  assert.match(canonicalDetails, /Edit shared tune details/)
  assert.match(canonicalDetails, /Delete shared tune for everyone/)
  assert.match(canonicalDetails, /isModerator/)
  assert.match(loading, /aria-busy="true"/)
  assert.match(error, /onPrimaryAction=\{reset\}/)
  assert.match(notFound, /name="q"/)
  assert.match(notFound, /Back to Tunes/)
})

test("About exposes fill-once tune details inline with explicit save and cancel", () => {
  const page = readFileSync(
    new URL("../app/library/[id]/page.tsx", import.meta.url),
    "utf8"
  )
  const inlineDetails = readFileSync(
    new URL("../components/library/TuneInlineDetails.tsx", import.meta.url),
    "utf8"
  )

  assert.match(page, /<TuneInlineDetails/)
  assert.match(inlineDetails, /submitInlinePieceContribution/)
  assert.match(inlineDetails, /Not recorded — add/)
  assert.match(inlineDetails, /label="Save"/)
  assert.match(inlineDetails, />\s*Cancel\s*</)
  assert.match(inlineDetails, /value=\{draft\}/)
  assert.doesNotMatch(inlineDetails, /Need to correct a populated field|corrections are logged/)
  assert.doesNotMatch(inlineDetails, /onBlur=/)
})

test("About keeps creator and contributor credits quiet, distinct, and privacy-safe", () => {
  const page = readFileSync(
    new URL("../app/library/[id]/page.tsx", import.meta.url),
    "utf8"
  )
  const loader = readFileSync(
    new URL("../lib/loaders/tune-detail/attribution.ts", import.meta.url),
    "utf8"
  )

  assert.match(page, /Added by/)
  assert.doesNotMatch(page, /creator not recorded|Catalogue contribution credit is separate/)
  assert.match(page, /Field contribution credits/)
  assert.match(loader, /piece_field_contributions/)
  assert.match(loader, /show_identity/)
  assert.match(loader, /Private player/)
  assert.match(loader, /Unknown player/)
})

test("view-scoped loading keeps shared identity data stable", () => {
  const loader = readFileSync(
    new URL("../lib/loaders/tune-detail.ts", import.meta.url),
    "utf8"
  )
  const practiceHistory = readFileSync(
    new URL(
      "../lib/loaders/tune-detail/practice-history.ts",
      import.meta.url
    ),
    "utf8"
  )

  assert.match(loader, /needsComments = scope === "info"/)
  assert.match(loader, /needsPracticeHistory = scope === "history"/)
  assert.match(loader, /loadTuneLinks/)
  assert.match(practiceHistory, /typedReviewHistory/)
  assert.match(practiceHistory, /resulting_stage/)
})


test("Info shows labelled tune fields and one visible lore and discussion area", () => {
  const page = readFileSync(new URL("../app/library/[id]/page.tsx", import.meta.url), "utf8")
  const inlineDetails = readFileSync(new URL("../components/library/TuneInlineDetails.tsx", import.meta.url), "utf8")
  const info = page.slice(page.indexOf("function CatalogueContext"), page.indexOf("function MyPracticeHistoryView"))
  assert.doesNotMatch(info, /Provenance|Confidence|Basis|Catalogue context|Community sources|Recent discussion|<details|<summary/)
  assert.match(info, /value: entry.entry_text/)
  assert.match(info, /sourceDetails=\{sourceDetails\}/)
  assert.equal((info.match(/<PieceLoreSection/g) ?? []).length, 1)
  assert.equal((info.match(/<PieceCommentsSection/g) ?? []).length, 1)
  assert.ok(info.indexOf('<div id="community"') > info.indexOf("</TuneInlineDetails>"))
  assert.match(inlineDetails, /label: "Composer"/)
  assert.match(inlineDetails, /sourceDetails.map/)
  assert.doesNotMatch(inlineDetails, /Need to correct a populated field|Missing shared details can be filled once/)
})
