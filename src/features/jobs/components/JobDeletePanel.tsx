/**
 * Panel cliente: confirma y ejecuta la eliminación administrativa de un job.
 */

"use client";

import { useCallback, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { deleteJobAction } from "@/features/jobs/actions/delete-job-action";
import { JobDeleteDialog } from "@/features/jobs/components/JobDeleteDialog";

type JobDeletePanelProps = {
  jobId: string;
};

/**
 * Botón + modal de “Eliminar publicación”.
 */
export function JobDeletePanel({ jobId }: JobDeletePanelProps) {
  const router = useRouter();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  /**
   * Cierra el modal si no hay envío en curso.
   */
  const closeDialog = useCallback((): void => {
    if (isPending) {
      return;
    }

    setIsDialogOpen(false);
    setErrorMessage(null);
    window.requestAnimationFrame(() => {
      triggerRef.current?.focus();
    });
  }, [isPending]);

  /**
   * Envía la Server Action y mantiene el modal abierto si falla.
   */
  function submitDeletion(): void {
    if (isPending) {
      return;
    }

    startTransition(async () => {
      const result = await deleteJobAction({ jobId });
      if (result.status === "error") {
        setErrorMessage(result.message);
        return;
      }

      setIsDialogOpen(false);
      setErrorMessage(null);
      setSuccessMessage(result.message);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold text-slate-900">Moderación</h2>
      {successMessage ? (
        <p role="status" className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-950">
          {successMessage}
        </p>
      ) : null}
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          setErrorMessage(null);
          setIsDialogOpen(true);
        }}
        className="w-fit rounded-md bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800"
      >
        Eliminar publicación
      </button>
      {isDialogOpen ? (
        <JobDeleteDialog
          errorMessage={errorMessage}
          isPending={isPending}
          onCancel={closeDialog}
          onSubmit={submitDeletion}
        />
      ) : null}
    </div>
  );
}
