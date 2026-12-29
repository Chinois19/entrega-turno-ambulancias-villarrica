import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  addDoc,
  query,
  orderBy,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  where,
  writeBatch,
  deleteDoc,
  deleteField,
} from "firebase/firestore";
import {
  ref as storageRef,
  uploadString,
  getDownloadURL,
} from "firebase/storage";
import { db, storage } from "./config";
import { AppUser, Ambulancia, TurnoEntrega, Novedad, TipoTurno } from "../types";
import { AMBULANCIAS_INICIALES } from "../data/seedData";
import { formatProperName, formatRut } from "../utils/authUtils";

function normalizeUserProfile(raw: AppUser): AppUser {
  return {
    ...raw,
    nombre: formatProperName(raw.nombre),
  };
}

// ─── Type guard ───────────────────────────────────────────────────────────────
function isNonEmpty(val: unknown): boolean {
  if (val === null || val === undefined) return false;
  if (typeof val === "string") return val.trim().length > 0;
  return true;
}

// ─── Signature upload to Firebase Storage ─────────────────────────────────────
// Stores the base64 PNG in Storage and returns the public download URL.
// This keeps Firestore documents lean (no embedded large strings).
export async function uploadSignature(
  folioId: string,
  role: "conductor_saliente" | "conductor_entrante" | "tens_saliente" | "tens_entrante",
  base64DataUrl: string
): Promise<string> {
  if (!base64DataUrl || base64DataUrl.length < 50) return "";
  const path = `firmas/${folioId}/${role}.png`;
  const sRef = storageRef(storage, path);
  await uploadString(sRef, base64DataUrl, "data_url");
  return await getDownloadURL(sRef);
}

// ─── Seed ambulancias if empty ────────────────────────────────────────────────
export async function seedAmbulanciasIfEmpty(): Promise<void> {
  // Desactivado para producción: Las ambulancias se gestionan exclusivamente desde el Mantenedor de Flota
  return;
}

// ──────────────────────────────────────────────────────────────────────────────
// USUARIOS
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Get all users from Firestore.
 * Auth context uses this to load profiles after Firebase Auth login.
 */
export async function getUsuarios(): Promise<AppUser[]> {
  const snap = await getDocs(collection(db, "usuarios"));
  return snap.docs.map((d) => normalizeUserProfile({ ...d.data(), id: d.id } as AppUser));
}

/**
 * Get a single user profile by Firebase Auth UID.
 */
export async function getUsuarioByUid(uid: string): Promise<AppUser | null> {
  const snap = await getDoc(doc(db, "usuarios", uid));
  if (!snap.exists()) return null;
  return normalizeUserProfile({ ...snap.data(), id: snap.id } as AppUser);
}

/**
 * Get a single user profile by email (for login fallback lookup).
 */
export async function getUsuarioByEmail(email: string): Promise<AppUser | null> {
  const q = query(collection(db, "usuarios"), where("email", "==", email.toLowerCase()));
  const snap = await getDocs(q);
  if (snap.empty) return null;
  return normalizeUserProfile({ ...snap.docs[0].data(), id: snap.docs[0].id } as AppUser);
}

/**
 * Save (upsert) a user profile in Firestore.
 * ID must be the Firebase Auth UID.
 */
export async function saveUsuario(usuario: AppUser): Promise<void> {
  const normalized = normalizeUserProfile(usuario);
  // Clean undefined fields to prevent Firestore errors
  const cleanData: Record<string, any> = {};
  Object.entries(normalized).forEach(([k, v]) => {
    if (v !== undefined) {
      cleanData[k] = v;
    }
  });
  await setDoc(doc(db, "usuarios", usuario.id), {
    ...cleanData,
    actualizadoEn: serverTimestamp(),
  }, { merge: true });
}

/**
 * Migrate user profile to a new Firebase Auth UID when Admin / Transporte forces a new password,
 * preserving all profile fields, roles, and encrypted credentials in `usuarios`.
 */
