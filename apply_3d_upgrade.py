#!/usr/bin/env python3
"""Apply 3D editor and live sync changes to FiniteMusic/Projection_mapping.
Run from repo root: python apply_3d_upgrade.py
Does not contact GitHub. Verifies expected anchors and creates .bak backups.
"""
from pathlib import Path
import sys
root=Path.cwd()
if not (root/'packages/shared/src/types/socket.types.ts').is_file():
    sys.exit('Error: ejecutar desde la raíz de Projection_mapping.')
changes={}
def edit(path, fn):
    p=root/path
    if not p.exists(): raise RuntimeError(f'Archivo faltante: {path}')
    original=p.read_text(encoding='utf-8')
    updated=fn(original)
    if updated==original: raise RuntimeError(f'Sin cambios en {path}; versión no compatible o cambios ya aplicados')
    changes[path]=(original,updated)
def replace(s,old,new,name):
    if s.count(old)!=1: raise RuntimeError(f'Ancla {name}: esperada 1 coincidencia, encontradas {s.count(old)}')
    return s.replace(old,new,1)

P='packages/shared/src/types/socket.types.ts'
def shared_types(s):
    s=replace(s,'  ProjectionScene3D\n','  ProjectionScene3D,\n  ProjectionObject3D,\n  Transform3D\n','3d imports')
    s=replace(s,'export interface SurfaceCreatePayload {', '''export interface Object3DUpsertPayload {
  sessionId: UUID;
  object: ProjectionObject3D;
}

export interface Object3DDeletePayload {
  sessionId: UUID;
  objectId: UUID;
}

/** Cambio temporal transmitido durante arrastre; no se persiste aquí. */
export interface Object3DTransformPayload {
  sessionId: UUID;
  objectId: UUID;
  transform: Transform3D;
}

export interface SurfaceCreatePayload {''','3d payloads')
    s=replace(s,'  "surface:update": (\n    payload: SurfaceUpdatePayload,','''  "object3d:transform": (
    payload: Object3DTransformPayload,
    callback: (response: SocketAck<SocketOperationAccepted>) => void
  ) => void;

  "surface:update": (
    payload: SurfaceUpdatePayload,''','client socket')
    s=replace(s,'  "surface:create": (\n    payload: SurfaceCreatePayload','''  "object3d:upsert": (
    payload: Object3DUpsertPayload
  ) => void;

  "object3d:delete": (
    payload: Object3DDeletePayload
  ) => void;

  "object3d:transform": (
    payload: Object3DTransformPayload
  ) => void;

  "surface:create": (
    payload: SurfaceCreatePayload''','server socket')
    return s
edit(P,shared_types)

P='packages/shared/src/constants/socket-events.ts'

def socket_constants(s):
    client_start = s.index("export const CLIENT_SOCKET_EVENTS")
    server_start = s.index("export const SERVER_SOCKET_EVENTS")

    client = s[client_start:server_start]
    server = s[server_start:]

    client = replace(
        client,
        '  SURFACE_UPDATE: "surface:update",',
        '  SURFACE_UPDATE: "surface:update",\n'
        '  OBJECT_3D_TRANSFORM: "object3d:transform",',
        'client events'
    )

    server = replace(
        server,
        '  SURFACE_CREATE: "surface:create",',
        '  OBJECT_3D_UPSERT: "object3d:upsert",\n'
        '  OBJECT_3D_DELETE: "object3d:delete",\n'
        '  OBJECT_3D_TRANSFORM: "object3d:transform",\n'
        '  SURFACE_CREATE: "surface:create",',
        'server events'
    )

    s = s[:client_start] + client + server

    s = replace(
        s,
        '  surfaceUpdateIntervalMs: 50,',
        '  surfaceUpdateIntervalMs: 50,\n'
        '  object3DTransformIntervalMs: 50,',
        'socket config'
    )

    return s


P='packages/shared/src/index.ts'
def shared_index(s):
    s=replace(s,'  SurfaceCreatePayload,','  Object3DUpsertPayload,\n  Object3DDeletePayload,\n  Object3DTransformPayload,\n  SurfaceCreatePayload,','index export socket types')
    return s
edit(P,shared_index)

