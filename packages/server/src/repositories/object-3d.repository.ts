
import { randomUUID } from "node:crypto";

import type {
  RowDataPacket,
  ResultSetHeader
} from "mysql2";

import {
  PROJECTION_3D_LIMITS,
  geometry3DSchema,
  transform3DSchema,
  material3DSchema
} from "@projection/shared";

import type {
  Geometry3D,
  Transform3D,
  Material3D,
  ProjectionObject3D
} from "@projection/shared";

import { pool } from "../config/database.js";

/**
 * Representación de un objeto en MariaDB.
 */
interface Object3DRow extends RowDataPacket {
  id: string;
  project_id: string;

  name: string;

  geometry: string | Geometry3D;
  transform: string | Transform3D;

  media_id: string | null;

  color: string;
  opacity: number;
  visible: number | boolean;

  created_at: Date;
  updated_at: Date;
}

/**
 * Datos completos para crear un objeto.
 */
type Object3DData = {
  name: string;
  geometry: Geometry3D;
  transform: Transform3D;
  material: Material3D;
  visible: boolean;
};

/**
 * Cambios parciales de un objeto.
 */
type Object3DChanges = {
  name?: string | undefined;
  geometry?: Geometry3D | undefined;
  transform?: Transform3D | undefined;
  material?: Material3D | undefined;
  visible?: boolean | undefined;
};

/**
 * Errores controlados de persistencia.
 */
export class Object3DRepositoryError extends Error {
  constructor(
    public readonly code:
      | "PROJECT_NOT_FOUND"
      | "OBJECT_3D_LIMIT_REACHED"
      | "INVALID_MEDIA_REFERENCE"
  ) {
    super(code);
    this.name = "Object3DRepositoryError";
  }
}

/**
 * Convierte una fila de MariaDB al contrato Shared.
 */
function mapObject3D(
  row: Object3DRow
): ProjectionObject3D {
  return {
    id: row.id,

    projectId: row.project_id,

    name: row.name,

    geometry: geometry3DSchema.parse(
      typeof row.geometry === "string"
        ? JSON.parse(row.geometry)
        : row.geometry
    ),

    transform: transform3DSchema.parse(
      typeof row.transform === "string"
        ? JSON.parse(row.transform)
        : row.transform
    ),

    material: material3DSchema.parse({
      mediaId: row.media_id,
      color: row.color,
      opacity: row.opacity
    }),

    visible: Boolean(row.visible),

    createdAt: row.created_at.toISOString(),

    updatedAt: row.updated_at.toISOString()
  };
}

/**
 * Crea un objeto tridimensional.
 *
 * La transacción bloquea el proyecto para
 * garantizar el límite de objetos incluso
 * ante solicitudes simultáneas.
 */
