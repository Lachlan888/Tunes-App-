import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import type { ReactNode } from "react"
import PieceCommentsSection from "@/components/library/PieceCommentsSection"
import PieceLoreSection from "@/components/library/PieceLoreSection"
import TuneDetailHeaderActions from "@/components/library/TuneDetailHeaderActions"
import TuneInlineDetails from "@/components/library/TuneInlineDetails"
import TuneDetailViewNav from "@/components/library/TuneDetailViewNav"
import TunePrivateNotesSection from "@/components/library/TunePrivateNotesSection"
import TunePracticeHistorySection from "@/components/practice-diary/TunePracticeHistorySection"
import TuneIdentity from "@/components/tunes/TuneIdentity"
import SectionHeader from "@/components/ui/SectionHeader"
import StatusMark from "@/components/ui/StatusMark"
import { upsertUserPieceNotes } from "@/lib/actions/user-piece-metadata"
import type {
  AttributionPerson,
  PublicTuneListSummary,
  TuneDetailLoadedData,
} from "@/lib/loaders/tune-detail"
import { loadTuneDetailData } from "@/lib/loaders/tune-detail"
import {
  APP_TIME_ZONE,
  getReviewIntervalLabel,
} from "@/lib/review"
import {
  getReferencePracticeHref,
} from "@/lib/tune-media"
import {
  getSingleSearchParamValue,
  getTuneDetailStatusMessage,
} from "@/lib/tune-detail-status"
import {
  getTuneDetailHref,
  getLegacyTuneDetailHash,
  isLegacyTuneDetailView,
  resolveTuneDetailView,
  type TuneDetailSearchParam,
} from "@/lib/tune-detail-view"

type PiecePageProps = {
  params: Promise<{ id: string }>
  searchParams?: Promise<{
    media?: TuneDetailSearchParam
    return_to?: TuneDetailSearchParam
    view?: TuneDetailSearchParam
    edit_request?: TuneDetailSearchParam
    comment_report?: TuneDetailSearchParam
    lore_report?: TuneDetailSearchParam
    lore?: TuneDetailSearchParam
    moderator_edit?: TuneDetailSearchParam
    reference_url?: TuneDetailSearchParam
    preferred_reference?: TuneDetailSearchParam
    media_link?: TuneDetailSearchParam
    diary?: TuneDetailSearchParam
    loop?: TuneDetailSearchParam
    list_add?: TuneDetailSearchParam
    create_tune?: TuneDetailSearchParam
  }>
}

const panelClassName =
  "border-t border-hairline py-6"

function splitAliases(value: string | null | undefined) {
  return (value ?? "")
    .split(/[;,|]/)
    .map((alias) => alias.trim())
    .filter(Boolean)
}

function getAliases(data: TuneDetailLoadedData) {
  const title = data.typedPiece.title.toLocaleLowerCase()
  const candidates = [
    ...splitAliases(data.typedPiece.alternate_titles),
    ...data.typedPieceLoreEntries
      .filter((entry) => entry.category === "alternate_title")
      .map((entry) => entry.entry_text.trim()),
  ]

  return Array.from(
    new Map(
      candidates
        .filter((alias) => alias && alias.toLocaleLowerCase() !== title)
        .map((alias) => [alias.toLocaleLowerCase(), alias])
    ).values()
  )
}

function getSourceDetails(data: TuneDetailLoadedData) {
  if (data.composerProfile) {
    const name =
      data.composerProfile.display_name ||
      data.composerProfile.username ||
      data.typedPiece.composer ||
      "Linked contributor"

    return {
      source: name,
      confidence: "Linked contributor",
      detail: "The catalogue attribution is linked to a Tunes App profile.",
    }
  }

  if (data.typedPiece.composer) {
    return {
      source: data.typedPiece.composer,
      confidence: "Unverified catalogue attribution",
      detail: "This text attribution is not linked to a contributor profile.",
    }
  }

  const communitySource = data.typedPieceLoreEntries.find(
    (entry) => entry.category === "informant" || entry.category === "collector"
  )

  if (communitySource) {
    const sourceKind =
      communitySource.category === "collector" ? "collector" : "informant"
    return {
      source: `Community ${sourceKind} note`,
      confidence: "Community supplied",
      detail: `${communitySource.entry_text} This source is recorded in community lore and has not been independently verified.`,
    }
  }

  return {
    source: "Source not recorded",
    confidence: "Confidence unknown",
    detail: "No composer, informant, or collector is attached to this tune yet.",
  }
}