P='packages/server/src/routes/object-3d.routes.ts'
def server_routes(s):
    s=replace(s,'import type { Response } from "express";','import type { Response } from "express";\nimport type { Server } from "socket.io";','socketio import')
    s=replace(s,'  updateObject3DRequestSchema\n','  updateObject3DRequestSchema,\n  getSessionRoom,\n  SERVER_SOCKET_EVENTS\n','socket constants')
    s=replace(s,'import {\n  projectBelongsToUser','import { getActiveSessionIdsByProject } from "../repositories/session.repository.js";\n\nimport {\n  projectBelongsToUser','session repo')
    s=replace(s,'object3DRouter.use(requireAuth);','''object3DRouter.use(requireAuth);

/** Emitir después de confirmar la escritura en la base de datos. */
async function broadcast3D(
  req: import("express").Request,
  projectId: string,
  event: "upsert" | "delete",
  payload: { object?: import("@projection/shared").ProjectionObject3D; objectId?: string }
): Promise<void> {
  try {
    const io = req.app.get("io") as Server;
    const ids = await getActiveSessionIdsByProject(projectId);
    for (const sessionId of ids) {
      if (event === "upsert" && payload.object) {
        io.to(getSessionRoom(sessionId)).emit(
          SERVER_SOCKET_EVENTS.OBJECT_3D_UPSERT,
          { sessionId, object: payload.object }
        );
      } else if (event === "delete" && payload.objectId) {
        io.to(getSessionRoom(sessionId)).emit(
          SERVER_SOCKET_EVENTS.OBJECT_3D_DELETE,
          { sessionId, objectId: payload.objectId }
        );
      }
    }
  } catch (error) {
    // La persistencia ya se confirmó; nunca volverla a ejecutar por un error de emisión.
    console.error("[Socket.IO] Object3D broadcast failed:", error);
  }
}
''','broadcast helper')
    s=replace(s,'      res.status(201).json({ object });','      res.status(201).json({ object });\n      await broadcast3D(req, object.projectId, "upsert", { object });','create broadcast')
    s=replace(s,'      res.status(200).json({ object });\n\n    } catch (error) {','      res.status(200).json({ object });\n      await broadcast3D(req, object.projectId, "upsert", { object });\n\n    } catch (error) {','update broadcast')
    s=replace(s,'    const deleted = await deleteObject3D(\n      String(req.params.objectId),\n      req.user!.id\n    );','''    const objectId = String(req.params.objectId);
    const existing = await getObject3DForUser(objectId, req.user!.id);
    if (!existing) {
      res.status(404).json({ error: "OBJECT_3D_NOT_FOUND" });
      return;
    }
    const deleted = await deleteObject3D(objectId, req.user!.id);''','delete existing')
    s=replace(s,'    res.status(204).send();','    res.status(204).send();\n    await broadcast3D(req, existing.projectId, "delete", { objectId });','delete broadcast')
    return s
edit(P,server_routes)

P='packages/server/src/index.ts'
def server_index(s):
    s=replace(s,'  DEFAULT_PROJECTION_CAMERA_3D\n','  DEFAULT_PROJECTION_CAMERA_3D,\n  transform3DSchema,\n  type Object3DTransformPayload\n','server 3d types')
    s=replace(s,'import {\n  getObjects3DByProject\n','import {\n  getObject3DForUser,\n  getObjects3DByProject\n','repo get')
    s=replace(s,'    socket.on(\n      CLIENT_SOCKET_EVENTS.SURFACE_UPDATE,','''    socket.on(
      CLIENT_SOCKET_EVENTS.OBJECT_3D_TRANSFORM,
      async (
        payload: Object3DTransformPayload,
        callback: (response: SocketAck<SocketOperationAccepted>) => void
      ) => {
        if (typeof callback !== "function") return;
        const reject = (code: string, message: string) =>
          callback({ ok: false, error: { code, message } });
        if (socket.data.role !== "controller") {
          reject("FORBIDDEN", "Only controllers may transform objects");
          return;
        }
        if (!payload || payload.sessionId !== sessionId ||
            typeof payload.objectId !== "string") {
          reject("INVALID_PAYLOAD", "Invalid object3d transform payload");
          return;
        }
        const parsed = transform3DSchema.safeParse(payload.transform);
        if (!parsed.success) {
          reject("INVALID_TRANSFORM", "Invalid transform");
          return;
        }
        try {
          const session = await getSessionById(sessionId);
          if (!session || session.status === "ended") {
            reject("SESSION_NOT_FOUND", "Session has ended");
            return;
          }
          // Validación de pertenencia al proyecto de la sesión.
          const objects = await getObjects3DByProject(session.projectId);
          if (!objects.some(o => o.id === payload.objectId)) {
            reject("OBJECT_3D_NOT_FOUND", "Object does not belong to session project");
            return;
          }
          socket.to(room).emit(SERVER_SOCKET_EVENTS.OBJECT_3D_TRANSFORM, {
            sessionId,
            objectId: payload.objectId,
            transform: parsed.data
          });
          callback({ ok: true, data: { accepted: true } });
        } catch (error) {
          console.error("[Socket.IO] Object 3D transform rejected:", error);
          reject("INTERNAL_ERROR", "Unable to transform object");
        }
      }
    );

    socket.on(
      CLIENT_SOCKET_EVENTS.SURFACE_UPDATE,''','3d realtime server')
    # do not add getObject3DForUser unused
    s=s.replace('  getObject3DForUser,\n  getObjects3DByProject\n','  getObjects3DByProject\n',1)
    return s