export async function createObject3D(
  projectId: string,
  userId: string,
  data: Object3DData
): Promise<ProjectionObject3D> {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [projects] =
      await connection.execute<RowDataPacket[]>(
        `SELECT id
         FROM projects
         WHERE id = ? AND owner_id = ?
         FOR UPDATE`,
        [projectId, userId]
      );

    if (projects.length === 0) {
      throw new Object3DRepositoryError(
        "PROJECT_NOT_FOUND"
      );
    }

    const [objects] =
      await connection.execute<RowDataPacket[]>(
        `SELECT id
         FROM objects_3d
         WHERE project_id = ?
         FOR UPDATE`,
        [projectId]
      );

    if (
      objects.length >=
      PROJECTION_3D_LIMITS.maxObjectsPerProject
    ) {
      throw new Object3DRepositoryError(
        "OBJECT_3D_LIMIT_REACHED"
      );
    }

    if (data.material.mediaId !== null) {
      const [media] =
        await connection.execute<RowDataPacket[]>(
          `SELECT id
           FROM media
           WHERE id = ? AND project_id = ?
           FOR UPDATE`,
          [data.material.mediaId, projectId]
        );

      if (media.length === 0) {
        throw new Object3DRepositoryError(
          "INVALID_MEDIA_REFERENCE"
        );
      }
    }

    const id = randomUUID();

    await connection.execute<ResultSetHeader>(
      `INSERT INTO objects_3d (
        id,
        project_id,
        name,
        geometry,
        transform,
        media_id,
        color,
        opacity,
        visible
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        projectId,
        data.name,
        JSON.stringify(data.geometry),
        JSON.stringify(data.transform),
        data.material.mediaId,
        data.material.color,
        data.material.opacity,
        data.visible ? 1 : 0
      ]
    );

    const [rows] =
      await connection.execute<Object3DRow[]>(
        `SELECT *
         FROM objects_3d
         WHERE id = ?`,
        [id]
      );

    const row = rows[0];

    if (!row) {
      throw new Error(
        "Failed to retrieve created 3D object"
      );
    }

    const object = mapObject3D(row);

    await connection.commit();

    return object;

  } catch (error) {
    await connection.rollback();
    throw error;

  } finally {
    connection.release();
  }
}

/**
 * Obtiene los objetos de un proyecto.
 *
 * Para uso interno de Backend.
 */
export async function getObjects3DByProject(
  projectId: string
): Promise<ProjectionObject3D[]> {
  const [rows] =
    await pool.execute<Object3DRow[]>(
      `SELECT *
       FROM objects_3d
       WHERE project_id = ?
       ORDER BY created_at ASC, id ASC`,
      [projectId]
    );

  return rows.map(mapObject3D);
}

/**
 * Obtiene un objeto verificando su propietario.
 */
export async function getObject3DForUser(
  objectId: string,
  userId: string
): Promise<ProjectionObject3D | null> {
  const [rows] =
    await pool.execute<Object3DRow[]>(
      `SELECT o.*
       FROM objects_3d o
       INNER JOIN projects p
         ON p.id = o.project_id
       WHERE o.id = ?
         AND p.owner_id = ?
       LIMIT 1`,
      [objectId, userId]
    );

  const row = rows[0];

  return row ? mapObject3D(row) : null;
}

/**
 * Actualiza un objeto tridimensional.
 */
export async function updateObject3D(
  objectId: string,
  userId: string,
  changes: Object3DChanges
): Promise<ProjectionObject3D | null> {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [existingRows] =
      await connection.execute<Object3DRow[]>(
        `SELECT o.*
         FROM objects_3d o
         INNER JOIN projects p
           ON p.id = o.project_id
         WHERE o.id = ?
           AND p.owner_id = ?
         FOR UPDATE`,
        [objectId, userId]
      );

    const existing = existingRows[0];

    if (!existing) {
      await connection.rollback();
      return null;
    }

    const fields: string[] = [];

    const values: Array<
      string | number | null
    > = [];

    if (changes.name !== undefined) {
      fields.push("name = ?");
      values.push(changes.name);
    }

    if (changes.geometry !== undefined) {
      fields.push("geometry = ?");
      values.push(
        JSON.stringify(changes.geometry)
      );
    }

    if (changes.transform !== undefined) {
      fields.push("transform = ?");
      values.push(
        JSON.stringify(changes.transform)
      );
    }

    if (changes.material !== undefined) {
      const material = changes.material;

      if (material.mediaId !== null) {
        const [media] =
          await connection.execute<RowDataPacket[]>(
            `SELECT id
             FROM media
             WHERE id = ? AND project_id = ?
             FOR UPDATE`,
            [
              material.mediaId,
              existing.project_id
            ]
          );

        if (media.length === 0) {
          throw new Object3DRepositoryError(
            "INVALID_MEDIA_REFERENCE"
          );
        }
      }

      fields.push(
        "media_id = ?",
        "color = ?",
        "opacity = ?"
      );

      values.push(
        material.mediaId,
        material.color,
        material.opacity
      );
    }

    if (changes.visible !== undefined) {
      fields.push("visible = ?");

      values.push(
        changes.visible ? 1 : 0
      );
    }

    if (fields.length > 0) {
      await connection.execute<ResultSetHeader>(
        `UPDATE objects_3d
         SET ${fields.join(", ")}
         WHERE id = ?`,
        [...values, objectId]
      );
    }

    const [rows] =
      await connection.execute<Object3DRow[]>(
        `SELECT *
         FROM objects_3d
         WHERE id = ?`,
        [objectId]
      );

    const row = rows[0];

    if (!row) {
      throw new Error(
        "Failed to retrieve updated 3D object"
      );
    }

    const object = mapObject3D(row);

    await connection.commit();

    return object;

  } catch (error) {
    await connection.rollback();
    throw error;

  } finally {
    connection.release();
  }
}

/**
 * Elimina un objeto verificando su propietario.
 */
export async function deleteObject3D(
  objectId: string,
  userId: string
): Promise<boolean> {
  const [result] =
    await pool.execute<ResultSetHeader>(
      `DELETE o
       FROM objects_3d o
       INNER JOIN projects p
         ON p.id = o.project_id
       WHERE o.id = ?
         AND p.owner_id = ?`,
      [objectId, userId]
    );

  return result.affectedRows > 0;
}


/**
 * Verifica si un objeto tridimensional existe
 * y pertenece al proyecto indicado.
 *
 * Utilizado durante la sincronización en tiempo real
 * para evitar recuperar y deserializar todos los
 * objetos tridimensionales del proyecto.
 *
 * Esta operación no modifica la base de datos.
 */
export async function object3DBelongsToProject(
  objectId: string,
  projectId: string
): Promise<boolean> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT 1
     FROM objects_3d
     WHERE id = ?
       AND project_id = ?
     LIMIT 1`,
    [objectId, projectId]
  );

  return rows.length > 0;
}