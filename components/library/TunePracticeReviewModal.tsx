"use client"

import SubmitButton from "@/components/SubmitButton"
import ResponsiveModal from "@/components/ui/ResponsiveModal"
import { buttonStyles, joinClasses } from "@/components/ui/buttonStyles"
import { logTunePracticeCheck } from "@/lib/actions/practice-diary"
import { markFailed, markShaky, markSolid } from "@/lib/actions/reviews"
import type { Piece, UserPiece } from "@/lib/types"

const outcomes = [
  {
    id: "rough",
    label: "Rough",
    formalAction: markFailed,
    className: buttonStyles.reviewRough,
  },
  {
    id: "shaky",
    label: "Shaky",
    formalAction: markShaky,
    className: buttonStyles.reviewShaky,
  },
  {
    id: "solid",
    label: "Solid",
    formalAction: markSolid,
    className: buttonStyles.reviewSolid,
  },
] as const

export default function TunePracticeReviewModal({ piece, userPiece, redirectTo, isOpen, onClose }: {
  piece: Piece
  userPiece: UserPiece | null
  redirectTo: string
  isOpen: boolean
  onClose: () => void
}) {
  return (
      <ResponsiveModal
        isOpen={isOpen}
        onClose={onClose}
        eyebrow={userPiece ? "Formal review" : "Practice diary"}
        title={`How did ${piece.title} feel?`}
        description={
          userPiece
            ? "This updates the tune’s review interval and next review date."
            : "This records today’s practice without changing a review schedule."
        }
        desktopMaxWidth="md:max-w-lg"
      >
        <div className="grid grid-cols-3 gap-2">
          {outcomes.map((outcome) => (
            <form
              key={outcome.id}
              action={userPiece ? outcome.formalAction : logTunePracticeCheck}
            >
              {userPiece ? (
                <>
                  <input type="hidden" name="userPieceId" value={userPiece.id} />
                  <input type="hidden" name="redirectTo" value={redirectTo} />
                </>
              ) : (
                <>
                  <input type="hidden" name="piece_id" value={piece.id} />
                  <input type="hidden" name="redirect_to" value={redirectTo} />
                  <input
                    type="hidden"
                    name="practice_outcome"
                    value={outcome.id}
                  />
                </>
              )}
              <SubmitButton
                label={outcome.label}
                pendingLabel="Saving..."
                className={joinClasses(outcome.className, "w-full")}
              />
            </form>
          ))}
        </div>
      </ResponsiveModal>
  )
}
