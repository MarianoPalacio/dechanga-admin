/**
 * Herramienta local para asignar el custom claim admin=true a un usuario Auth existente.
 * No modifica Firestore ni Storage. No imprime secretos ni claims completos.
 *
 * Uso:
 *   npm run admin:set-claim -- correo@dominio.com
 */

import { existsSync, readFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { resolve } from "node:path";

import { getFirebaseAdminAuth } from "../src/lib/firebase/admin";

const CONFIRMATION_WORD = "CONFIRMAR";

/**
 * Carga un archivo .env sin sobrescribir variables ya definidas en el proceso.
 * No registra valores. Solo para ejecución local del script.
 */
function loadEnvFileIfPresent(fileName: string): void {
  const filePath = resolve(process.cwd(), fileName);
  if (!existsSync(filePath)) {
    return;
  }

  const fileContent = readFileSync(filePath, "utf8");
  for (const rawLine of fileContent.split("\n")) {
    const line = rawLine.trim();
    if (line.length === 0 || line.startsWith("#")) {
      continue;
    }

    const separatorIndex = line.indexOf("=");
    if (separatorIndex <= 0) {
      continue;
    }

    const key = line.slice(0, separatorIndex).trim();
    let value = line.slice(separatorIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

/**
 * Enmascara un email para logs (local-part y dominio parcialmente ocultos).
 */
function maskEmail(email: string): string {
  const atIndex = email.indexOf("@");
  if (atIndex <= 0 || atIndex === email.length - 1) {
    return "***";
  }

  const localPart = email.slice(0, atIndex);
  const domain = email.slice(atIndex + 1);
  const visibleLocal = localPart.slice(0, Math.min(2, localPart.length));
  const domainParts = domain.split(".");
  const visibleDomainHead = domainParts[0]?.slice(0, 1) ?? "*";
  const visibleTld = domainParts.length > 1 ? domainParts[domainParts.length - 1] : "***";

  return `${visibleLocal}***@${visibleDomainHead}***.${visibleTld}`;
}

/**
 * Enmascara un UID mostrando solo extremos.
 */
function maskUid(uid: string): string {
  if (uid.length <= 8) {
    return "***";
  }

  return `${uid.slice(0, 4)}…${uid.slice(-4)}`;
}

/**
 * Lee el email desde argv (después de `--` en npm run).
 */
function readTargetEmailFromArgv(argv: string[]): string {
  const emailArgument = argv[2]?.trim() ?? "";
  if (emailArgument.length === 0) {
    throw new Error(
      'Debés indicar un email. Ejemplo: npm run admin:set-claim -- "correo@dominio.com"',
    );
  }

  return emailArgument;
}

/**
 * Solicita confirmación explícita por stdin.
 */
async function askForExplicitConfirmation(maskedEmail: string): Promise<boolean> {
  const readline = createInterface({ input, output });

  try {
    output.write(
      `Se asignará el custom claim admin=true al usuario ${maskedEmail}.\n` +
        `Escribí exactamente ${CONFIRMATION_WORD} para continuar (cualquier otra cosa cancela):\n`,
    );
    const answer = (await readline.question("> ")).trim();
    return answer === CONFIRMATION_WORD;
  } finally {
    readline.close();
  }
}

/**
 * Punto de entrada del script de administración local.
 */
async function main(): Promise<void> {
  loadEnvFileIfPresent(".env.local");

  const targetEmail = readTargetEmailFromArgv(process.argv);
  const maskedTargetEmail = maskEmail(targetEmail);

  const confirmed = await askForExplicitConfirmation(maskedTargetEmail);
  if (!confirmed) {
    output.write("Operación cancelada. No se modificaron claims.\n");
    process.exitCode = 1;
    return;
  }

  const auth = getFirebaseAdminAuth();

  let user;
  try {
    user = await auth.getUserByEmail(targetEmail);
  } catch (error) {
    const code =
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      typeof error.code === "string"
        ? error.code
        : undefined;

    if (code === "auth/user-not-found") {
      throw new Error(`No existe un usuario Auth con el email indicado (${maskedTargetEmail}).`);
    }

    throw new Error("No se pudo consultar el usuario en Firebase Authentication.");
  }

  const existingClaims = user.customClaims ?? {};
  const nextClaims = {
    ...existingClaims,
    admin: true,
  };

  await auth.setCustomUserClaims(user.uid, nextClaims);

  const refreshedUser = await auth.getUser(user.uid);
  const adminClaim = refreshedUser.customClaims?.admin;

  if (adminClaim !== true) {
    throw new Error("El claim admin no quedó en true tras la actualización.");
  }

  output.write("Claim actualizado correctamente.\n");
  output.write(`email: ${maskEmail(refreshedUser.email ?? targetEmail)}\n`);
  output.write(`uid: ${maskUid(refreshedUser.uid)}\n`);
  output.write("admin: true\n");
  output.write(
    "Importante: el usuario debe volver a autenticarse o forzar refresh del ID Token (getIdToken(true)) para que el claim aparezca en el token.\n",
  );
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Error desconocido.";
  output.write(`Error: ${message}\n`);
  process.exitCode = 1;
});