export async function migrateUsuarioUid(oldUid: string, newProfile: AppUser): Promise<void> {
  await saveUsuario(newProfile);
  if (oldUid && oldUid !== newProfile.id) {
    try {
      await deleteDoc(doc(db, "usuarios", oldUid));
    } catch {
      // Ignore if old doc already removed
    }
  }
}

/**
 * Subscribe in real time to all user profiles in `usuarios` collection.
 */
export function subscribeUsuarios(callback: (usuarios: AppUser[]) => void): () => void {
  const q = query(collection(db, "usuarios"), orderBy("nombre"));
  return onSnapshot(q, (snap) => {
    const list = snap.docs
      .map((d) => normalizeUserProfile({ ...d.data(), id: d.id } as AppUser))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    callback(list);
  });
}

/**
 * Delete a user profile permanently from Firestore and clean up rut_lookup.
 */
export async function deleteUsuario(uid: string, rut?: string): Promise<void> {
  await deleteDoc(doc(db, "usuarios", uid));
  if (rut) {
    const cleanRut = rut.replace(/[^0-9kK]/g, "").toLowerCase();
    try {
      await deleteDoc(doc(db, "rut_lookup", cleanRut));
    } catch {
      // Ignore if rut_lookup entry didn't exist
    }
  }
}

/**
 * Elimina una cuenta sacándola del listado activo, bloqueando el acceso futuro
 * pero preservando íntegramente sus registros y firmas históricas por acreditación.
 */
export async function eliminarCuentaUsuario(
  uid: string,
  rut: string,
  motivo?: string,
  eliminadoPor?: string
): Promise<void> {
  const cleanRut = rut.replace(/[^0-9kK]/g, "").toLowerCase();
  const fechaIso = new Date().toISOString();

  // 1. Marcar usuario como eliminado en su documento de Firestore
  await updateDoc(doc(db, "usuarios", uid), {
    activo: false,
    eliminado: true,
    motivoBaja: motivo || "Baja del sistema por Transporte / Administración",
    eliminadoEn: fechaIso,
    eliminadoPor: eliminadoPor || "Administración",
    actualizadoEn: serverTimestamp(),
  });

  // 2. Registrar bloqueo en rut_lookup para impedir inicio de sesión y registro futuro
  if (cleanRut) {
    await setDoc(doc(db, "rut_lookup", cleanRut), {
      activo: false,
      bloqueado: true,
      eliminado: true,
      motivoBaja: motivo || "Cuenta dada de baja",
      eliminadoEn: fechaIso,
      actualizadoEn: serverTimestamp(),
    }, { merge: true });
  }
}

/**
 * Reactiva una cuenta dada de baja si la administración así lo requiere.
 */
export async function reactivarCuentaUsuario(uid: string, rut: string): Promise<void> {
  const cleanRut = rut.replace(/[^0-9kK]/g, "").toLowerCase();

  await updateDoc(doc(db, "usuarios", uid), {
    activo: true,
    eliminado: false,
    motivoBaja: null,
    eliminadoEn: null,
    eliminadoPor: null,
    actualizadoEn: serverTimestamp(),
  });

  if (cleanRut) {
    await setDoc(doc(db, "rut_lookup", cleanRut), {
      activo: true,
      bloqueado: false,
      eliminado: false,
      actualizadoEn: serverTimestamp(),
    }, { merge: true });
  }
}

/**
 * Verifica si un RUN está registrado como cuenta eliminada / bloqueada para prevenir registros duplicados.
 */
export async function verificarRutBloqueado(rut: string): Promise<{ bloqueado: boolean; motivo?: string; fecha?: string } | null> {
  const clean = rut.replace(/[^0-9kK]/g, "").toLowerCase();
  try {
    const snap = await getDoc(doc(db, "rut_lookup", clean));
    if (snap.exists() && snap.data().bloqueado) {
      return {
        bloqueado: true,
        motivo: snap.data().motivoBaja,
        fecha: snap.data().eliminadoEn,
      };
    }
  } catch {
    // Lookup ignore
  }
  return null;
}