function getPersonalState(data: TuneDetailLoadedData) {
  if (data.typedUserPiece) {
    return {
      label: `Already in practice · ${getReviewIntervalLabel(data.typedUserPiece.stage)}`,
      tone: "practice" as const,
    }
  }
  if (data.typedUserKnownPiece) return { label: "Known", tone: "known" as const }
  return null
}

function formatDate(value: string | null | undefined) {
  if (!value) return "Not recorded"
  return new Intl.DateTimeFormat("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: APP_TIME_ZONE,
  }).format(new Date(value))
}

function DetailValue({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 border-b border-hairline py-3 last:border-b-0">
      <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-text-muted">{label}</dt>
      <dd className="mt-1 break-words text-sm leading-6 text-text-primary">{children}</dd>
    </div>
  )
}

function AttributionName({ person }: { person: AttributionPerson }) {
  return person.username ? (
    <Link
      href={`/users/${encodeURIComponent(person.username)}`}
      className="font-medium underline underline-offset-4 hover:text-action-primary"
    >
      {person.displayName}
    </Link>
  ) : (
    <span>{person.displayName}</span>
  )
}

const contributionFieldLabels = {
  key: "Key",
  style: "Style",
  time_signature: "Time signature",
  composer: "Composer/source text",
  reference_url: "Reference URL",
} as const

