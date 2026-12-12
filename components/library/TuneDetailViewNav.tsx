"use client"

import Link from "next/link"
import { useState } from "react"
import LoadingSpinner from "@/components/ui/LoadingSpinner"
import { buttonStyles, joinClasses } from "@/components/ui/buttonStyles"
import {
  getTuneDetailHref,
  type TuneDetailView,
} from "@/lib/tune-detail-view"

export type { TuneDetailView } from "@/lib/tune-detail-view"

const views: Array<{ value: TuneDetailView; label: string }> = [
  { value: "history", label: "My practice history" },
  { value: "info", label: "Info" },
  { value: "reference", label: "Reference" },
]

export default function TuneDetailViewNav({
  pieceId,
  activeView,
}: {
  pieceId: number
  activeView: TuneDetailView
}) {
  const [pendingTarget, setPendingTarget] = useState<TuneDetailView | null>(null)
  const isPending = pendingTarget !== null && pendingTarget !== activeView

  return (
    <nav aria-label="Tune detail views" className="flex flex-wrap items-center gap-3">
      {views.map((view) => {
        const isActive = view.value === activeView

        return (
          <Link
            key={view.value}
            href={getTuneDetailHref(pieceId, view.value)}
            prefetch
            aria-current={isActive ? "page" : undefined}
            aria-disabled={isPending || isActive}
            onClick={(event) => {
              if (isActive || isPending) {
                event.preventDefault()
                return
              }
              setPendingTarget(view.value)
              window.setTimeout(() => {
                setPendingTarget((current) =>
                  current === view.value ? null : current
                )
              }, 3000)
            }}
            className={joinClasses(
              isActive ? buttonStyles.primary : buttonStyles.secondary,
              "!w-auto min-w-24",
              isPending && "cursor-wait opacity-70"
            )}
          >
            {isPending && pendingTarget === view.value ? (
              <LoadingSpinner label={`Opening ${view.label}`} size="sm" decorative />
            ) : null}
            {view.label}
          </Link>
        )
      })}
    </nav>
  )
}
