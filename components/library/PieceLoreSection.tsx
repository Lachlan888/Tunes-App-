"use client"

import Link from "next/link"
import { useActionState, useState } from "react"
import SubmitButton from "@/components/SubmitButton"
import { buttonStyles } from "@/components/ui/buttonStyles"
import {
  submitInlineLoreContribution,
  type InlineLoreContributionState,
  deletePieceLoreEntry,
  reportPieceLoreEntry,
  updatePieceLoreEntry,
} from "@/lib/actions/piece-lore"
import type { UserRole } from "@/lib/types"

export type PieceLoreCategory =
  | "region"
  | "informant"
  | "collector"
  | "alternate_title"
  | "tune_family"
  | "story_folklore_note"

export type PieceLoreEntry = {
  id: number
  category: PieceLoreCategory
  entry_text: string
  created_at: string
  user_id: string
}

type LoreAuthor = {
  displayName: string
  username: string | null
}

type PieceLoreSectionProps = {
  pieceId: number
  loreEntries: PieceLoreEntry[]
  profileMap: Record<string, LoreAuthor>
  currentUserId: string
  currentUserRole: UserRole
  alternateTitles?: string | null
}

type LoreModalMode =
  | {
      type: "edit"
      entry: PieceLoreEntry
    }
  | {
      type: "report"
      entry: PieceLoreEntry
    }
  | null

const LORE_CATEGORY_OPTIONS: {
  value: PieceLoreCategory
  label: string
}[] = [
  { value: "region", label: "Region" },
  { value: "informant", label: "Source" },
  { value: "collector", label: "Collector" },
  { value: "alternate_title", label: "Alternate title" },
  { value: "tune_family", label: "Tune family" },
  { value: "story_folklore_note", label: "Story / folklore note" },
]

const LORE_CATEGORY_LABELS: Record<PieceLoreCategory, string> = {
  region: "Region",
  informant: "Source",
  collector: "Collector",
  alternate_title: "Alternate titles",
  tune_family: "Tune family",
  story_folklore_note: "Story / folklore notes",
}

const inputClassName =
  "w-full rounded-control border border-hairline bg-surface-paper px-4 py-3 text-sm text-text-primary outline-none transition placeholder:text-text-muted focus:ring-2 focus:ring-[var(--focus-ring)]"

function canUseModeratorTools(role: UserRole) {
  return role === "moderator" || role === "admin"
}

function groupLoreEntries(entries: PieceLoreEntry[]) {
  return LORE_CATEGORY_OPTIONS.map((category) => ({
    category: category.value,
    label: LORE_CATEGORY_LABELS[category.value],
    entries: entries.filter((entry) => entry.category === category.value),
  }))
}

function ModalShell({
  title,
  description,
  children,
  onClose,
}: {
  title: string
  description: string
  children: React.ReactNode
  onClose: () => void
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/35 px-4 py-8 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-sheet border border-hairline bg-surface-paper p-6 shadow-material-floating">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="mt-2 text-3xl font-bold tracking-tight text-text-primary">
              {title}
            </h3>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
              {description}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={buttonStyles.secondary}
          >
            Close
          </button>
        </div>

        <div className="mt-6">{children}</div>
      </div>
    </div>
  )
}

function AuthorLink({ author }: { author: LoreAuthor }) {
  if (!author.username) {
    return <>{author.displayName}</>
  }

  return (
    <Link
      href={`/users/${encodeURIComponent(author.username)}`}
      className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
    >
      {author.displayName}
    </Link>
  )
}