/**
 * Mark user's last access timestamp.
 */
export async function updateUltimoAcceso(uid: string): Promise<void> {
  await updateDoc(doc(db, "usuarios", uid), {
    ultimoAcceso: serverTimestamp(),
  });
}

/**
 * Update isTemporaryPassword flag and encrypted password in `usuarios` collection (after user sets their own password).
 */
export async function updateIsTemporaryPassword(
  uid: string,
  value: boolean,
  passwordHash?: string,
  passwordEncrypted?: string
): Promise<void> {
  const payload: Record<string, any> = {
    isTemporaryPassword: value,
    actualizadoEn: serverTimestamp(),
  };
  if (passwordHash) payload.passwordHash = passwordHash;
  if (passwordEncrypted) payload.passwordEncrypted = passwordEncrypted;
  await updateDoc(doc(db, "usuarios", uid), payload);
}

/**
 * Register or update the RUT -> Email mapping and safe operative directory metadata in `rut_lookup`.
 * Never stores passwords or hashes; safe for Conductores and TENS to read for dropdown rosters.
 */
export async function saveRutLookup(
  cleanRut: string,
  email: string,
  nombre?: string,
  meta?: { rol?: string; activo?: boolean; eliminado?: boolean; rutFormatted?: string }
): Promise<void> {
  const payload: Record<string, any> = {
    email: email.trim().toLowerCase(),
    rut: cleanRut,
    rutFormatted: meta?.rutFormatted || formatRut(cleanRut),
    nombre: formatProperName(nombre || ''),
    actualizadoEn: serverTimestamp(),
  };
  if (meta?.rol !== undefined) payload.rol = meta.rol;
  if (meta?.activo !== undefined) payload.activo = meta.activo;
  if (meta?.eliminado !== undefined) payload.eliminado = meta.eliminado;

  await setDoc(doc(db, "rut_lookup", cleanRut), payload, { merge: true });
}

/**
 * Safe operative staff directory for Conductor and TENS handover forms.
 * Reads from `rut_lookup` (accessible to all operative roles without exposing `usuarios` credentials).
 */
