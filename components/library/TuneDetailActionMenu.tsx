"use client"

import { useState, type ReactNode } from "react"
import AddToListModal from "@/components/AddToListModal"
import LibraryTuneCardActions from "@/components/library/LibraryTuneCardActions"
import TunePracticeReviewModal from "@/components/library/TunePracticeReviewModal"
import ResponsiveModal from "@/components/ui/ResponsiveModal"
import { buttonStyles } from "@/components/ui/buttonStyles"
import type { ContextAction } from "@/components/ui/ContextActionMenu"
import type { LearningList, Piece, UserPiece } from "@/lib/types"

type Props = {
  piece: Piece
  userPiece: UserPiece | null
  isKnown: boolean
  learningLists: LearningList[]
  learningListItems: Array<{ learning_list_id: number; piece_id: number }>
  practiceDiaryEnabled: boolean
  redirectTo: string
  referenceHref?: string
  isReference?: boolean
  startLearning: (data: FormData) => Promise<void>
  addToLearningList: (data: FormData) => Promise<void>
  children: ReactNode
}

export default function TuneDetailActionMenu({
  piece, userPiece, isKnown, learningLists, learningListItems,
  practiceDiaryEnabled, redirectTo, referenceHref, isReference = false,
  startLearning, addToLearningList, children,
}: Props) {
  const [dialog, setDialog] = useState<"list" | "practice" | "manage" | null>(null)
  const [selectedListId, setSelectedListId] = useState("")
  const actions: ContextAction[] = [
    ...(userPiece || practiceDiaryEnabled ? [{
      id: "mark-practised", label: "Mark practised",
      onSelect: () => setDialog("practice"), completionMessage: null,
    }] : []),
    { id: "manage", label: "Manage tune", onSelect: () => setDialog("manage"), completionMessage: null },
  ]

  return <>
    <LibraryTuneCardActions
      piece={piece}
      isAlreadyInPractice={Boolean(userPiece)}
      activeUserPieceId={userPiece?.id}
      isKnown={isKnown}
      redirectTo={redirectTo}
      onOpenAddToList={() => { setSelectedListId(""); setDialog("list") }}
      startLearning={startLearning}
      referenceHref={isReference ? undefined : referenceHref}
      showOpenTune={isReference}
      extraActions={actions}
      triggerContent={<>Tune actions <span aria-hidden="true">▾</span></>}
      triggerClassName={`${buttonStyles.secondary} shrink-0 whitespace-nowrap`}
    />
    {dialog === "list" ? <AddToListModal
      selectedPiece={piece}
      selectedListId={selectedListId}
      learningLists={learningLists}
      existingListIds={Array.from(new Set(learningListItems.map(item => item.learning_list_id)))}
      redirectTo={redirectTo}
      addToLearningList={addToLearningList}
      onChangeSelectedListId={setSelectedListId}
      onClose={() => setDialog(null)}
    /> : null}
    <TunePracticeReviewModal piece={piece} userPiece={userPiece} redirectTo={redirectTo}
      isOpen={dialog === "practice"} onClose={() => setDialog(null)} />
    <ResponsiveModal isOpen={dialog === "manage"} onClose={() => setDialog(null)}
      title="Manage tune" mobileMode="sheet" desktopMaxWidth="md:max-w-lg">
      {children}
    </ResponsiveModal>
  </>
}
