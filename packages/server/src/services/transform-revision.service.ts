
/**
 * Identificador interno de una revisión.
 */
export type TransformRevision = symbol;

/**
 * Controla la vigencia de las transformaciones
 * temporales de los objetos tridimensionales.
 *
 * Una revisión cambia cuando una operación
 * persistente invalida las transformaciones
 * que todavía están en procesamiento.
 */
export class TransformRevisionGuard {
  private readonly revisions =
    new Map<string, TransformRevision>();

  /**
   * Obtiene la revisión vigente del objeto.
   */
  capture(objectId: string): TransformRevision {
    let revision = this.revisions.get(objectId);

    if (!revision) {
      revision = Symbol(objectId);

      this.revisions.set(objectId, revision);
    }

    return revision;
  }

  /**
   * Comprueba que la revisión capturada
   * continúa siendo válida.
   */
  isCurrent(
    objectId: string,
    revision: TransformRevision
  ): boolean {
    return this.revisions.get(objectId) === revision;
  }

  /**
   * Invalida las revisiones anteriores.
   *
   * Las operaciones posteriores capturarán
   * una nueva revisión independiente.
   */
  invalidate(objectId: string): void {
    this.revisions.delete(objectId);
  }

  /**
   * Elimina todas las revisiones registradas.
   */
  clear(): void {
    this.revisions.clear();
  }
}

/**
 * Instancia compartida entre los controladores
 * REST y Socket.IO del proceso Backend.
 */
export const transformRevisionGuard =
  new TransformRevisionGuard();