export async function getPersonalOperativo(
  rol: "conductor" | "tens"
): Promise<{ rut: string; nombre: string }[]> {
  const seen = new Map<string, { rut: string; nombre: string }>();

  try {
    const snap = await getDocs(collection(db, "rut_lookup"));
    for (const d of snap.docs) {
      const data = d.data() as Record<string, any>;
      if (data.rol !== rol) continue;
      if (data.activo === false || data.eliminado === true || data.bloqueado === true) continue;
      const nombre = formatProperName(data.nombre);
      const formattedRut = formatRut(data.rutFormatted || data.rut || d.id);
      const key = formattedRut.replace(/[^0-9kK]/g, "").toLowerCase();
      if (nombre && key) {
        seen.set(key, { rut: formattedRut, nombre });
      }
    }
  } catch (err) {
    console.warn("Advertencia consultando directorio operativo:", err);
  }

  // Fallback for Admin/Transporte/Calidad if directory hasn't been populated for a role yet
  if (seen.size === 0) {
    try {
      const users = await getUsuarios();
      for (const u of users) {
        if (u.rol !== rol || !u.activo || u.eliminado) continue;
        const nombre = formatProperName(u.nombre);
        const formattedRut = formatRut(u.rut);
        const key = formattedRut.replace(/[^0-9kK]/g, "").toLowerCase();
        if (nombre && key) {
          seen.set(key, { rut: formattedRut, nombre });
        }
      }
    } catch {
      // Conductores/TENS do not have read access to `usuarios` by design
    }
  }

  return Array.from(seen.values()).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

/**
 * Resolve an input (RUT or email) to the actual Firebase Auth login email
 */
export async function resolveAuthEmail(input: string): Promise<string> {
  const trimmed = (input || '').trim().toLowerCase();
  if (trimmed.includes('@')) {
    return trimmed;
  }
  const clean = trimmed.replace(/[^0-9kK]/g, '');
  if (clean === '141012991') {
    return 'gonzalop14@gmail.com';
  }
  try {
    const snap = await getDoc(doc(db, "rut_lookup", clean));
    if (snap.exists() && snap.data().email) {
      return snap.data().email;
    }
  } catch (e) {
    // Fallback if offline or lookup fails
  }
  return `${clean}@hospitalvillarrica.cl`;
}

// ──────────────────────────────────────────────────────────────────────────────
// AMBULANCIAS
// ──────────────────────────────────────────────────────────────────────────────

export async function getAmbulancias(): Promise<Ambulancia[]> {
  const snap = await getDocs(collection(db, "ambulancias"));
  return snap.docs
    .map((d) => d.data() as Ambulancia)
    .filter((a) => !a.eliminado && a.activo !== false);
}

export async function saveAmbulancia(ambulancia: Ambulancia): Promise<void> {
  await setDoc(doc(db, "ambulancias", ambulancia.patente), {
    ...ambulancia,
    eliminado: false,
    activo: true
  }, {
    merge: true,
  });
}

export async function eliminarAmbulancia(patente: string): Promise<void> {
  await updateDoc(doc(db, "ambulancias", patente), {
    eliminado: true,
    activo: false,
    estado: 'fuera_servicio',
    actualizadoEn: serverTimestamp()
  });
}

/**
 * Subscribe to real-time ambulancia updates.
 * Returns unsubscribe function for useEffect cleanup.
 */
export function subscribeAmbulancias(
  callback: (data: Ambulancia[]) => void
): () => void {
  return onSnapshot(collection(db, "ambulancias"), (snap) => {
    const list = snap.docs
      .map((d) => d.data() as Ambulancia)
      .filter((a) => !a.eliminado && a.activo !== false);
    callback(list);
  });
}

// ──────────────────────────────────────────────────────────────────────────────
// ENTREGAS DE TURNO
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Local calendar date key (YYYY-MM-DD) matching the browser's local timezone (Chile).
 */
export function getLocalDateKey(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * One-time fetch (for forms that need to look up existing open turnos).
 */
export async function getTurnos(): Promise<TurnoEntrega[]> {
  const q = query(collection(db, "entregas_turno"), orderBy("fecha", "desc"));
  const snap = await getDocs(q);
  return snap.docs.map((d) => d.data() as TurnoEntrega);
}

/**
 * Automatically locate an open turno waiting for the given counterpart role
 * matching exact vehicle plate + local calendar day + shift type.
 */
export async function findMatchingOpenTurno(params: {
  patente: string;
  fechaIso: string;
  turnoTipo: TipoTurno;
  roleToFill: "conductor" | "tens";
}): Promise<TurnoEntrega | null> {
  const targetPlate = params.patente.trim().toUpperCase();
  const targetDay = getLocalDateKey(params.fechaIso);
  if (!targetPlate || !targetDay) return null;

  const allTurnos = await getTurnos();
  const match = allTurnos.find((t) => {
    if (t.patente.trim().toUpperCase() !== targetPlate) return false;
    if (t.turnoTipo !== params.turnoTipo) return false;
    if (getLocalDateKey(t.fecha) !== targetDay) return false;
    if (params.roleToFill === "tens") {
      return !t.tensSaliente && Boolean(t.conductorSaliente);
    }
    return !t.conductorSaliente && Boolean(t.tensSaliente);
  });

  return match || null;
}

export interface TurnoConsolidationPair {
  conductorTurno: TurnoEntrega;
  tensTurno: TurnoEntrega;
  patente: string;
  fechaKey: string;
  turnoTipo: TipoTurno;
}

/**
 * Detect historical split pairs (one Conductor-only + one TENS-only)
 * sharing the exact same vehicle, local calendar day, and shift type.
 */
export function findConsolidatableTurnoPairs(turnos: TurnoEntrega[]): TurnoConsolidationPair[] {
  const conductorOnly = turnos.filter((t) => Boolean(t.conductorSaliente) && !t.tensSaliente);
  const tensOnly = turnos.filter((t) => Boolean(t.tensSaliente) && !t.conductorSaliente);

  const usedTensIds = new Set<string>();
  const pairs: TurnoConsolidationPair[] = [];

  for (const cond of conductorOnly) {
    const condPlate = cond.patente.trim().toUpperCase();
    const condDay = getLocalDateKey(cond.fecha);
    if (!condPlate || !condDay) continue;

    // Pick closest-in-time matching TENS-only record for the same plate, day, and shift
    const condMs = new Date(cond.fecha).getTime();
    let bestMatch: TurnoEntrega | null = null;
    let bestDiff = Number.POSITIVE_INFINITY;

    for (const tens of tensOnly) {
      if (usedTensIds.has(tens.id)) continue;
      if (tens.patente.trim().toUpperCase() !== condPlate) continue;
      if (tens.turnoTipo !== cond.turnoTipo) continue;
      if (getLocalDateKey(tens.fecha) !== condDay) continue;

      const diff = Math.abs(new Date(tens.fecha).getTime() - condMs);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestMatch = tens;
      }
    }

    if (bestMatch) {
      usedTensIds.add(bestMatch.id);
      pairs.push({
        conductorTurno: cond,
        tensTurno: bestMatch,
        patente: cond.patente,
        fechaKey: condDay,
        turnoTipo: cond.turnoTipo,
      });
    }
  }

  return pairs;
}

/**
 * Merge a split pair (Conductor-only + TENS-only) into a single complete record,
 * re-pointing any TENS novedades to the unified folio before removing the duplicate doc.
 */
export async function consolidarParTurnos(
  conductorTurno: TurnoEntrega,
  tensTurno: TurnoEntrega
): Promise<void> {
  const now = new Date().toISOString();
  const hasNovedades =
    conductorTurno.estado === "con_novedades" || tensTurno.estado === "con_novedades";

  const merged: TurnoEntrega = {
    ...conductorTurno,
    tensSaliente: tensTurno.tensSaliente,
    tensEntrante: tensTurno.tensEntrante,
    observacionesTensSaliente: tensTurno.observacionesTensSaliente,
    observacionesTensEntrante: tensTurno.observacionesTensEntrante,
    checklistTens: tensTurno.checklistTens,
    estado: hasNovedades ? "con_novedades" : "completo",
    actualizadoEn: now,
  };

  await saveTurno(merged);

  // Re-point any novedades tied to the removed TENS-only document to the consolidated folio
  try {
    const novSnap = await getDocs(
      query(collection(db, "novedades"), where("turnoId", "==", tensTurno.id))
    );
    for (const d of novSnap.docs) {
      await updateDoc(d.ref, {
        turnoId: conductorTurno.id,
        folioTurno: conductorTurno.codigoFolio,
      });
    }
  } catch (e) {
    console.warn("Advertencia reasignando novedades al consolidar turnos:", e);
  }

  await deleteDoc(doc(db, "entregas_turno", tensTurno.id));
}

/**
 * Propagate an official user name change retroactively across historical
 * `entregas_turno` and `novedades` documents without altering signatures,
 * RUTs, checklists, or credentials.
 */
export async function propagarCambioNombreUsuario(params: {
  rut: string;
  oldName: string;
  newName: string;
}): Promise<{ turnosActualizados: number; novedadesActualizadas: number }> {
  const cleanTargetRut = (params.rut || "").replace(/[^0-9kK]/g, "").toUpperCase();
  const normalizeText = (s?: string) =>
    (s || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .replace(/\s+/g, " ")
      .toLowerCase();

  const oldNormalized = normalizeText(params.oldName);
  const targetName = formatProperName(params.newName);
  if (!targetName) return { turnosActualizados: 0, novedadesActualizadas: 0 };

  const matchesSig = (sig?: { nombre?: string; rut?: string }) => {
    if (!sig) return false;
    if (cleanTargetRut && (sig.rut || "").replace(/[^0-9kK]/g, "").toUpperCase() === cleanTargetRut) {
      return true;
    }
    return Boolean(oldNormalized && normalizeText(sig.nombre) === oldNormalized);
  };

  let turnosActualizados = 0;
  const tSnap = await getDocs(collection(db, "entregas_turno"));
  for (const d of tSnap.docs) {
    const t = d.data() as TurnoEntrega;
    const patch: Record<string, string> = {};
    if (matchesSig(t.conductorSaliente) && t.conductorSaliente?.nombre !== targetName) {
      patch["conductorSaliente.nombre"] = targetName;
    }
    if (matchesSig(t.conductorEntrante) && t.conductorEntrante?.nombre !== targetName) {
      patch["conductorEntrante.nombre"] = targetName;
    }
    if (matchesSig(t.tensSaliente) && t.tensSaliente?.nombre !== targetName) {
      patch["tensSaliente.nombre"] = targetName;
    }
    if (matchesSig(t.tensEntrante) && t.tensEntrante?.nombre !== targetName) {
      patch["tensEntrante.nombre"] = targetName;
    }
    if (oldNormalized && normalizeText(t.creadoPor) === oldNormalized && t.creadoPor !== targetName) {
      patch["creadoPor"] = targetName;
    }
    if (Object.keys(patch).length > 0) {
      await updateDoc(doc(db, "entregas_turno", d.id), patch);
      turnosActualizados += 1;
    }
  }

  let novedadesActualizadas = 0;
  const nSnap = await getDocs(collection(db, "novedades"));
  for (const d of nSnap.docs) {
    const n = d.data() as Novedad;
    if (oldNormalized && normalizeText(n.reportadoPor) === oldNormalized && n.reportadoPor !== targetName) {
      await updateDoc(doc(db, "novedades", d.id), { reportadoPor: targetName });
      novedadesActualizadas += 1;
    }
  }

  return { turnosActualizados, novedadesActualizadas };
}

/**
 * Save a turno using merge:true — critical for multi-role workflows.
 * Conductor saves first. TENS later updates the same document without
 * overwriting conductor data. Also validates required fields before saving.
 */
export async function saveTurno(turno: TurnoEntrega): Promise<void> {
  // Guard: reject empty or zero-value submissions that could corrupt data
  if (!isNonEmpty(turno.patente)) throw new Error("Patente no puede estar vacía.");
  if (!isNonEmpty(turno.id)) throw new Error("ID de turno no puede estar vacío.");
  if (!isNonEmpty(turno.creadoPor)) throw new Error("Debe identificarse el creador del turno.");

  // Remove undefined properties before persisting to prevent Firestore errors
  const cleanTurno: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(turno)) {
    if (v !== undefined) {
      cleanTurno[k] = v;
    }
  }

  await setDoc(
    doc(db, "entregas_turno", turno.id),
    {
      ...cleanTurno,
      actualizadoEn: serverTimestamp(),
    },
    { merge: true }  // ← CRITICAL: prevents overwriting existing conductor/TENS data
  );
}

/**
 * Update specific fields of a turno document cleanly (e.g. by Transporte/Admin),
 * ensuring individual fields are updated without destroying unmodified nested structures.
 */
export async function updateTurnoParcial(turnoId: string, updates: Partial<TurnoEntrega>): Promise<void> {
  const cleanUpdates: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(updates)) {
    if (v !== undefined) {
      cleanUpdates[k] = v;
    }
  }

  await updateDoc(doc(db, "entregas_turno", turnoId), {
    ...cleanUpdates,
    actualizadoEn: serverTimestamp(),
  });
}