function TuneAttributionSummary({ data }: { data: TuneDetailLoadedData }) {
  const { creator, contributions } = data.pieceAttribution

  return (
    <div className="mt-4 border-t border-hairline pt-4 text-xs leading-5 text-text-muted">
      <p>
        Added by {creator ? <AttributionName person={creator} /> : "creator not recorded"}.
        {" "}Catalogue contribution credit is separate from composer or source attribution.
      </p>
      {contributions.length > 0 ? (
        <details className="mt-2">
          <summary className="cursor-pointer font-semibold text-text-primary">
            Field contribution credits ({contributions.length})
          </summary>
          <ul className="mt-2 space-y-1">
            {contributions.map((entry) => (
              <li key={entry.field}>
                {contributionFieldLabels[entry.field]} added by <AttributionName person={entry.contributor} /> · {formatDate(entry.contributedAt)}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  )
}

function TuneHeader({ data, aliases, redirectTo }: { data: TuneDetailLoadedData; aliases: string[]; redirectTo: string }) {
  const personalState = getPersonalState(data)

  return (
    <header className="border-b border-hairline pb-6">
      <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <TuneIdentity id={data.pieceId} title={data.typedPiece.title} alternateTitles={aliases.join("; ")} tuneType={data.typedPiece.type} style={data.typedPiece.style} tuneKey={data.typedPiece.key} personalState={personalState ? <StatusMark tone={personalState.tone}>{personalState.label}</StatusMark> : null} className="min-w-0 flex-1" headingLevel="h1" linkTitle={false} headingClassName="break-words font-sans text-4xl font-bold leading-[1.04] tracking-tight text-text-primary sm:text-5xl md:text-6xl" />
        <TuneDetailHeaderActions data={data} redirectTo={redirectTo} referenceHref={getReferencePracticeHref(data.pieceId)} />
      </div>
    </header>
  )
}

function getProfileName(publicList: PublicTuneListSummary) {
  const profile = Array.isArray(publicList.profiles) ? publicList.profiles[0] : publicList.profiles
  return profile?.display_name || profile?.username || "Unknown player"
}

function PublicListAppearances({ publicLists }: { publicLists: PublicTuneListSummary[] }) {
  return publicLists.length > 0 ? (
    <ul className="mt-3 flex flex-wrap gap-2">
      {publicLists.map((list) => <li key={list.id}><Link href={`/public-lists/${list.id}`} className="inline-flex min-h-11 max-w-full items-center border-b border-hairline px-3 py-2 text-sm font-semibold text-text-primary hover:border-action-primary/45"><span className="truncate">{list.name}</span><span className="ml-2 shrink-0 text-xs text-text-muted">{getProfileName(list)}</span></Link></li>)}
    </ul>
  ) : null
}

function CommunitySummary({ data }: { data: TuneDetailLoadedData }) {
  const sourceEntries = data.typedPieceLoreEntries.filter((entry) => entry.category === "informant" || entry.category === "collector" || entry.category === "region" || entry.category === "story_folklore_note")
  const recentComments = data.typedPieceComments.slice(0, 3)

  return (
    <div className="mt-5 grid gap-5 lg:grid-cols-2">
      <div className="border-t border-hairline py-4">
        <h3 className="font-semibold text-text-primary">Community sources</h3><p className="mt-1 text-sm text-text-muted">Contributor supplied · not independently verified</p>
        {sourceEntries.length > 0 ? <ul className="mt-4 space-y-3">{sourceEntries.map((entry) => <li key={entry.id} className="border-t border-hairline pt-3 first:border-t-0 first:pt-0"><p className="text-xs font-semibold uppercase tracking-[0.12em] text-text-muted">{entry.category.replaceAll("_", " ")}</p><p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-text-primary">{entry.entry_text}</p><p className="mt-1 text-xs text-text-muted">Added by {data.profileMap[entry.user_id]?.displayName || "Unknown player"}</p></li>)}</ul> : <p className="mt-4 text-sm text-text-muted">No source or folklore entries yet.</p>}
      </div>
      <div className="border-t border-hairline py-4">
        <h3 className="font-semibold text-text-primary">Recent discussion</h3>
        {recentComments.length > 0 ? <ul className="mt-4 space-y-3">{recentComments.map((comment) => <li key={comment.id} className="border-t border-hairline pt-3 first:border-t-0 first:pt-0"><p className="line-clamp-3 whitespace-pre-wrap break-words text-sm leading-6 text-text-primary">{comment.body}</p><p className="mt-1 text-xs text-text-muted">{data.profileMap[comment.user_id]?.displayName || "Unknown player"} · {formatDate(comment.created_at)}</p></li>)}</ul> : <p className="mt-4 text-sm text-text-muted">No comments yet.</p>}
      </div>
    </div>
  )
}

function CatalogueContext({ data, aliases }: { data: TuneDetailLoadedData; aliases: string[] }) {
  const source = getSourceDetails(data)
  const relatedTunes = data.typedPieceLoreEntries.filter((entry) => entry.category === "tune_family")

  return (
    <div className="space-y-5">
      <section id="catalogue" className={panelClassName}>
        <SectionHeader title="Catalogue" />
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="py-4"><h3 className="font-semibold text-text-primary">Provenance</h3><dl className="mt-2"><DetailValue label="Source">{source.source}</DetailValue><DetailValue label="Confidence">{source.confidence}</DetailValue><DetailValue label="Basis">{source.detail}</DetailValue></dl><TuneAttributionSummary data={data} /></div>
          <TuneInlineDetails piece={data.typedPiece} styleOptions={data.styleOptions} currentUserRole={data.currentUserRole} composerDisplayValue={data.composerProfile ? source.source : data.typedPiece.composer} />
        </div>
        <div className="mt-5 border-t border-hairline pt-4"><h3 className="font-semibold text-text-primary">Catalogue context</h3><dl className="mt-2"><DetailValue label="Aliases">{aliases.length > 0 ? aliases.join(" · ") : "No aliases recorded"}</DetailValue><DetailValue label="Related tunes">{relatedTunes.length > 0 ? relatedTunes.map((entry) => entry.entry_text).join(" · ") : "No tune-family links recorded"}</DetailValue><DetailValue label="Catalogue record">#{data.pieceId} · added {formatDate(data.typedPiece.created_at)}</DetailValue></dl></div>
        <div id="community" className="mt-5 border-t border-hairline pt-5"><h3 className="font-semibold text-text-primary">Community</h3><PublicListAppearances publicLists={data.typedPublicTuneLists} /><CommunitySummary data={data} /></div>
      </section>
      <details className={panelClassName}>
        <summary className="cursor-pointer text-sm font-semibold text-text-primary">Contribute lore or join the discussion</summary>
        <p className="mt-2 text-sm leading-6 text-text-muted">Contributions are public and keep their author attribution.</p>
        <div className="mt-5 grid gap-5 lg:grid-cols-2"><PieceLoreSection pieceId={data.pieceId} loreEntries={data.typedPieceLoreEntries} profileMap={data.profileMap} currentUserId={data.user.id} currentUserRole={data.currentUserRole} /><PieceCommentsSection pieceId={data.pieceId} comments={data.typedPieceComments} profileMap={data.profileMap} currentUserId={data.user.id} /></div>
      </details>
    </div>
  )
}

function InfoView({ data, aliases, redirectTo }: { data: TuneDetailLoadedData; aliases: string[]; redirectTo: string }) {
  const hasHistory = data.typedPracticeNotes.length > 0 || data.typedReviewHistory.length > 0
  return <div id="practice" className="min-w-0 space-y-4">
    <div className={`grid gap-5 ${hasHistory ? "lg:grid-cols-2" : "max-w-prose"}`}>
      <TunePrivateNotesSection pieceId={data.pieceId} redirectTo={redirectTo} userPieceMetadata={data.typedUserPieceMetadata} upsertUserPieceNotes={upsertUserPieceNotes} showTopRule={false} />
      {hasHistory ? <TunePracticeHistorySection notes={data.typedPracticeNotes} reviews={data.typedReviewHistory} showStage={Boolean(data.typedUserPiece)} /> : null}
    </div>
    <CatalogueContext data={data} aliases={aliases} />
  </div>
}

export default async function PiecePage({ params, searchParams }: PiecePageProps) {
  const { id } = await params
  const resolvedSearchParams = searchParams ? await searchParams : undefined
  const activeView = resolveTuneDetailView(resolvedSearchParams?.view)
  const tuneDetail = await loadTuneDetailData(id, activeView)

  if (tuneDetail.status === "not_found") notFound()
  if (tuneDetail.status === "load_error") throw new Error(`Could not load tune ${tuneDetail.pieceId}`)

  if (activeView === "reference") redirect(getReferencePracticeHref(tuneDetail.pieceId, getSingleSearchParamValue(resolvedSearchParams?.media), getSingleSearchParamValue(resolvedSearchParams?.return_to)))

  if (isLegacyTuneDetailView(resolvedSearchParams?.view)) {
    const params = new URLSearchParams()
    for (const [key, value] of Object.entries(resolvedSearchParams ?? {})) {
      if (key !== "view" && value != null) params.set(key, Array.isArray(value) ? value[0] : value)
    }
    redirect(`${getTuneDetailHref(tuneDetail.pieceId, "info")}${params.size ? `?${params}` : ""}${getLegacyTuneDetailHash(resolvedSearchParams?.view)}`)
  }

  const redirectTo = getTuneDetailHref(tuneDetail.pieceId, activeView)
  const aliases = getAliases(tuneDetail)
  const statusMessage = getTuneDetailStatusMessage({
    editRequest: getSingleSearchParamValue(resolvedSearchParams?.edit_request), commentReport: getSingleSearchParamValue(resolvedSearchParams?.comment_report), loreReport: getSingleSearchParamValue(resolvedSearchParams?.lore_report), lore: getSingleSearchParamValue(resolvedSearchParams?.lore), moderatorEdit: getSingleSearchParamValue(resolvedSearchParams?.moderator_edit), referenceUrl: getSingleSearchParamValue(resolvedSearchParams?.reference_url), preferredReference: getSingleSearchParamValue(resolvedSearchParams?.preferred_reference), mediaLink: getSingleSearchParamValue(resolvedSearchParams?.media_link), diary: getSingleSearchParamValue(resolvedSearchParams?.diary), loop: getSingleSearchParamValue(resolvedSearchParams?.loop), listAdd: getSingleSearchParamValue(resolvedSearchParams?.list_add), createTune: getSingleSearchParamValue(resolvedSearchParams?.create_tune),
  })

  return (
    <main className="mx-auto w-full max-w-[1500px] px-4 py-5 text-text-primary sm:px-6 sm:py-8">
      <Link href="/library" className="inline-flex min-h-11 items-center text-sm font-semibold text-text-muted underline underline-offset-4 hover:text-text-primary">Back to Tunes</Link>
      {statusMessage ? <div className="mt-3 border-t border-hairline py-4 text-sm font-medium text-text-primary">{statusMessage}</div> : null}
      <div className="mt-3"><TuneHeader data={tuneDetail} aliases={aliases} redirectTo={redirectTo} /></div>
      <div className="mt-4"><TuneDetailViewNav pieceId={tuneDetail.pieceId} activeView={activeView} /></div>
      <div className="mt-5 min-w-0">
        <InfoView data={tuneDetail} aliases={aliases} redirectTo={redirectTo} />
      </div>
    </main>
  )
}
