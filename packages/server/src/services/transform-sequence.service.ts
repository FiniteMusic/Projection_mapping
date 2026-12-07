
/**
 * Estado de secuencia de un objeto tridimensional.
 */
interface TransformSequenceState {
  lastIssued: number;
  lastApplied: number;
}

/**
 * Controla el orden de las transformaciones
 * tridimensionales recibidas por una conexión.
 *
 * Permite descartar operaciones antiguas que
 * finalizan después de una operación más reciente.
 *
 * No realiza operaciones de red ni de persistencia.
 */
export class TransformSequenceTracker {
  private readonly entries =
    new Map<string, TransformSequenceState>();

  /**
   * Determina si el controlador de secuencias
   * continúa activo.
   */
  private active = true;

  /**
   * Asigna una secuencia a una transformación
   * antes de iniciar su procesamiento asíncrono.
   */
  issue(objectId: string): number {
    if (!this.active) {
      throw new Error(
        "Transform sequence tracker is closed"
      );
    }

    let state = this.entries.get(objectId);

    if (!state) {
      state = {
        lastIssued: 0,
        lastApplied: 0
      };

      this.entries.set(objectId, state);
    }

    state.lastIssued += 1;

    return state.lastIssued;
  }

  /**
   * Determina si una transformación puede aplicarse.
   *
   * Una secuencia anterior o igual a la última
   * aplicada debe descartarse.
   */
  canApply(
    objectId: string,
    sequence: number
  ): boolean {
    if (!this.active) {
      return false;
    }

    const state = this.entries.get(objectId);

    if (!state) {
      return false;
    }

    return (
      Number.isSafeInteger(sequence) &&
      sequence > state.lastApplied &&
      sequence <= state.lastIssued
    );
  }

  /**
   * Registra una transformación como aplicada.
   *
   * Devuelve false cuando la secuencia es obsoleta
   * o el controlador ya no está activo.
   */
  markApplied(
    objectId: string,
    sequence: number
  ): boolean {
    if (!this.canApply(objectId, sequence)) {
      return false;
    }

    const state = this.entries.get(objectId)!;

    state.lastApplied = sequence;

    return true;
  }

  /**
   * Invalida el controlador y libera sus registros.
   *
   * Las operaciones asíncronas que todavía estén
   * pendientes no podrán aplicar transformaciones.
   */
  close(): void {
    this.active = false;

    this.entries.clear();
  }
}
