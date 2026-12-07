
import {
  PROJECT_ROUTES,
  OBJECT_3D_ROUTES,
  createObject3DRequestSchema,
  updateObject3DRequestSchema,
  type CreateObject3DRequest,
  type UpdateObject3DRequest,
  type Object3DResponse,
  type Object3DListResponse
} from "@projection/shared";

import {
  authenticatedRequest
} from "./authenticated-api.service";

/**
 * Obtiene los objetos tridimensionales
 * pertenecientes a un proyecto.
 */
export async function getObjects3D(
  projectId: string
): Promise<Object3DListResponse> {
  return authenticatedRequest<Object3DListResponse>(
    PROJECT_ROUTES.objects3D(projectId)
  );
}

/**
 * Obtiene un objeto tridimensional individual.
 */
export async function getObject3D(
  objectId: string
): Promise<Object3DResponse> {
  return authenticatedRequest<Object3DResponse>(
    OBJECT_3D_ROUTES.byId(objectId)
  );
}

/**
 * Crea un objeto tridimensional.
 */
export async function createObject3D(
  projectId: string,
  data: CreateObject3DRequest
): Promise<Object3DResponse> {
  const payload =
    createObject3DRequestSchema.parse(data);

  return authenticatedRequest<Object3DResponse>(
    PROJECT_ROUTES.objects3D(projectId),
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    }
  );
}

/**
 * Actualiza las propiedades persistentes
 * de un objeto tridimensional.
 */
export async function updateObject3D(
  objectId: string,
  data: UpdateObject3DRequest
): Promise<Object3DResponse> {
  const payload =
    updateObject3DRequestSchema.parse(data);

  return authenticatedRequest<Object3DResponse>(
    OBJECT_3D_ROUTES.byId(objectId),
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    }
  );
}

/**
 * Restaura el estado persistido del objeto.
 *
 * No realiza modificaciones en MariaDB.
 * Backend invalida las transformaciones
 * temporales y sincroniza el estado recuperado.
 */
export async function restoreObject3D(
  objectId: string
): Promise<Object3DResponse> {
  return authenticatedRequest<Object3DResponse>(
    `${OBJECT_3D_ROUTES.byId(objectId)}/restore`,
    {
      method: "POST"
    }
  );
}

/**
 * Elimina un objeto tridimensional.
 */
export async function deleteObject3D(
  objectId: string
): Promise<void> {
  return authenticatedRequest<void>(
    OBJECT_3D_ROUTES.byId(objectId),
    {
      method: "DELETE"
    }
  );
}