function InlineLoreEditor({ pieceId, category, label, hasValue }: {
  pieceId: number
  category: PieceLoreCategory
  label: string
  hasValue: boolean
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState("")
  const [state, action, pending] = useActionState(
    async (previous: InlineLoreContributionState, formData: FormData) => {
      const result = await submitInlineLoreContribution(previous, formData)
      if (result.status === "saved") { setDraft(""); setEditing(false) }
      return result
    },
    { status: "idle", message: null } as InlineLoreContributionState
  )
  const fieldId = `tune-detail-${pieceId}-${category}`
  if (!editing) return <button type="button" onClick={() => setEditing(true)}
    className="min-h-11 rounded-control px-2 text-left text-sm font-semibold text-action-primary underline decoration-dotted underline-offset-4 focus-visible:outline-2">
    {hasValue ? `Add another ${label.toLowerCase()}` : `Not recorded — add ${label.toLowerCase()}`}
  </button>
  return <form action={action} className="mt-2 space-y-2" aria-busy={pending}>
    <input type="hidden" name="piece_id" value={pieceId} />
    <input type="hidden" name="redirect_to" value={`/library/${pieceId}`} />
    <input type="hidden" name="category" value={category} />
    <label htmlFor={fieldId} className="sr-only">{label}</label>
    {category === "story_folklore_note" ? <textarea id={fieldId} name="entry_text" rows={4}
      className={inputClassName} value={draft} onChange={event => setDraft(event.target.value)} required autoFocus aria-describedby={state.message ? `${fieldId}-message` : undefined} />
      : <input id={fieldId} name="entry_text" type="text" className={inputClassName} value={draft} onChange={event => setDraft(event.target.value)}
        required autoFocus aria-describedby={state.message ? `${fieldId}-message` : undefined} />}
    <div className="flex flex-wrap items-center gap-2">
      <SubmitButton label="Save" pendingLabel="Saving…" disabled={!draft.trim()} className={buttonStyles.primary} />
      <button type="button" disabled={pending} onClick={() => { setDraft(""); setEditing(false) }} className={buttonStyles.text}>Cancel</button>
    </div>
    {state.message ? <p id={`${fieldId}-message`} role="alert" className="text-sm text-action-destructive">{state.message}</p> : null}
  </form>
}

export default function PieceLoreSection({
  pieceId,
  loreEntries,
  profileMap,
  currentUserId,
  currentUserRole,
  alternateTitles,
}: PieceLoreSectionProps) {
  const [modalMode, setModalMode] = useState<LoreModalMode>(null)
  const groupedLoreEntries = groupLoreEntries(loreEntries)
  const isModerator = canUseModeratorTools(currentUserRole)
  const existingAliases = new Set(loreEntries.filter(entry => entry.category === "alternate_title")
    .map(entry => entry.entry_text.trim().toLocaleLowerCase()))
  const additionalAliases = Array.from(new Set((alternateTitles ?? "").split(/[;,|]/)
    .map(value => value.trim()).filter(value => value && !existingAliases.has(value.toLocaleLowerCase()))))

  return (
    <section className="min-w-0">
      <div className="grid gap-x-6 md:grid-cols-2">
        {groupedLoreEntries.map((group) => {
          const aliases = group.category === "alternate_title" ? additionalAliases : []
          const hasValue = group.entries.length > 0 || aliases.length > 0
          const label = LORE_CATEGORY_OPTIONS.find(option => option.value === group.category)!.label
          return <section key={group.category} className={`min-w-0 border-b border-hairline py-3 ${group.category === "story_folklore_note" ? "md:col-span-2" : ""}`}>
            <h3 className="text-xs font-semibold text-text-muted">{group.label}</h3>
            <ul className="divide-y divide-hairline">
                {group.entries.map((entry) => {
                  const author = profileMap[entry.user_id] ?? {
                    displayName: "Unknown player",
                    username: null,
                  }

                  const isOwnEntry = entry.user_id === currentUserId
                  const canDeleteEntry = isOwnEntry || isModerator

                  return (
                    <li
                      key={entry.id}
                      className="py-2"
                    >
                      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <p className="whitespace-pre-wrap break-words text-sm leading-6 text-foreground">
                            {entry.entry_text}
                          </p>

                          <p className="mt-1 text-xs text-text-muted">
                            Added by <AuthorLink author={author} />
                          </p>
                        </div>

                        <div className="flex flex-shrink-0 flex-wrap justify-end gap-2">
                          {isModerator ? (
                            <button
                              type="button"
                              onClick={() =>
                                setModalMode({
                                  type: "edit",
                                  entry,
                                })
                              }
                              className={buttonStyles.secondary}
                            >
                              Edit
                            </button>
                          ) : null}

                          {!isOwnEntry && !isModerator ? (
                            <button
                              type="button"
                              onClick={() =>
                                setModalMode({
                                  type: "report",
                                  entry,
                                })
                              }
                              className={buttonStyles.secondary}
                            >
                              Report
                            </button>
                          ) : null}

                          {canDeleteEntry ? (
                            <form
                              action={deletePieceLoreEntry}
                              onSubmit={(event) => {
                                const confirmed = window.confirm(
                                  "Delete this lore entry?"
                                )
                                if (!confirmed) event.preventDefault()
                              }}
                            >
                              <input
                                type="hidden"
                                name="piece_id"
                                value={pieceId}
                              />
                              <input
                                type="hidden"
                                name="redirect_to"
                                value={`/library/${pieceId}`}
                              />
                              <input
                                type="hidden"
                                name="lore_entry_id"
                                value={entry.id}
                              />

                              <SubmitButton
                                label="Delete"
                                pendingLabel="Deleting..."
                                className={buttonStyles.destructiveSecondary}
                              />
                            </form>
                          ) : null}
                        </div>
                      </div>
                    </li>
                  )
                })}
              {aliases.map(alias => <li key={alias} className="py-2 text-sm text-text-primary">{alias}</li>)}
            </ul>
            <InlineLoreEditor pieceId={pieceId} category={group.category} label={label} hasValue={hasValue} />
          </section>
        })}
      </div>

      {modalMode?.type === "edit" ? (
        <ModalShell
          title="Edit lore entry"
          description="Edit the existing lore entry. The current category and text are prefilled."
          onClose={() => setModalMode(null)}
        >
          <form action={updatePieceLoreEntry} className="space-y-3">
            <input type="hidden" name="piece_id" value={pieceId} />
            <input
              type="hidden"
              name="redirect_to"
              value={`/library/${pieceId}`}
            />
            <input
              type="hidden"
              name="lore_entry_id"
              value={modalMode.entry.id}
            />

            <select
              name="category"
              defaultValue={modalMode.entry.category}
              className={inputClassName}
              required
            >
              {LORE_CATEGORY_OPTIONS.map((category) => (
                <option key={category.value} value={category.value}>
                  {category.label}
                </option>
              ))}
            </select>

            <textarea
              name="entry_text" aria-label="Tune lore"
              rows={6}
              defaultValue={modalMode.entry.entry_text}
              className={inputClassName}
              required
            />

            <textarea
              name="moderator_note"
              rows={3}
              placeholder="Optional moderator note"
              className={inputClassName}
            />

            <div className="grid gap-2 pt-2">
              <SubmitButton
                label="Save lore entry"
                pendingLabel="Saving..."
                className={`w-full ${buttonStyles.primary}`}
              />

              <button
                type="button"
                onClick={() => setModalMode(null)}
                className={`w-full ${buttonStyles.secondary}`}
              >
                Cancel
              </button>
            </div>
          </form>
        </ModalShell>
      ) : null}

      {modalMode?.type === "report" ? (
        <ModalShell
          title="Report lore entry"
          description="Send this lore entry to moderators for review. Explain what seems wrong, duplicated, misleading, or inappropriate."
          onClose={() => setModalMode(null)}
        >
          <div className="mb-4 border-y border-hairline py-4">
            <p className="text-xs font-semibold text-text-muted">
              Reported entry
            </p>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-foreground">
              {modalMode.entry.entry_text}
            </p>
          </div>

          <form action={reportPieceLoreEntry} className="space-y-3">
            <input type="hidden" name="piece_id" value={pieceId} />
            <input
              type="hidden"
              name="redirect_to"
              value={`/library/${pieceId}`}
            />
            <input
              type="hidden"
              name="lore_entry_id"
              value={modalMode.entry.id}
            />

            <select name="reason" defaultValue="" className={inputClassName} required>
              <option value="">Choose a reason</option>
              <option value="incorrect">Incorrect</option>
              <option value="duplicate">Duplicate</option>
              <option value="misleading">Misleading</option>
              <option value="inappropriate">Inappropriate</option>
              <option value="other">Other</option>
            </select>

            <textarea
              name="details"
              rows={5}
              placeholder="What should moderators look at?"
              className={inputClassName}
            />

            <div className="grid gap-2 pt-2">
              <SubmitButton
                label="Submit lore report"
                pendingLabel="Reporting..."
                className={`w-full ${buttonStyles.primary}`}
              />

              <button
                type="button"
                onClick={() => setModalMode(null)}
                className={`w-full ${buttonStyles.secondary}`}
              >
                Cancel
              </button>
            </div>
          </form>
        </ModalShell>
      ) : null}
    </section>
  )
}
