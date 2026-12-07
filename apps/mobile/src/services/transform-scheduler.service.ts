
import type {
  Object3DTransformPayload
} from "@projection/shared";

type TransformSender = (
  payload: Object3DTransformPayload
) => void;

type TimerHandle = ReturnType<typeof setTimeout>;

interface PendingTransform {
  payload: Object3DTransformPayload;
  send: TransformSender;
}

interface TransformEntry {
  lastSentAt: number | null;
  pending: PendingTransform | null;
  timer: TimerHandle | null;
}

/**
 * Controla la frecuencia de transmisión de
 * transformaciones tridimensionales.
 *
 * Características:
 *
 * - Limitación independiente por sesión y objeto.
 * - Ejecución inicial inmediata.
 * - Conservación de la última actualización pendiente.
 * - Ejecución final al concluir el intervalo.
 * - Cancelación de temporizadores obsoletos.
 *
 * No realiza operaciones de red directamente.
 */
export class TransformScheduler {
  private readonly entries =
    new Map<string, TransformEntry>();

  constructor(
    private readonly intervalMs: number
  ) {
    if (
      !Number.isFinite(intervalMs) ||
      intervalMs <= 0
    ) {
      throw new Error(
        "Transform interval must be greater than zero"
      );
    }
  }

  /**
   * Identifica una transformación dentro
   * de una sesión específica.
   */
  private getKey(
    sessionId: string,
    objectId: string
  ): string {
    return JSON.stringify([
      sessionId,
      objectId
    ]);
  }

  /**
   * Programa una transformación.
   *
   * Si existe una actualización pendiente,
   * se sustituye por la más reciente.
   */
  schedule(
    payload: Object3DTransformPayload,
    send: TransformSender
  ): void {
    const key = this.getKey(
      payload.sessionId,
      payload.objectId
    );

    let entry = this.entries.get(key);

    if (!entry) {
      entry = {
        lastSentAt: null,
        pending: null,
        timer: null
      };

      this.entries.set(key, entry);
    }

    entry.pending = {
      payload,
      send
    };

    const now = Date.now();

    const elapsed =
      entry.lastSentAt === null
        ? this.intervalMs
        : Math.max(0, now - entry.lastSentAt);

    // Leading edge:
    // transmitir inmediatamente si el intervalo
    // requerido ya transcurrió.
    if (elapsed >= this.intervalMs) {
      this.dispatch(entry);
      return;
    }

    // Ya existe una ejecución programada.
    // Solo se actualiza el valor pendiente.
    if (entry.timer !== null) {
      return;
    }

    const remaining =
      this.intervalMs - elapsed;

    // Trailing edge:
    // transmitir el último valor pendiente
    // al concluir el intervalo.
    const scheduledEntry = entry;

    scheduledEntry.timer = setTimeout(() => {
      scheduledEntry.timer = null;

      if (
        this.entries.get(key) !== scheduledEntry
      ) {
        return;
      }

      this.dispatch(scheduledEntry);
    }, remaining);
  }

  /**
   * Transmite la transformación pendiente.
   */
  private dispatch(
    entry: TransformEntry
  ): void {
    if (entry.timer !== null) {
      clearTimeout(entry.timer);
      entry.timer = null;
    }

    const pending = entry.pending;

    if (!pending) {
      return;
    }

    entry.pending = null;
    entry.lastSentAt = Date.now();

    pending.send(pending.payload);
  }

  /**
   * Cancela las actualizaciones pendientes
   * de un objeto específico.
   */
  cancel(
    sessionId: string,
    objectId: string
  ): void {
    const key = this.getKey(
      sessionId,
      objectId
    );

    const entry = this.entries.get(key);

    if (!entry) {
      return;
    }

    if (entry.timer !== null) {
      clearTimeout(entry.timer);
    }

    entry.timer = null;
    entry.pending = null;

    this.entries.delete(key);
  }

  /**
   * Cancela todas las actualizaciones pendientes.
   *
   * Debe ejecutarse al finalizar una sesión,
   * desconectar el socket o desmontar el proveedor.
   */
  clear(): void {
    for (const entry of this.entries.values()) {
      if (entry.timer !== null) {
        clearTimeout(entry.timer);
      }

      entry.timer = null;
      entry.pending = null;
    }

    this.entries.clear();
  }
}