edit(P,server_index)

P='apps/player/src/rendering/scenes/object-3d.scene.ts'
def object_scene(s):
    s=replace(s,'  removeObject: (\n    objectId: string\n  ) => boolean;','''  removeObject: (
    objectId: string
  ) => boolean;

  transformObject: (
    objectId: string,
    transform: import("@projection/shared").Transform3D
  ) => boolean;''','interface transform method')
    s=replace(s,'  function clearObjects(): void {','''  function transformObject(
    objectId: string,
    transform: import("@projection/shared").Transform3D
  ): boolean {
    const object = objects.get(objectId);
    if (!object) return false;
    const mesh = object.mesh;
    mesh.position.set(transform.position.x, transform.position.y, transform.position.z);
    mesh.rotation.set(transform.rotation.x, transform.rotation.y, transform.rotation.z, "XYZ");
    mesh.scale.set(transform.scale.x, transform.scale.y, transform.scale.z);
    return true;
  }

  function clearObjects(): void {''','transform method')
    s=replace(s,'    upsertObject,\n    removeObject,','    upsertObject,\n    removeObject,\n    transformObject,','scene return')
    return s
edit(P,object_scene)

P='apps/player/src/services/socket.service.ts'
def player_socket(s):
    s=replace(s,'  type SceneLoadPayload,','  type SceneLoadPayload,\n  type Object3DUpsertPayload,\n  type Object3DDeletePayload,\n  type Object3DTransformPayload,','player event types')
    s=replace(s,'  onProjectionModeUpdated: (\n    payload: ProjectionModeUpdatedPayload\n  ) => void\n','''  onProjectionModeUpdated: (
    payload: ProjectionModeUpdatedPayload
  ) => void,
  onObject3DUpserted: (payload: Object3DUpsertPayload) => void,
  onObject3DDeleted: (payload: Object3DDeletePayload) => void,
  onObject3DTransformed: (payload: Object3DTransformPayload) => void
''','player socket args')
    s=replace(s,'  socket.connect();','''  socket.on(SERVER_SOCKET_EVENTS.OBJECT_3D_UPSERT, (payload: Object3DUpsertPayload) => {
    if (payload.sessionId === credentials.sessionId) onObject3DUpserted(payload);
  });
  socket.on(SERVER_SOCKET_EVENTS.OBJECT_3D_DELETE, (payload: Object3DDeletePayload) => {
    if (payload.sessionId === credentials.sessionId) onObject3DDeleted(payload);
  });
  socket.on(SERVER_SOCKET_EVENTS.OBJECT_3D_TRANSFORM, (payload: Object3DTransformPayload) => {
    if (payload.sessionId === credentials.sessionId) onObject3DTransformed(payload);
  });

  socket.connect();''','player socket listeners')
    return s
edit(P,player_socket)

