/* eslint-disable @typescript-eslint/no-explicit-any -- Dynamic JSX fixture evaluates component props and server action references. */
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import ts from "typescript"

type Element = { type: string; props: Record<string, any> }
const jsx = (type: string, props: Record<string, any>): Element => ({ type, props })

function component(path: string, dependencies: Record<string, unknown>, state: unknown[] = []) {
  let cursor = 0
  const compiled = ts.transpileModule(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText
  const loaded = { exports: {} as { default: (props: any) => Element } }
  new Function("require", "module", "exports", compiled)((id: string) => {
    if (id === "react/jsx-runtime") return { jsx, jsxs: jsx, Fragment: "fragment" }
    if (id === "react") return {
      useState(initial: unknown) {
        const index = cursor++
        if (!(index in state)) state[index] = initial
        return [state[index], (value: unknown) => { state[index] = value }]
      },
      useCallback: (callback: unknown) => callback,
    }
    if (id in dependencies) return dependencies[id]
    throw new Error(`Unexpected dependency ${id}`)
  }, loaded, loaded.exports)
  return (props: any) => { cursor = 0; return loaded.exports.default(props) }
}

function nodes(value: any): Element[] {
  if (Array.isArray(value)) return value.flatMap(nodes)
  if (!value || typeof value !== "object" || !("props" in value)) return []
  return [value, ...nodes(value.props.children)]
}

const piece = { id: 42, title: "Jackadgery Gap", key: "D", style: "Reel", composer: "Traditional", reference_url: "https://example.com", time_signature: "4/4" }
const userPiece = { id: 7, piece_id: 42, stage: 6 }

test("one header menu opens list, review and management dialogs with the current tune", () => {
  const render = component("components/library/TuneDetailActionMenu.tsx", {
    "@/components/AddToListModal": { default: "list-modal" },
    "@/components/library/LibraryTuneCardActions": { default: "actions" },
    "@/components/library/TunePracticeReviewModal": { default: "review-modal" },
    "@/components/ui/ResponsiveModal": { default: "manage-modal" },
    "@/components/ui/buttonStyles": { buttonStyles: { secondary: "button" } },
  })
  const props = { piece, userPiece, isKnown: false, learningLists: [{ id: 3 }], learningListItems: [{ learning_list_id: 3, piece_id: 42 }], practiceDiaryEnabled: false, redirectTo: "/library/42", children: "moderator editor" }
  let tree = nodes(render(props))
  const actions = tree.find(node => node.type === "actions")!.props
  assert.equal(actions.activeUserPieceId, 7)
  assert.equal(actions.showOpenTune, false)
  assert.equal(tree.filter(node => node.type === "button").length, 0)
  actions.extraActions.find((action: any) => action.id === "mark-practised").onSelect()
  tree = nodes(render(props))
  assert.equal(tree.find(node => node.type === "review-modal")!.props.isOpen, true)
  assert.equal(tree.find(node => node.type === "review-modal")!.props.userPiece.id, 7)
  actions.onOpenAddToList()
  tree = nodes(render(props))
  assert.deepEqual(tree.find(node => node.type === "list-modal")!.props.existingListIds, [3])
  actions.extraActions.find((action: any) => action.id === "manage").onSelect()
  tree = nodes(render(props))
  assert.equal(tree.find(node => node.type === "manage-modal")!.props.isOpen, true)
  assert.equal(tree.find(node => node.type === "manage-modal")!.props.children, "moderator editor")
})

test("moderators and admins retain direct catalogue editing, regular users request corrections", () => {
  const dependencies = {
    "next/link": { default: "link" },
    "@/components/library/RequestTuneEditForm": { default: "request-form" },
    "@/components/music/KeyPickerField": { default: "key-picker" },
    "@/components/SubmitButton": { default: "submit" },
    "@/components/ui/ResponsiveModal": { default: "modal" },
    "@/components/ui/buttonStyles": { buttonStyles: {}, joinClasses: (...values: string[]) => values.join(" ") },
    "@/lib/actions/moderation": {},
    "@/lib/actions/pieces": {},
    "@/lib/music/time-signatures": {},
  }
  for (const role of ["user", "moderator", "admin"]) {
    const render = component("components/library/TuneCanonicalDetailsCard.tsx", dependencies)
    const buttons = nodes(render({ piece, redirectTo: "/library/42", styleOptions: [], composerProfile: null, composerProfileOptions: [], currentUserRole: role }))
      .filter(node => node.type === "button").map(node => node.props.children)
    assert.equal(buttons.includes("Edit shared tune details"), role !== "user")
    assert.equal(buttons.includes("Request correction"), role === "user")
  }
})

test("Mark practised submits formal reviews for active practice and diary checks for other tunes", () => {
  const rough = () => undefined
  const diary = () => undefined
  const render = component("components/library/TunePracticeReviewModal.tsx", {
    "@/components/SubmitButton": { default: "submit" },
    "@/components/ui/ResponsiveModal": { default: "modal" },
    "@/components/ui/buttonStyles": { buttonStyles: {}, joinClasses: () => "" },
    "@/lib/actions/practice-diary": { logTunePracticeCheck: diary },
    "@/lib/actions/reviews": { markFailed: rough, markShaky: () => undefined, markSolid: () => undefined },
  })
  for (const active of [userPiece, null]) {
    const tree = nodes(render({ piece, userPiece: active, redirectTo: "/library/42", isOpen: true, onClose() {} }))
    assert.equal(tree.filter(node => node.type === "form").length, 3)
    assert.equal(tree.find(node => node.type === "form")!.props.action, active ? rough : diary)
    const inputs = tree.filter(node => node.type === "input").map(node => node.props)
    assert.ok(inputs.some(input => input.name === (active ? "userPieceId" : "piece_id") && input.value === (active ? 7 : 42)))
  }
})


test("the tune information grid shows each entry once, includes missing fields and preserves permissions", () => {
  const dependencies = {
    "next/link": { default: "link" },
    "@/components/SubmitButton": { default: "submit" },
    "@/components/ui/buttonStyles": { buttonStyles: {} },
    "@/lib/actions/piece-lore": {},
  }
  const entries = [
    { id: 1, category: "region", entry_text: "Naarm", user_id: "other" },
    { id: 2, category: "informant", entry_text: "Double Dole String Band", user_id: "other" },
    { id: 3, category: "alternate_title", entry_text: "ACAB", user_id: "other" },
    { id: 4, category: "story_folklore_note", entry_text: "A festival story", user_id: "other" },
  ]
  for (const role of ["user", "moderator", "admin"]) {
    const render = component("components/library/PieceLoreSection.tsx", dependencies)
    const tree = nodes(render({ pieceId: 42, loreEntries: entries, profileMap: {}, currentUserId: "me", currentUserRole: role, alternateTitles: "ACAB; Different title" }))
    const paragraphs = tree.filter(node => node.type === "p").map(node => node.props.children)
    for (const entry of entries) assert.equal(paragraphs.filter(text => text === entry.entry_text).length, 1)
    assert.equal(tree.filter(node => node.type === "li" && node.props.children === "ACAB").length, 0)
    assert.equal(tree.filter(node => node.type === "li" && node.props.children === "Different title").length, 1)
    const fields = tree.filter(node => node.props.category && "hasValue" in node.props)
    assert.equal(fields.length, 6)
    assert.equal(fields.find(node => node.props.category === "collector")!.props.hasValue, false)
    assert.equal(fields.find(node => node.props.category === "informant")!.props.hasValue, true)
    const editButtons = tree.filter(node => node.type === "button" && node.props.children === "Edit")
    const reports = tree.filter(node => node.type === "button" && node.props.children === "Report")
    const deletes = tree.filter(node => node.type === "submit" && node.props.label === "Delete")
    assert.equal(editButtons.length, role === "user" ? 0 : 4)
    assert.equal(reports.length, role === "user" ? 4 : 0)
    assert.equal(deletes.length, role === "user" ? 0 : 4)
  }
})
