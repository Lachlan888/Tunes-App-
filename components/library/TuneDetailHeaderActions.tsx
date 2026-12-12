import RemoveTuneButton from "@/components/RemoveTuneButton"
import TuneCanonicalDetailsCard from "@/components/library/TuneCanonicalDetailsCard"
import TuneDetailActionMenu from "@/components/library/TuneDetailActionMenu"
import { buttonStyles } from "@/components/ui/buttonStyles"
import { addToLearningList } from "@/lib/actions/lists"
import { startLearning } from "@/lib/actions/user-pieces"
import type { TuneDetailLoadedData } from "@/lib/loaders/tune-detail"

export default function TuneDetailHeaderActions({ data, redirectTo, referenceHref, isReference = false }: {
  data: TuneDetailLoadedData
  redirectTo: string
  referenceHref?: string
  isReference?: boolean
}) {
  const hasPersonalRelationship = Boolean(
    data.typedUserPiece || data.typedUserKnownPiece || data.typedLearningListItems.length
  )
  return <TuneDetailActionMenu
    piece={data.typedPiece} userPiece={data.typedUserPiece}
    isKnown={Boolean(data.typedUserKnownPiece)} learningLists={data.typedLearningLists}
    learningListItems={data.typedLearningListItems} practiceDiaryEnabled={data.practiceDiaryEnabled}
    redirectTo={redirectTo} referenceHref={referenceHref} isReference={isReference}
    startLearning={startLearning} addToLearningList={addToLearningList}
  >
    <TuneCanonicalDetailsCard piece={data.typedPiece} redirectTo={redirectTo}
      styleOptions={data.styleOptions} composerProfile={data.composerProfile}
      composerProfileOptions={data.composerProfileOptions}
      currentUserRole={data.currentUserRole} variant="mobile" />
    {hasPersonalRelationship ? <div className="mt-5 border-t border-action-destructive/35 pt-5">
      <p className="text-sm font-semibold text-text-primary">Remove from my app</p>
      <p className="mt-1 text-sm leading-6 text-text-muted">Removes your personal relationship, not the shared tune record.</p>
      <div className="mt-3"><RemoveTuneButton pieceId={data.pieceId} redirectTo={redirectTo} className={buttonStyles.destructiveSecondary} /></div>
    </div> : null}
  </TuneDetailActionMenu>
}