P='apps/player/src/main.ts'
def player_main(s):
    s = replace(
    s,
    '  SurfaceUpdatedPayload,',
    '  Object3DUpsertPayload,\n'
    '  Object3DDeletePayload,\n'
    '  Object3DTransformPayload,\n'
    '  SurfaceUpdatedPayload,',
    'player main types'
)
    s=replace(s,'function handleSurfaceUpdated(\n','''function handleObject3DUpserted(payload: Object3DUpsertPayload): void {
  object3DScene?.upsertObject(payload.object);
}

function handleObject3DDeleted(payload: Object3DDeletePayload): void {
  object3DScene?.removeObject(payload.objectId);
}

function handleObject3DTransformed(payload: Object3DTransformPayload): void {
  object3DScene?.transformObject(payload.objectId, payload.transform);
}

function handleSurfaceUpdated(
''','player handlers')
    s=replace(s,'handleSceneLoaded,\nhandleSurfaceMediaUpdated,\nhandleProjectionModeUpdated\n','handleSceneLoaded,\nhandleSurfaceMediaUpdated,\nhandleProjectionModeUpdated,\nhandleObject3DUpserted,\nhandleObject3DDeleted,\nhandleObject3DTransformed\n','player connect args')
    return s
edit(P,player_main)

P='apps/mobile/src/services/socket.service.ts'
def mobile_socket(s):
    s=replace(s,'  type SurfaceUpdatePayload,','  type Object3DTransformPayload,\n  type SurfaceUpdatePayload,','mobile socket import')
    s+='''
/** Actualización efímera de la escena durante la edición. */
export function emitObject3DTransform(
  socket: Socket,
  payload: Object3DTransformPayload
): void {
  if (!socket.connected) return;
  socket.volatile.emit(
    CLIENT_SOCKET_EVENTS.OBJECT_3D_TRANSFORM,
    payload,
    (response: SocketAck<SocketOperationAccepted>) => {
      if (!response.ok) {
        console.warn("[SOCKET] Object transform rejected:", response.error);
      }
    }
  );
}
'''
    return s
edit(P,mobile_socket)

P='apps/mobile/src/contexts/projection-session.context.tsx'
def mobile_context(s):
    s=replace(s,'  isValidQuad,','  isValidQuad,\n  transform3DSchema,\n  SOCKET_CONFIG,\n  type Transform3D,','shared imports mobile')
    s=replace(s,'  emitSurfaceUpdate,','  emitSurfaceUpdate,\n  emitObject3DTransform,','socket import mobile')
    s=replace(s,'  updateSurfaceCorners: (','''  updateObject3DTransform: (
    projectId: string,
    objectId: string,
    transform: Transform3D
  ) => void;

  updateSurfaceCorners: (''','context interface')
    s=replace(s,'  const updateSurfaceCorners = useCallback(','  const last3DUpdate = useRef(0);\n\n  const updateObject3DTransform = useCallback(\n    (projectId: string, objectId: string, transform: Transform3D) => {\n      const socket = socketRef.current;\n      if (!socket?.connected || !session || session.status === "ended" ||\n          session.projectId !== projectId || !transform3DSchema.safeParse(transform).success) return;\n      const now = Date.now();\n      if (now - last3DUpdate.current < SOCKET_CONFIG.object3DTransformIntervalMs) return;\n      last3DUpdate.current = now;\n      emitObject3DTransform(socket, { sessionId: session.id, objectId, transform });\n    },\n    [session]\n  );\n\n  const updateSurfaceCorners = useCallback(','3d context method')
    s=replace(s,'        updateSurfaceCorners\n','        updateSurfaceCorners,\n        updateObject3DTransform\n','context provider exposed')
    return s
edit(P,mobile_context)