/**
 * Delete ONLY the Conductor record from a turno:
 * Removes conductorSaliente, conductorEntrante, observaciones, and checklistConductor.
 * If TENS record is also empty, deletes the entire document. Otherwise updates status to 'pendiente_conductor'.
 */
export async function deleteRegistroConductor(turnoId: string): Promise<{ deletedEntireTurno: boolean }> {
  const snap = await getDoc(doc(db, "entregas_turno", turnoId));
  if (!snap.exists()) return { deletedEntireTurno: false };

  const data = snap.data() as TurnoEntrega;
  const hasTens = Boolean(data.tensSaliente || data.checklistTens);

  // Cascade delete any novedades originating from conductor
  try {
    const novSnap = await getDocs(
      query(
        collection(db, "novedades"),
        where("turnoId", "==", turnoId),
        where("tipoOrigen", "==", "conductor")
      )
    );
    for (const d of novSnap.docs) {
      await deleteDoc(d.ref);
    }
  } catch (e) {
    console.warn("Error eliminando novedades de conductor:", e);
  }

  if (!hasTens) {
    // If there is no TENS record, we can safely delete the whole document
    await deleteDoc(doc(db, "entregas_turno", turnoId));
    return { deletedEntireTurno: true };
  } else {
    // Keep TENS record intact, clear only conductor fields
    await updateDoc(doc(db, "entregas_turno", turnoId), {
      conductorSaliente: deleteField(),
      conductorEntrante: deleteField(),
      observacionesConductorSaliente: deleteField(),
      observacionesConductorEntrante: deleteField(),
      checklistConductor: deleteField(),
      estado: 'pendiente_conductor',
      actualizadoEn: serverTimestamp(),
    });
    return { deletedEntireTurno: false };
  }
}

