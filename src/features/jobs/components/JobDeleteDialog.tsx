/**
 * Dialog de confirmación para ocultar una publicación.
 */

"use client";

import { FormEvent, KeyboardEvent as ReactKeyboardEvent, useEffect, useId, useRef } from "react";

export type JobDeleteDialogProps = {
  errorMessage: string | null;
  isPending: boolean;
  onCancel: () => void;
  onSubmit: () => void;
};

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Elementos enfocables dentro del modal.
 */
function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (element) => !element.hasAttribute("disabled") && element.tabIndex !== -1,
  );
}

/**
 * Modal de eliminación administrativa (soft-delete).
 */
export function JobDeleteDialog({ errorMessage, isPending, onCancel, onSubmit }: JobDeleteDialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const errorId = useId();
  const dialogRef = useRef<HTMLFormElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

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
   * Cicla el foco dentro del dialog.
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
   * Confirma la eliminación.
   */
  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (isPending) {
      return;
    }

    onSubmit();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-4 sm:items-center"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isPending) {
          onCancel();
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
        className="flex w-full max-w-[560px] flex-col rounded-md border border-slate-200 bg-white p-5"
      >
        <h3
          id={titleId}
          ref={titleRef}
          tabIndex={-1}
          className="text-lg font-semibold text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
        >
          Eliminar publicación
        </h3>
        <p id={descriptionId} className="mt-3 text-sm text-slate-700">
          Esta acción ocultará la publicación en DeChanga. El registro se conservará para
          auditoría.
        </p>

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
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isPending}
            className="rounded-md bg-red-700 px-3 py-2 text-sm font-medium text-white hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPending ? "Eliminando…" : "Eliminar publicación"}
          </button>
        </div>
      </form>
    </div>
  );
}
