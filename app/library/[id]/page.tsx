import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import PieceCommentsSection from "@/components/library/PieceCommentsSection"
import PieceLoreSection from "@/components/library/PieceLoreSection"
import TuneDetailHeaderActions from "@/components/library/TuneDetailHeaderActions"
import TuneInlineDetails from "@/components/library/TuneInlineDetails"
import TuneDetailViewNav from "@/components/library/TuneDetailViewNav"
import TunePrivateNotesSection from "@/components/library/TunePrivateNotesSection"
import TunePracticeHistorySection from "@/components/practice-diary/TunePracticeHistorySection"
import TuneIdentity from "@/components/tunes/TuneIdentity"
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
  if (!creator && contributions.length === 0) return null

  return (
    <div className="mt-4 border-t border-hairline pt-4 text-xs leading-5 text-text-muted">
      {creator ? <p>Added by <AttributionName person={creator} />.</p> : null}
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

function TuneHeader({ data, redirectTo }: { data: TuneDetailLoadedData; redirectTo: string }) {
  return (
    <header>
      <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <TuneIdentity id={data.pieceId} title={data.typedPiece.title} className="min-w-0 flex-1" headingLevel="h1" linkTitle={false} headingClassName="break-words font-sans text-4xl font-bold leading-[1.04] tracking-tight text-text-primary sm:text-5xl md:text-6xl" />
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

function CatalogueContext({ data }: { data: TuneDetailLoadedData }) {
  const sourceLabels: Record<string, string> = {
    informant: "Source",
    collector: "Collector",
    region: "Region",
  }
  const sourceDetails = data.typedPieceLoreEntries
    .filter((entry) => Object.hasOwn(sourceLabels, entry.category))
    .map((entry) => ({
      id: entry.id,
      label: sourceLabels[entry.category],
      value: entry.entry_text,
      contributor: data.profileMap[entry.user_id]?.displayName ?? null,
    }))
  const composerDisplayValue = data.composerProfile
    ? data.composerProfile.display_name || data.composerProfile.username || data.typedPiece.composer
    : data.typedPiece.composer

  return (
    <div className="space-y-5">
      <section id="catalogue" className="py-6">
        <TuneInlineDetails piece={data.typedPiece} styleOptions={data.styleOptions}
          composerDisplayValue={composerDisplayValue} sourceDetails={sourceDetails}>
          <TuneAttributionSummary data={data} />
        </TuneInlineDetails>
        {data.typedPublicTuneLists.length > 0 ? (
          <div className="mt-5 border-t border-hairline pt-5">
            <h3 className="font-semibold text-text-primary">In public lists</h3>
            <PublicListAppearances publicLists={data.typedPublicTuneLists} />
          </div>
        ) : null}
      </section>
      <div id="community" className="grid gap-5 lg:grid-cols-2">
        <PieceLoreSection pieceId={data.pieceId} loreEntries={data.typedPieceLoreEntries}
          profileMap={data.profileMap} currentUserId={data.user.id} currentUserRole={data.currentUserRole} />
        <PieceCommentsSection pieceId={data.pieceId} comments={data.typedPieceComments}
          profileMap={data.profileMap} currentUserId={data.user.id} />
      </div>
    </div>
  )
}

function MyPracticeHistoryView({ data, redirectTo }: { data: TuneDetailLoadedData; redirectTo: string }) {
  const personalState = getPersonalState(data)
  return <div id="practice" className="min-w-0">
    {personalState ? <StatusMark tone={personalState.tone}>{personalState.label}</StatusMark> : null}
    <div className="grid gap-5 lg:grid-cols-2">
      <TunePrivateNotesSection pieceId={data.pieceId} redirectTo={redirectTo} userPieceMetadata={data.typedUserPieceMetadata} upsertUserPieceNotes={upsertUserPieceNotes} showTopRule={false} />
      <TunePracticeHistorySection notes={data.typedPracticeNotes} reviews={data.typedReviewHistory} showStage={Boolean(data.typedUserPiece)} />
    </div>
  </div>
}

function InfoView({ data }: { data: TuneDetailLoadedData }) {
  return <CatalogueContext data={data} />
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
    redirect(`${getTuneDetailHref(tuneDetail.pieceId, activeView)}${params.size ? `${activeView === "history" ? "&" : "?"}${params}` : ""}${getLegacyTuneDetailHash(resolvedSearchParams?.view)}`)
  }

  const redirectTo = getTuneDetailHref(tuneDetail.pieceId, activeView)
  const statusMessage = getTuneDetailStatusMessage({
    editRequest: getSingleSearchParamValue(resolvedSearchParams?.edit_request), commentReport: getSingleSearchParamValue(resolvedSearchParams?.comment_report), loreReport: getSingleSearchParamValue(resolvedSearchParams?.lore_report), lore: getSingleSearchParamValue(resolvedSearchParams?.lore), moderatorEdit: getSingleSearchParamValue(resolvedSearchParams?.moderator_edit), referenceUrl: getSingleSearchParamValue(resolvedSearchParams?.reference_url), preferredReference: getSingleSearchParamValue(resolvedSearchParams?.preferred_reference), mediaLink: getSingleSearchParamValue(resolvedSearchParams?.media_link), diary: getSingleSearchParamValue(resolvedSearchParams?.diary), loop: getSingleSearchParamValue(resolvedSearchParams?.loop), listAdd: getSingleSearchParamValue(resolvedSearchParams?.list_add), createTune: getSingleSearchParamValue(resolvedSearchParams?.create_tune),
  })

  return (
    <main className="mx-auto w-full max-w-[1500px] px-4 py-5 text-text-primary sm:px-6 sm:py-8">
      <Link href="/library" className="inline-flex min-h-11 items-center text-sm font-semibold text-text-muted underline underline-offset-4 hover:text-text-primary">Back to Tunes</Link>
      {statusMessage ? <div className="mt-3 border-t border-hairline py-4 text-sm font-medium text-text-primary">{statusMessage}</div> : null}
      <div className="mt-3"><TuneHeader data={tuneDetail} redirectTo={redirectTo} /></div>
      <div className="mt-4"><TuneDetailViewNav pieceId={tuneDetail.pieceId} activeView={activeView} /></div>
      <div className="mt-5 min-w-0">
        {activeView === "history" ? <MyPracticeHistoryView data={tuneDetail} redirectTo={redirectTo} /> : <InfoView data={tuneDetail} />}
      </div>
    </main>
  )
}