/**
 * Delete ONLY the TENS record from a turno:
 * Removes tensSaliente, tensEntrante, observaciones, and checklistTens.
 * If Conductor record is also empty, deletes the entire document. Otherwise updates status to 'pendiente_tens'.
 */
export async function deleteRegistroTens(turnoId: string): Promise<{ deletedEntireTurno: boolean }> {
  const snap = await getDoc(doc(db, "entregas_turno", turnoId));
  if (!snap.exists()) return { deletedEntireTurno: false };

  const data = snap.data() as TurnoEntrega;
  const hasConductor = Boolean(data.conductorSaliente || data.checklistConductor);

  // Cascade delete any novedades originating from TENS
  try {
    const novSnap = await getDocs(
      query(
        collection(db, "novedades"),
        where("turnoId", "==", turnoId),
        where("tipoOrigen", "==", "tens")
      )
    );
    for (const d of novSnap.docs) {
      await deleteDoc(d.ref);
    }
  } catch (e) {
    console.warn("Error eliminando novedades de tens:", e);
  }

  if (!hasConductor) {
    // If there is no conductor record, delete whole document
    await deleteDoc(doc(db, "entregas_turno", turnoId));
    return { deletedEntireTurno: true };
  } else {
    // Keep Conductor record intact, clear only TENS fields
    await updateDoc(doc(db, "entregas_turno", turnoId), {
      tensSaliente: deleteField(),
      tensEntrante: deleteField(),
      observacionesTensSaliente: deleteField(),
      observacionesTensEntrante: deleteField(),
      checklistTens: deleteField(),
      estado: 'pendiente_tens',
      actualizadoEn: serverTimestamp(),
    });
    return { deletedEntireTurno: false };
  }
}

