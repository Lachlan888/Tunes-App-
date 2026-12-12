import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import ts from "typescript"

type State = { status: string; message: string | null }
type Actions = {
  submitInlineLoreContribution: (state: State, data: FormData) => Promise<State>
  addPieceLoreEntry: (data: FormData) => Promise<void>
}

function fixture(options: { signedIn?: boolean; databaseError?: boolean; clientError?: boolean } = {}) {
  const inserts: unknown[] = []
  const events: unknown[][] = []
  const paths: string[] = []
  const compiled = ts.transpileModule(readFileSync(new URL("../lib/actions/piece-lore.ts", import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const loaded = { exports: {} as Actions }
  const dependencies: Record<string, unknown> = {
    "next/cache": { revalidatePath: (path: string) => paths.push(path) },
    "next/navigation": {},
    "@/lib/auth/roles": {},
    "@/lib/services/activity-events": { recordPieceLoreAddedEvent: async (...args: unknown[]) => { events.push(args) } },
    "@/lib/supabase/server": { createClient: async () => {
      if (options.clientError) throw new Error("Client unavailable")
      return {
        auth: { getUser: async () => ({ data: { user: options.signedIn === false ? null : { id: "signed-in-user" } } }) },
        from(table: string) {
          assert.equal(table, "piece_lore_entries")
          return { insert(row: unknown) {
            inserts.push(row)
            return { select: () => ({ single: async () => options.databaseError
              ? { data: null, error: { message: "Write failed" } }
              : { data: { id: 123 }, error: null } }) }
          } }
        },
      }
    } },
  }
  new Function("require", "module", "exports", "console", compiled)(
    (id: string) => { assert.ok(id in dependencies, id); return dependencies[id] }, loaded, loaded.exports, { error() {} }
  )
  return { ...loaded.exports, inserts, events, paths }
}

function form(values: Record<string, string> = {}) {
  const result = new FormData()
  for (const [key, value] of Object.entries({ piece_id: "42", category: "informant", entry_text: "  Double Dole String Band  ", redirect_to: "/library/42", ...values })) result.set(key, value)
  return result
}
const initial: State = { status: "idle", message: null }

test("inline metadata saves through the existing authenticated contribution path", async () => {
  const action = fixture()
  const state = await action.submitInlineLoreContribution(initial, form({ user_id: "untrusted-form-value" }))
  assert.deepEqual(state, { status: "saved", message: null })
  assert.deepEqual(action.inserts, [{ piece_id: 42, user_id: "signed-in-user", category: "informant", entry_text: "Double Dole String Band" }])
  assert.deepEqual(action.events, [["signed-in-user", 42, 123]])
  assert.ok(action.paths.includes("/library/42"))
})

test("missing sign-in and invalid fields return a useful error without writing", async () => {
  const invalidValues: Array<Record<string, string>> = [{ category: "unsupported" }, { entry_text: "   " }, { piece_id: "-1" }, { piece_id: "1.5" }]
  for (const values of invalidValues) {
    const action = fixture()
    assert.equal((await action.submitInlineLoreContribution(initial, form(values))).status, "rejected")
    assert.equal(action.inserts.length, 0)
  }
  const anonymous = fixture({ signedIn: false })
  assert.equal((await anonymous.submitInlineLoreContribution(initial, form())).status, "rejected")
  assert.equal(anonymous.inserts.length, 0)
})

test("write failures and exceptions remain recoverable and do not report success", async () => {
  for (const options of [{ databaseError: true }, { clientError: true }]) {
    const action = fixture(options)
    const state = await action.submitInlineLoreContribution(initial, form())
    assert.equal(state.status, "rejected")
    assert.ok(state.message)
    assert.equal(action.events.length, 0)
    assert.equal(action.paths.length, 0)
  }
})

test("existing callers retain a void-returning add action", async () => {
  const action = fixture()
  assert.equal(await action.addPieceLoreEntry(form()), undefined)
  assert.equal(action.inserts.length, 1)
})
