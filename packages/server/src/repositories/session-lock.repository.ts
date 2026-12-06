
import type { RowDataPacket } from "mysql2";

import type {
  PoolConnection
} from "mysql2/promise";

/**
 * Serializa la creación de sesiones por usuario
 * y comprueba que no exista una sesión abierta.
 *
 * Debe ejecutarse dentro de una transacción.
 */
export async function assertNoOpenSession(
  connection: PoolConnection,
  userId: string
): Promise<void> {

  // Bloquear el registro del usuario.
  const [users] =
    await connection.execute<RowDataPacket[]>(
      `SELECT id
       FROM users
       WHERE id = ?
       FOR UPDATE`,
      [userId]
    );

  if (users.length === 0) {
    throw new Error("USER_NOT_FOUND");
  }

  // Comprobar sesiones abiertas.
  const [sessions] =
    await connection.execute<RowDataPacket[]>(
      `SELECT s.id
       FROM sessions AS s
       INNER JOIN projects AS p
         ON p.id = s.project_id
       WHERE p.owner_id = ?
         AND s.status IN ('waiting', 'active')
       LIMIT 1
       FOR UPDATE`,
      [userId]
    );

  if (sessions.length > 0) {
    throw new Error("SESSION_ALREADY_OPEN");
  }
}
