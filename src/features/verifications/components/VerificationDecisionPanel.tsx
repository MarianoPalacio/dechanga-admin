/**
 * Panel de decisión: tarjeta simple + modales de aprobación/rechazo.
 * Coordina UI y Server Action; no contiene lógica Firestore.
 */

"use client";

import { useCallback, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { decideVerificationAction } from "@/features/verifications/actions/decide-verification-action";
import { VerificationDecisionDialog } from "@/features/verifications/components/VerificationDecisionDialog";
import { mapDecisionActionErrorForUi } from "@/features/verifications/components/verification-decision-ui";
import type { VerificationDecision } from "@/features/verifications/schemas/verification-decision";

type VerificationDecisionPanelProps = {
  routeId: string;
};

type ActiveDialog = VerificationDecision | null;

/**
 * Estado local vacío del dialog.
 */
function createEmptyDialogState() {
  return {
    notes: "",
    confirmed: false,
    errorMessage: null as string | null,
  };
}

/**
 * Tarjeta de decisión con modales accesibles.
 */
export function VerificationDecisionPanel({ routeId }: VerificationDecisionPanelProps) {
  const router = useRouter();
  const approveButtonRef = useRef<HTMLButtonElement>(null);
  const rejectButtonRef = useRef<HTMLButtonElement>(null);
  const [activeDialog, setActiveDialog] = useState<ActiveDialog>(null);
  const [dialogState, setDialogState] = useState(createEmptyDialogState);
  const [isPending, startTransition] = useTransition();

  /**
   * Restaura el foco al botón que abrió el modal.
   */
  const restoreTriggerFocus = useCallback((decision: VerificationDecision) => {
    const trigger = decision === "approve" ? approveButtonRef.current : rejectButtonRef.current;
    window.requestAnimationFrame(() => {
      trigger?.focus();
    });
  }, []);

  /**
   * Abre el modal correspondiente y limpia estado previo.
   */
  function openDialog(decision: VerificationDecision): void {
    setDialogState(createEmptyDialogState());
    setActiveDialog(decision);
  }

  /**
   * Cierra el modal y limpia estado (salvo durante envío).
   */
  const closeDialog = useCallback((): void => {
    if (isPending || !activeDialog) {
      return;
    }

    const decision = activeDialog;
    setActiveDialog(null);
    setDialogState(createEmptyDialogState());
    restoreTriggerFocus(decision);
  }, [activeDialog, isPending, restoreTriggerFocus]);

  /**
   * Envía la decisión a la Server Action existente.
   */
  function submitDecision(): void {
    if (!activeDialog || isPending) {
      return;
    }

    const decision = activeDialog;
    const notes = dialogState.notes;

    startTransition(async () => {
      const result = await decideVerificationAction({
        routeId,
        decision,
        notes,
      });

      if (result.status === "ok") {
        setActiveDialog(null);
        setDialogState(createEmptyDialogState());
        router.refresh();
        return;
      }

      setDialogState((current) => ({
        ...current,
        errorMessage: mapDecisionActionErrorForUi(result.code, result.message),
      }));
    });
  }

  return (
    <section
      className="flex flex-col gap-4 rounded-md border border-slate-200 bg-white p-4"
      aria-labelledby="decision-heading"
    >
      <div className="flex flex-col gap-1">
        <h2 id="decision-heading" className="text-lg font-semibold text-slate-900">
          Decisión
        </h2>
        <p className="text-sm text-slate-600">
          Revisá la documentación antes de aprobar o rechazar la solicitud. La decisión no podrá
          modificarse desde este panel.
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          ref={approveButtonRef}
          type="button"
          disabled={isPending}
          onClick={() => openDialog("approve")}
          className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          Aprobar verificación
        </button>
        <button
          ref={rejectButtonRef}
          type="button"
          disabled={isPending}
          onClick={() => openDialog("reject")}
          className="rounded-md bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          Rechazar verificación
        </button>
      </div>

      {activeDialog === "approve" ? (
        <VerificationDecisionDialog
          decision="approve"
          title="Aprobar verificación"
          primaryText="¿Confirmás que querés aprobar esta verificación?"
          secondaryText="El usuario quedará marcado como verificado y esta decisión no podrá modificarse desde el panel."
          notesLabel="Observaciones"
          notesPlaceholder="Podés agregar una observación interna opcional."
          notesRequired={false}
          confirmationLabel="Confirmo que revisé la documentación enviada y deseo aprobar esta verificación."
          confirmLabel="Confirmar aprobación"
          pendingLabel="Aprobando..."
          notes={dialogState.notes}
          confirmed={dialogState.confirmed}
          errorMessage={dialogState.errorMessage}
          isPending={isPending}
          onNotesChange={(value) =>
            setDialogState((current) => ({ ...current, notes: value, errorMessage: null }))
          }
          onConfirmedChange={(value) =>
            setDialogState((current) => ({ ...current, confirmed: value }))
          }
          onCancel={closeDialog}
          onSubmit={submitDecision}
        />
      ) : null}

      {activeDialog === "reject" ? (
        <VerificationDecisionDialog
          decision="reject"
          title="Rechazar verificación"
          primaryText="¿Confirmás que querés rechazar esta verificación?"
          secondaryText="El usuario continuará sin verificar. El motivo quedará registrado como parte de la revisión administrativa."
          notesLabel="Motivo del rechazo"
          notesPlaceholder="Explicá brevemente por qué se rechaza la verificación."
          notesRequired
          confirmationLabel="Confirmo que revisé la documentación enviada y deseo rechazar esta verificación."
          confirmLabel="Confirmar rechazo"
          pendingLabel="Rechazando..."
          notes={dialogState.notes}
          confirmed={dialogState.confirmed}
          errorMessage={dialogState.errorMessage}
          isPending={isPending}
          onNotesChange={(value) =>
            setDialogState((current) => ({ ...current, notes: value, errorMessage: null }))
          }
          onConfirmedChange={(value) =>
            setDialogState((current) => ({ ...current, confirmed: value }))
          }
          onCancel={closeDialog}
          onSubmit={submitDecision}
        />
      ) : null}
    </section>
  );
}