transform_panel='''import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Save, RotateCcw } from "lucide-react-native";
import {
  PROJECTION_3D_LIMITS,
  transform3DSchema,
  type Transform3D,
  type ProjectionObject3D
} from "@projection/shared";
import { colors } from "@/constants/theme";

type Dimension = keyof Transform3D;
type Axis = "x" | "y" | "z";
const sections: { field: Dimension; label: string; unit: string }[] = [
  { field: "position", label: "Posición", unit: "m" },
  { field: "rotation", label: "Rotación", unit: "°" },
  { field: "scale", label: "Escala", unit: "factor" }
];
const axes: Axis[] = ["x", "y", "z"];
const radToDeg = (value: number) => value * 180 / Math.PI;
const degToRad = (value: number) => value * Math.PI / 180;
const clone = (value: Transform3D): Transform3D => ({
  position: { ...value.position },
  rotation: { ...value.rotation },
  scale: { ...value.scale }
});

interface Props {
  object: ProjectionObject3D;
  saving: boolean;
  onPreview: (transform: Transform3D) => void;
  onSave: (transform: Transform3D) => Promise<void>;
}

export default function TransformPanel({ object, saving, onPreview, onSave }: Props) {
  const [draft, setDraft] = useState<Transform3D>(() => clone(object.transform));
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [changed, setChanged] = useState(false);
  const draftRef = useRef(draft);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const fresh = clone(object.transform);
    draftRef.current = fresh;
    setDraft(fresh);
    setInputs({});
    setChanged(false);
    setMessage(null);
  }, [object.id, object.updatedAt]);

  function update(field: Dimension, axis: Axis, text: string) {
    setInputs(current => ({ ...current, [`${field}.${axis}`]: text }));
    const userValue = Number(text.replace(",", "."));
    if (!text.trim() || !Number.isFinite(userValue)) return;
    const value = field === "rotation" ? degToRad(userValue) : userValue;
    const next: Transform3D = {
      ...draftRef.current,
      [field]: { ...draftRef.current[field], [axis]: value }
    };
    if (!transform3DSchema.safeParse(next).success) return;
    draftRef.current = next;
    setDraft(next);
    setChanged(true);
    setMessage(null);
    onPreview(next);
  }

  function reset() {
    const next = clone(object.transform);
    draftRef.current = next;
    setDraft(next);
    setInputs({});
    setChanged(false);
    setMessage(null);
    onPreview(next);
  }

  async function save() {
    if (saving || !changed) return;
    const complete: Record<string, string> = { ...inputs };
    for (const section of sections) {
      for (const axis of axes) {
        const key = `${section.field}.${axis}`;
        if (complete[key] !== undefined &&
            (!complete[key].trim() || !Number.isFinite(Number(complete[key].replace(",", "."))))) {
          setMessage("Corrige los valores numéricos antes de guardar.");
          return;
        }
      }
    }
    // Reconstruir con las entradas visibles para impedir guardar valores anteriores
    // cuando el usuario dejó un valor fuera de rango en pantalla.
    const candidate = clone(draftRef.current);
    for (const section of sections) {
      for (const axis of axes) {
        const key = `${section.field}.${axis}`;
        if (complete[key] !== undefined) {
          const userValue = Number(complete[key].replace(",", "."));
          candidate[section.field][axis] = section.field === "rotation"
            ? degToRad(userValue) : userValue;
        }
      }
    }
    const parsed = transform3DSchema.safeParse(candidate);
    if (!parsed.success) {
      setMessage("La transformación supera los límites permitidos.");
      return;
    }
    try {
      await onSave(parsed.data);
      setInputs({});
      setChanged(false);
      setMessage("Transformación guardada.");
    } catch {
      setMessage("No se pudo guardar. Los cambios siguen sin confirmarse.");
    }
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Transformación del objeto</Text>
      <Text style={styles.muted}>{object.name}</Text>
      {sections.map(section => (
        <View key={section.field} style={styles.section}>
          <Text style={styles.heading}>{section.label} ({section.unit})</Text>
          <View style={styles.row}>
            {axes.map(axis => {
              const key = `${section.field}.${axis}`;
              const value = draft[section.field][axis];
              const displayed = section.field === "rotation" ? radToDeg(value) : value;
              return (
                <View key={axis} style={styles.inputBox}>
                  <Text style={styles.axis}>{axis.toUpperCase()}</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="numbers-and-punctuation"
                    selectTextOnFocus
                    value={inputs[key] ?? String(Number(displayed.toFixed(4)))}
                    onChangeText={text => update(section.field, axis, text)}
                    editable={!saving}
                    accessibilityLabel={`${section.label} ${axis}`}
                  />
                </View>
              );
            })}
          </View>
        </View>
      ))}
      <Text style={styles.hint}>
        Posición: {PROJECTION_3D_LIMITS.minPosition} a {PROJECTION_3D_LIMITS.maxPosition} m.
        Rotación: −360° a 360°. Escala: {PROJECTION_3D_LIMITS.minScale} a {PROJECTION_3D_LIMITS.maxScale}.
      </Text>
      {message && <Text style={styles.muted}>{message}</Text>}
      <View style={styles.buttons}>
        <Pressable style={styles.secondary} onPress={reset} disabled={saving}>
          <RotateCcw color={colors.primary} size={17}/>
          <Text style={styles.secondaryText}>Descartar</Text>
        </Pressable>
        <Pressable
          style={[styles.primary, (!changed || saving) && styles.disabled]}
          onPress={() => void save()}
          disabled={!changed || saving}
        >
          {saving ? <ActivityIndicator color={colors.white}/> : <Save color={colors.white} size={17}/>}
          <Text style={styles.primaryText}>Guardar</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 20, borderRadius: 22, backgroundColor: colors.surfaceLight,
    borderColor: colors.borderLightBlue, borderWidth: 1, gap: 14 },
  title: { fontSize: 17, fontWeight: "800", color: colors.textDark },
  muted: { fontSize: 13, color: colors.textDarkSecondary },
  section: { gap: 8 },
  heading: { fontSize: 14, fontWeight: "700", color: colors.textDark },
  row: { flexDirection: "row", gap: 9 },
  inputBox: { flex: 1, borderRadius: 12, padding: 10,
    backgroundColor: colors.surfaceLightBlue, gap: 5 },
  axis: { color: colors.primary, fontWeight: "800", fontSize: 12 },
  input: { fontSize: 15, color: colors.textDark, padding: 0 },
  hint: { fontSize: 12, color: colors.textDarkSecondary, lineHeight: 18 },
  buttons: { flexDirection: "row", gap: 10 },
  primary: { flex: 1, backgroundColor: colors.primary, borderRadius: 14,
    minHeight: 47, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 7 },
  secondary: { flex: 1, backgroundColor: colors.surfaceLightBlue, borderRadius: 14,
    minHeight: 47, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 7 },
  primaryText: { color: colors.white, fontWeight: "700" },
  secondaryText: { color: colors.primary, fontWeight: "700" },
  disabled: { opacity: .45 }
});
'''
# Better invariant: preview should work locally while editing, but avoid overriding edited state when socket upsert changes.
newpath='apps/mobile/src/components/projection-3d/TransformPanel.tsx'
if (root/newpath).exists(): raise RuntimeError(f'Ya existe {newpath}; revisar antes de sobrescribir')
changes[newpath]=(None, transform_panel)