/**
 * Delete a turno document and any associated novedades linked to its folio.
 * Available to Encargado de Transporte and Admin to purge test or erroneous entries.
 */
export async function deleteTurno(turnoId: string, folioTurno?: string): Promise<void> {
  // 1. Delete the turno document
  await deleteDoc(doc(db, "entregas_turno", turnoId));

  // 2. Cascade delete any novedades created under this turno if folio provided
  if (folioTurno || turnoId) {
    try {
      const novSnap = await getDocs(
        query(
          collection(db, "novedades"),
          where("turnoId", "==", turnoId)
        )
      );
      for (const d of novSnap.docs) {
        await deleteDoc(d.ref);
      }
      
      if (folioTurno && folioTurno !== turnoId) {
        const novSnap2 = await getDocs(
          query(
            collection(db, "novedades"),
            where("folioTurno", "==", folioTurno)
          )
        );
        for (const d of novSnap2.docs) {
          await deleteDoc(d.ref);
        }
      }
    } catch (e) {
      console.warn("Error eliminando novedades asociadas:", e);
    }
  }
}

/**
 * Real-time listener for the Dashboard — updates automatically when any user
 * saves a turno from any device.
 */
export function subscribeTurnos(
  callback: (data: TurnoEntrega[]) => void
): () => void {
  const q = query(collection(db, "entregas_turno"), orderBy("fecha", "desc"));
  return onSnapshot(q, (snap) => {
    callback(snap.docs.map((d) => d.data() as TurnoEntrega));
  });
}

