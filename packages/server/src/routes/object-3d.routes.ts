
import { Router } from "express";

import type { Response } from "express";

import {
  createObject3DRequestSchema,
  updateObject3DRequestSchema
} from "@projection/shared";

import {
  requireAuth
} from "../middleware/auth.middleware.js";

import {
  projectBelongsToUser
} from "../repositories/surface.repository.js";

import {
  createObject3D,
  getObjects3DByProject,
  getObject3DForUser,
  updateObject3D,
  deleteObject3D,
  Object3DRepositoryError
} from "../repositories/object-3d.repository.js";

export const object3DRouter = Router();

object3DRouter.use(requireAuth);

/**
 * Gestiona errores controlados del repositorio.
 */
function handleRepositoryError(
  error: unknown,
  res: Response
): boolean {
  if (
    !(error instanceof Object3DRepositoryError)
  ) {
    return false;
  }

  switch (error.code) {
    case "PROJECT_NOT_FOUND":
      res.status(404).json({
        error: error.code
      });
      return true;

    case "OBJECT_3D_LIMIT_REACHED":
      res.status(409).json({
        error: error.code
      });
      return true;

    case "INVALID_MEDIA_REFERENCE":
      res.status(400).json({
        error: error.code
      });
      return true;
  }

  return false;
}

/**
 * Crear un objeto tridimensional.
 */
object3DRouter.post(
  "/projects/:projectId/objects-3d",
  async (req, res) => {
    const projectId = String(
      req.params.projectId
    );

    const parsed =
      createObject3DRequestSchema.safeParse(
        req.body
      );

    if (!parsed.success) {
      res.status(400).json({
        error: "VALIDATION_ERROR",
        details: parsed.error.flatten()
      });
      return;
    }

    try {
      const object = await createObject3D(
        projectId,
        req.user!.id,
        parsed.data
      );

      res.status(201).json({ object });

    } catch (error) {
      if (!handleRepositoryError(error, res)) {
        throw error;
      }
    }
  }
);

/**
 * Listar los objetos de un proyecto.
 */
object3DRouter.get(
  "/projects/:projectId/objects-3d",
  async (req, res) => {
    const projectId = String(
      req.params.projectId
    );

    const ownsProject =
      await projectBelongsToUser(
        projectId,
        req.user!.id
      );

    if (!ownsProject) {
      res.status(404).json({
        error: "PROJECT_NOT_FOUND"
      });
      return;
    }

    const objects =
      await getObjects3DByProject(projectId);

    res.status(200).json({ objects });
  }
);

/**
 * Consultar un objeto tridimensional.
 */
object3DRouter.get(
  "/objects-3d/:objectId",
  async (req, res) => {
    const object = await getObject3DForUser(
      String(req.params.objectId),
      req.user!.id
    );

    if (!object) {
      res.status(404).json({
        error: "OBJECT_3D_NOT_FOUND"
      });
      return;
    }

    res.status(200).json({ object });
  }
);

/**
 * Actualizar un objeto tridimensional.
 */
object3DRouter.patch(
  "/objects-3d/:objectId",
  async (req, res) => {
    const objectId = String(
      req.params.objectId
    );

    const parsed =
      updateObject3DRequestSchema.safeParse(
        req.body
      );

    if (!parsed.success) {
      res.status(400).json({
        error: "VALIDATION_ERROR",
        details: parsed.error.flatten()
      });
      return;
    }

    try {
      const object = await updateObject3D(
        objectId,
        req.user!.id,
        parsed.data
      );

      if (!object) {
        res.status(404).json({
          error: "OBJECT_3D_NOT_FOUND"
        });
        return;
      }

      res.status(200).json({ object });

    } catch (error) {
      if (!handleRepositoryError(error, res)) {
        throw error;
      }
    }
  }
);

/**
 * Eliminar un objeto tridimensional.
 */
object3DRouter.delete(
  "/objects-3d/:objectId",
  async (req, res) => {
    const deleted = await deleteObject3D(
      String(req.params.objectId),
      req.user!.id
    );

    if (!deleted) {
      res.status(404).json({
        error: "OBJECT_3D_NOT_FOUND"
      });
      return;
    }

    res.status(204).send();
  }
);
