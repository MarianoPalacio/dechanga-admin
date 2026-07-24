/**
 * Dialog accesible de aprobación/rechazo de verificaciones.
 * Solo UI: no escribe Firestore; el envío lo coordina el panel.
 */

"use client";

import {
  FormEvent,
  KeyboardEvent as ReactKeyboardEvent,
  useEffect,
  useId,
  useRef,
} from "react";

import type { VerificationDecision } from "@/features/verifications/schemas/verification-decision";
import { REVIEW_NOTES_MAX_LENGTH } from "@/features/verifications/schemas/verification-decision";
import {
  canSubmitDecisionDialog,
  countDecisionNotesCharacters,
  validateDecisionNotesForUi,
} from "@/features/verifications/components/verification-decision-ui";

export type VerificationDecisionDialogProps = {
  decision: VerificationDecision;
  title: string;
  primaryText: string;
  secondaryText: string;
  notesLabel: string;
  notesPlaceholder: string;
  notesRequired: boolean;
  confirmationLabel: string;
  confirmLabel: string;
  pendingLabel: string;
  notes: string;
  confirmed: boolean;
  errorMessage: string | null;
  isPending: boolean;
  onNotesChange: (value: string) => void;
  onConfirmedChange: (value: boolean) => void;
  onCancel: () => void;
  onSubmit: () => void;
};

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Obtiene elementos enfocables dentro del contenedor.
 */
function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (element) => !element.hasAttribute("disabled") && element.tabIndex !== -1,
  );
}

/**
 * Modal parametrizado para aprobar o rechazar.
 */
export function VerificationDecisionDialog({
  decision,
  title,
  primaryText,
  secondaryText,
  notesLabel,
  notesPlaceholder,
  notesRequired,
  confirmationLabel,
  confirmLabel,
  pendingLabel,
  notes,
  confirmed,
  errorMessage,
  isPending,
  onNotesChange,
  onConfirmedChange,
  onCancel,
  onSubmit,
}: VerificationDecisionDialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const notesId = useId();
  const confirmId = useId();
  const errorId = useId();
  const dialogRef = useRef<HTMLFormElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const notesValidationError = validateDecisionNotesForUi(decision, notes);
  const showNotesError = notesRequired && notes.trim().length > 0 && notesValidationError !== null;
  const canSubmit = canSubmitDecisionDialog({
    confirmed,
    decision,
    notes,
    isPending,
  });
  const characterCount = countDecisionNotesCharacters(notes);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const frame = window.requestAnimationFrame(() => {
      titleRef.current?.focus();
    });

    return () => {
      window.cancelAnimationFrame(frame);
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    /**
     * Cierra con Escape solo si no hay envío en curso.
     */
    function handleDocumentKeyDown(event: KeyboardEvent): void {
      if (event.key !== "Escape") {
        return;
      }

      if (isPending) {
        event.preventDefault();
        return;
      }

      event.preventDefault();
      onCancel();
    }

    document.addEventListener("keydown", handleDocumentKeyDown);
    return () => document.removeEventListener("keydown", handleDocumentKeyDown);
  }, [isPending, onCancel]);

  /**
   * Mantiene el foco dentro del dialog (Tab / Shift+Tab).
   */
  function handleDialogKeyDown(event: ReactKeyboardEvent<HTMLFormElement>): void {
    if (event.key !== "Tab" || !dialogRef.current) {
      return;
    }

    const focusable = getFocusableElements(dialogRef.current);
    if (focusable.length === 0) {
      event.preventDefault();
      return;
    }

    const first = focusable[0]!;
    const last = focusable[focusable.length - 1]!;
    const active = document.activeElement as HTMLElement | null;

    if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
      return;
    }

    if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  /**
   * Envía solo si la confirmación UI y las notas permiten.
   */
  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!canSubmit) {
      return;
    }

    onSubmit();
  }

  /**
   * Cierra al clic en backdrop si no está enviando.
   */
  function handleBackdropClick(): void {
    if (!isPending) {
      onCancel();
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-4 sm:items-center"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          handleBackdropClick();
        }
      }}
    >
      <form
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        aria-busy={isPending}
        onSubmit={handleSubmit}
        onKeyDown={handleDialogKeyDown}
        className="flex max-h-[90vh] w-full max-w-[560px] flex-col overflow-y-auto rounded-md border border-slate-200 bg-white p-5 shadow-lg"
      >
        <div className="flex items-start justify-between gap-3">
          <h3
            id={titleId}
            ref={titleRef}
            tabIndex={-1}
            className="text-lg font-semibold text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
          >
            {title}
          </h3>
          <button
            type="button"
            onClick={onCancel}
            disabled={isPending}
            aria-label="Cerrar"
            className="rounded border border-transparent px-2 py-1 text-sm font-medium text-slate-600 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            ✕
          </button>
        </div>

        <div id={descriptionId} className="mt-3 flex flex-col gap-2 text-sm text-slate-700">
          <p className="font-medium text-slate-900">{primaryText}</p>
          <p>{secondaryText}</p>
        </div>

        <div className="mt-4 flex flex-col gap-2">
          <label htmlFor={notesId} className="text-sm font-medium text-slate-800">
            {notesLabel}
            {notesRequired ? <span className="text-red-700"> *</span> : null}
          </label>
          <textarea
            id={notesId}
            name="notes"
            rows={4}
            maxLength={REVIEW_NOTES_MAX_LENGTH}
            value={notes}
            disabled={isPending}
            required={notesRequired}
            aria-invalid={showNotesError || Boolean(errorMessage && notesRequired)}
            aria-describedby={`${notesId}-counter${showNotesError ? ` ${notesId}-error` : ""}${errorMessage ? ` ${errorId}` : ""}`}
            placeholder={notesPlaceholder}
            onChange={(event) => onNotesChange(event.target.value)}
            className="w-full resize-y rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-200 disabled:cursor-not-allowed disabled:bg-slate-50"
          />
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
            <span id={`${notesId}-counter`}>
              {characterCount}/{REVIEW_NOTES_MAX_LENGTH}
            </span>
            {notesRequired ? <span>Obligatorio</span> : <span>Opcional</span>}
          </div>
          {showNotesError ? (
            <p id={`${notesId}-error`} role="alert" className="text-sm text-red-700">
              {notesValidationError}
            </p>
          ) : null}
        </div>

        <div className="mt-4 flex items-start gap-3">
          <input
            id={confirmId}
            type="checkbox"
            checked={confirmed}
            disabled={isPending}
            onChange={(event) => onConfirmedChange(event.target.checked)}
            className="mt-1 h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-500 disabled:cursor-not-allowed"
          />
          <label htmlFor={confirmId} className="text-sm text-slate-800">
            {confirmationLabel}
          </label>
        </div>

        {errorMessage ? (
          <p
            id={errorId}
            role="alert"
            className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900"
          >
            {errorMessage}
          </p>
        ) : null}

        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            disabled={isPending}
            onClick={onCancel}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={!canSubmit}
            aria-label={isPending ? pendingLabel : confirmLabel}
            className={
              decision === "approve"
                ? "rounded-md bg-emerald-700 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
                : "rounded-md bg-red-700 px-3 py-2 text-sm font-medium text-white hover:bg-red-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-800 disabled:cursor-not-allowed disabled:opacity-60"
            }
          >
            {isPending ? pendingLabel : confirmLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