P='apps/mobile/src/app/(app)/project/scene/[projectId].tsx'
def mobile_screen(s):
    s=replace(s,'  type ProjectionObject3D\n','  type ProjectionObject3D,\n  type Transform3D\n','screen 3d type')
    s=replace(s,'import Object3DCard from','import { useProjectionSession } from "@/contexts/projection-session.context";\nimport TransformPanel from "@/components/projection-3d/TransformPanel";\n\nimport Object3DCard from','screen imports')
    s=replace(s,'  const router = useRouter();','  const router = useRouter();\n  const { updateObject3DTransform } = useProjectionSession();\n  const [savingTransform, setSavingTransform] = useState(false);','screen initial')
    s=replace(s,'  function handleDelete(object: ProjectionObject3D) {','''  async function handleSaveTransform(objectId: string, transform: Transform3D) {
    setSavingTransform(true);
    try {
      const response = await updateObject3D(objectId, { transform });
      setObjects(current => current.map(item =>
        item.id === objectId ? response.object : item
      ));
    } catch (error) {
      Alert.alert("Error", "No fue posible guardar la transformación.");
      throw error;
    } finally {
      setSavingTransform(false);
    }
  }

  function handleDelete(object: ProjectionObject3D) {''','screen save fn')
    start=s.index('              {selectedObject && (')
    end=s.index('            </>\n          )}',start)
    s=s[:start]+'''              {selectedObject && (
                <TransformPanel
                  key={selectedObject.id}
                  object={selectedObject}
                  saving={savingTransform}
                  onPreview={transform => {
                    if (projectId) {
                      updateObject3DTransform(projectId, selectedObject.id, transform);
                    }
                  }}
                  onSave={transform => handleSaveTransform(selectedObject.id, transform)}
                />
              )}
'''+s[end:]
    return s
edit(P,mobile_screen)

# Dry-run complete. Write backups, then modified files only when all anchors succeeded.
for path,(original,_) in changes.items():
    p=root/path
    if original is not None:
        backup=p.with_name(p.name+'.bak')
        if not backup.exists(): backup.write_text(original,encoding='utf-8')
for path,(_,updated) in changes.items():
    p=root/path
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(updated,encoding='utf-8')
print('Cambios escritos en',len(changes),'archivos:')
for p in changes: print(' -',p)
print('Ejecutar: npm run build:shared; npm exec -w mobile -- tsc --noEmit; npm run typecheck -w @projection/player; npm run typecheck -w @projection/server')