// ──────────────────────────────────────────────────────────────────────────────
// NOVEDADES
// ──────────────────────────────────────────────────────────────────────────────

export async function getNovedades(): Promise<Novedad[]> {
  const q = query(collection(db, "novedades"), orderBy("reportadoEn", "desc"));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Novedad));
}

export async function saveNovedad(novedad: Novedad): Promise<void> {
  if (!isNonEmpty(novedad.patente)) throw new Error("Novedad debe tener patente.");
  if (!isNonEmpty(novedad.itemAfectado)) throw new Error("Novedad debe identificar el ítem afectado.");

  // Remove undefined properties before persisting to prevent Firestore serialization rejection
  const cleanData: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(novedad)) {
    if (v !== undefined) {
      cleanData[k] = v;
    }
  }

  await setDoc(
    doc(db, "novedades", novedad.id),
    {
      ...cleanData,
      actualizadoEn: serverTimestamp(),
    },
    { merge: true }
  );
}

/**
 * Append a trazabilidad action to the novedades/{id}/acciones subcollection.
 * This keeps the history granular and never overwrites previous actions.
 */
export async function addAccionNovedad(
  novedadId: string,
  accion: { usuario: string; comentario: string; nuevoEstado: string }
): Promise<void> {
  const cleanAccion: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(accion)) {
    if (v !== undefined) {
      cleanAccion[k] = v;
    }
  }

  await addDoc(collection(db, "novedades", novedadId, "acciones"), {
    ...cleanAccion,
    fecha: serverTimestamp(),
  });
}

/**
 * Permanently delete a novedad and its acciones subcollection (exclusive to Admin profile
 * for purging erroneous registrations).
 */
export async function deleteNovedad(novedadId: string): Promise<void> {
  try {
    const accionesSnap = await getDocs(collection(db, "novedades", novedadId, "acciones"));
    for (const accDoc of accionesSnap.docs) {
      await deleteDoc(accDoc.ref);
    }
  } catch (e) {
    console.warn("Advertencia al limpiar subcolección acciones:", e);
  }
  await deleteDoc(doc(db, "novedades", novedadId));
}

/**
 * Real-time listener for the Novedades view.
 */
export function subscribeNovedades(
  callback: (data: Novedad[]) => void
): () => void {
  const q = query(collection(db, "novedades"), orderBy("reportadoEn", "desc"));
  return onSnapshot(q, (snap) => {
    callback(
      snap.docs.map((d) => ({ id: d.id, ...d.data() } as Novedad))
    );
  });
}

// Legacy compat stub — kept for MantenedorUsuariosView which still uses it
export async function updateUsuarioPassword(_userId: string, _newHash: string): Promise<void> {
  // Password changes are now handled exclusively through Firebase Auth
  // (updatePassword from firebase/auth). This stub is a no-op.
  console.warn("updateUsuarioPassword: password management is now done via Firebase Auth.");
}
