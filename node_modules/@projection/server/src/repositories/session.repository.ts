import { randomUUID } from "node:crypto";

import type {
  RowDataPacket
} from "mysql2";

import type {
  ProjectionSession
} from "@projection/shared";

import { pool } from "../config/database.js";

import type { ResultSetHeader } from "mysql2";

import {
  assertNoOpenSession
} from "./session-lock.repository.js";

import type {
  PoolConnection
} from "mysql2/promise";

interface SessionRow extends RowDataPacket {
  id: string;
  project_id: string;
  status: ProjectionSession["status"];
  player_connection_status:
    ProjectionSession["playerConnectionStatus"];
  created_at: Date;
  updated_at: Date;
  ended_at: Date | null;
}

function mapSession(row: SessionRow): ProjectionSession {
  return {
    id: row.id,
    projectId: row.project_id,
    status: row.status,
    playerConnectionStatus: row.player_connection_status,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
    endedAt: row.ended_at?.toISOString() ?? null
  };
}


export async function createSession(
  projectId: string,
  userId: string
): Promise<ProjectionSession> {

  const connection: PoolConnection =
    await pool.getConnection();

  try {
    await connection.beginTransaction();

    await assertNoOpenSession(connection, userId);

    const [projects] =
      await connection.execute<RowDataPacket[]>(
        `SELECT id, status
         FROM projects
         WHERE id = ?
           AND owner_id = ?
         LIMIT 1
         FOR UPDATE`,
        [projectId, userId]
      );

    if (projects.length === 0) {
      throw new Error("PROJECT_NOT_FOUND");
    }

    if (projects[0]!.status === "archived") {
      throw new Error("PROJECT_ARCHIVED");
    }

    const id = randomUUID();

    await connection.execute(
      `INSERT INTO sessions (
        id,
        project_id,
        status,
        player_connection_status
      ) VALUES (?, ?, 'waiting', 'disconnected')`,
      [id, projectId]
    );

    const [rows] =
      await connection.execute<SessionRow[]>(
        `SELECT
          id,
          project_id,
          status,
          player_connection_status,
          created_at,
          updated_at,
          ended_at
         FROM sessions
         WHERE id = ?
         LIMIT 1`,
        [id]
      );

    const row = rows[0];

    if (!row) {
      throw new Error("SESSION_CREATION_FAILED");
    }

    const session = mapSession(row);

    await connection.commit();

    return session;

  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}


export async function getSessionById(
  sessionId: string
): Promise<ProjectionSession | null> {
  const [rows] = await pool.execute<SessionRow[]>(
    `SELECT
      id,
      project_id,
      status,
      player_connection_status,
      created_at,
      updated_at,
      ended_at
    FROM sessions
    WHERE id = ?
    LIMIT 1`,
    [sessionId]
  );

  return rows.length > 0
    ? mapSession(rows[0]!)
    : null;
}

export async function getSessionForUser(
  sessionId: string,
  userId: string
): Promise<ProjectionSession | null> {
  const [rows] = await pool.execute<SessionRow[]>(
    `SELECT
      s.id,
      s.project_id,
      s.status,
      s.player_connection_status,
      s.created_at,
      s.updated_at,
      s.ended_at
    FROM sessions AS s
    INNER JOIN projects AS p
      ON p.id = s.project_id
    WHERE s.id = ?
      AND p.owner_id = ?
    LIMIT 1`,
    [sessionId, userId]
  );

  return rows.length > 0
    ? mapSession(rows[0]!)
    : null;
}

export async function endSession(
  sessionId: string,
  userId: string
): Promise<ProjectionSession | null> {
  await pool.execute(
    `UPDATE sessions AS s
    INNER JOIN projects AS p
      ON p.id = s.project_id
    SET
      s.status = 'ended',
      s.player_connection_status = 'disconnected',
      s.ended_at = CURRENT_TIMESTAMP(3)
    WHERE s.id = ?
      AND p.owner_id = ?
      AND s.status <> 'ended'`,
    [sessionId, userId]
  );

  return getSessionForUser(sessionId, userId);
}

export async function updatePlayerConnectionStatus(
  sessionId: string,
  status: ProjectionSession["playerConnectionStatus"]
): Promise<boolean> {
  const [result] = await pool.execute<ResultSetHeader>(
    `UPDATE sessions
     SET
       player_connection_status = ?,
       status = CASE
         WHEN ? = 'connected' THEN 'active'
         ELSE status
       END
     WHERE id = ?
       AND status <> 'ended'`,
    [status, status, sessionId]
  );

  return result.affectedRows > 0;
}

export async function resetPlayerConnections(): Promise<number> {
  const [result] = await pool.execute<ResultSetHeader>(
    `UPDATE sessions
     SET player_connection_status = 'disconnected'
     WHERE status <> 'ended'
       AND player_connection_status = 'connected'`
  );

  return result.affectedRows;
}



export async function getActiveSessionIdsByProject(
  projectId: string
): Promise<string[]> {
  const [rows] = await pool.execute<
    (RowDataPacket & { id: string })[]
  >(
    `SELECT id
     FROM sessions
     WHERE project_id = ?
       AND status <> 'ended'`,
    [projectId]
  );

  return rows.map(row => row.id);
}


export async function getOpenSessionsForUser(
  userId: string
): Promise<ProjectionSession[]> {
  const [rows] = await pool.execute<SessionRow[]>(
    `SELECT
      s.id,
      s.project_id,
      s.status,
      s.player_connection_status,
      s.created_at,
      s.updated_at,
      s.ended_at
    FROM sessions AS s
    INNER JOIN projects AS p
      ON p.id = s.project_id
    WHERE p.owner_id = ?
      AND s.status IN ('waiting', 'active')
    ORDER BY
      CASE
        WHEN s.player_connection_status = 'connected'
        THEN 0
        ELSE 1
      END,
      s.updated_at DESC,
      s.id DESC`,
    [userId]
  );

  return rows.map(mapSession);
}
