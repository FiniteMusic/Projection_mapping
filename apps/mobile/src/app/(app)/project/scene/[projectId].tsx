
import {
  useCallback,
  useEffect,
  useRef,
  useState
} from "react";

import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View
} from "react-native";

import {
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
  usePreventRemove
} from "expo-router";


import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  ArrowLeft,
  Box,
  Plus,
  RefreshCw
} from "lucide-react-native";

import {
  PROJECTION_3D_LIMITS,
  type Geometry3D,
  type ProjectionObject3D,
  type Transform3D
} from "@projection/shared";

import { colors } from "@/constants/theme";

import { useProjectionSession } from "@/contexts/projection-session.context";
import TransformPanel, { type TransformPanelHandle } from "@/components/projection-3d/TransformPanel";

import Object3DCard from
  "@/components/projection-3d/Object3DCard";

import GeometrySelector from
  "@/components/projection-3d/GeometrySelector";
import SceneViewport from
  "@/components/projection-3d/SceneViewport";

import {
  getObjects3D,
  createObject3D,
  updateObject3D,
  deleteObject3D,
  restoreObject3D
} from "@/services/projection-3d.service";

const GEOMETRY_NAMES = {
  box: "Cubo",
  plane: "Plano",
  sphere: "Esfera",
  cylinder: "Cilindro",
  cone: "Cono"
} as const;

export default function SceneEditorScreen() {
  const router = useRouter();
  const transformPanelRef = useRef<TransformPanelHandle>(null);
  const dirtyRef = useRef(false);
  const confirmationRef = useRef(false);
  const loadingRef = useRef(true);
  const [confirming, setConfirming] = useState(false);
  const [viewportInteracting, setViewportInteracting] =
  useState(false);
 const pendingNavigationRef =
  useRef<(() => void) | null>(null);
  const {
  updateObject3DTransform,
  cancelObject3DTransform
  } = useProjectionSession();
  const [savingTransform, setSavingTransform] = useState(false);

  const { projectId } = useLocalSearchParams<{
    projectId: string;
  }>();

  const [objects, setObjects] =
    useState<ProjectionObject3D[]>([]);

  const [selectedId, setSelectedId] =
    useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const [showGeometrySelector, setShowGeometrySelector] =
    useState(false);

  const requestIdRef = useRef(0);
  const busyRef = useRef(false);

  const [hasUnsavedChanges, setHasUnsavedChanges] =
  useState(false);

  const [editorRevision, setEditorRevision] =
  useState(0);

  const handleDirtyChange = useCallback(
  (dirty: boolean) => {
    dirtyRef.current = dirty;
    setHasUnsavedChanges(dirty);
  },
  []
  );

  const selectedObject = objects.find(
    object => object.id === selectedId
  );

  const loadObjects = useCallback(async () => {
    const requestId = ++requestIdRef.current;

    loadingRef.current = true;
    setLoading(true);
    setError(null);

    try {
      if (!projectId) {
        throw new Error("Proyecto no válido.");
      }

      const response = await getObjects3D(projectId);

      if (requestId !== requestIdRef.current) {
        return;
      }

      setObjects(response.objects);

      setSelectedId(current =>
        response.objects.some(
          object => object.id === current
        )
          ? current
          : null
      );
    } catch {
      if (requestId === requestIdRef.current) {
        setError(
          "No fue posible cargar los objetos 3D."
        );
      }
    } finally {
      if (requestId === requestIdRef.current) {
        loadingRef.current = false;
        setLoading(false);
      }
    }
  }, [projectId]);

  useFocusEffect(
    useCallback(() => {
      if (!dirtyRef.current && !busyRef.current) {
        void loadObjects();
      }

      return () => {
        requestIdRef.current++;
      };
    }, [loadObjects])
  );

  async function runMutation(
    operation: () => Promise<void>
  ) {
    if (busyRef.current) return;

    busyRef.current = true;
    setBusy(true);

    try {
      await operation();
    } catch {
      Alert.alert(
        "Error",
        "No fue posible completar la operación."
      );
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function handleCreate(geometry: Geometry3D) {
    if (!projectId || loading) return;

    if (
      objects.length >=
      PROJECTION_3D_LIMITS.maxObjectsPerProject
    ) {
      Alert.alert(
        "Límite alcanzado",
        "El proyecto alcanzó el máximo de objetos."
      );
      return;
    }

    await runMutation(async () => {
      const baseName = GEOMETRY_NAMES[geometry.type];

      let index = 1;

      while (
        objects.some(
          object => object.name === `${baseName} ${index}`
        )
      ) {
        index++;
      }

      const response = await createObject3D(
        projectId,
        {
          name: `${baseName} ${index}`,
          geometry
        }
      );

      setObjects(current => [
        ...current,
        response.object
      ]);

      setSelectedId(response.object.id);
      setShowGeometrySelector(false);
    });
  }

  async function handleToggleVisibility(
    object: ProjectionObject3D
  ) {
    await runMutation(async () => {
      const response = await updateObject3D(
        object.id,
        {
          visible: !object.visible
        }
      );

      setObjects(current =>
        current.map(item =>
          item.id === object.id
            ? response.object
            : item
        )
      );
    });
}
async function handleSaveTransform(
      objectId: string,
      transform: Transform3D
    ): Promise<void> {
      if (!projectId || busyRef.current) {
        throw new Error(
          "Another operation is in progress"
        );
      }

      busyRef.current = true;

      setBusy(true);
      setSavingTransform(true);

      try {
        // Eliminar transformaciones programadas
        // antes de persistir el estado definitivo.
        cancelObject3DTransform(
          projectId,
          objectId
        );

        const response = await updateObject3D(
          objectId,
          { transform }
        );

        setObjects(current =>
          current.map(item =>
            item.id === objectId
              ? response.object
              : item
          )
        );

        handleDirtyChange(false);

      } catch (error) {
        Alert.alert(
          "Error",
          "No fue posible guardar la transformación."
        );

        throw error;

      } finally {
        busyRef.current = false;

        setBusy(false);
        setSavingTransform(false);
      }
    }



  async function handleDiscardTransform(
    objectId: string
  ): Promise<void> {
    if (!projectId || busyRef.current) {
      throw new Error(
        "Another operation is in progress"
      );
    }

    busyRef.current = true;

    setBusy(true);
    setSavingTransform(true);

    try {
      // Cancelar eventos que todavía no
      // fueron transmitidos.
      cancelObject3DTransform(
        projectId,
        objectId
      );

      // Consultar y restaurar el estado
      // persistido desde Backend.
      const response =
        await restoreObject3D(objectId);

      setObjects(current =>
        current.map(item =>
          item.id === objectId
            ? response.object
            : item
        )
      );

      handleDirtyChange(false);

      // Reinicializar el panel con el objeto
      // devuelto por Backend.
      setEditorRevision(
        current => current + 1
      );

    } catch (error) {
      Alert.alert(
        "Error",
        "No fue posible restaurar el objeto."
      );

      throw error;

    } finally {
      busyRef.current = false;

      setBusy(false);
      setSavingTransform(false);
    }
  }


  /** Resuelve la edición antes de ejecutar una acción incompatible. */
  function requestEditorAction(action: () => void): void {
    if (busyRef.current || loadingRef.current || confirmationRef.current) return;

    if (!dirtyRef.current || !selectedObject) {
      action();
      return;
    }

    const objectId = selectedObject.id;
    confirmationRef.current = true;
    setConfirming(true);

    function finish() {
      confirmationRef.current = false;
      setConfirming(false);
    }

    Alert.alert(
      "Cambios sin guardar",
      `Has modificado "${selectedObject.name}". ¿Qué deseas hacer antes de continuar?`,
      [
        { text: "Cancelar", style: "cancel", onPress: finish },
        {
          text: "Descartar",
          style: "destructive",
          onPress: () => {
            void (async () => {
              try {
                await handleDiscardTransform(objectId);
                action();
              } catch {
                // La edición permanece pendiente si falla la restauración.
              } finally {
                finish();
              }
            })();
          }
        },
        {
          text: "Guardar",
          onPress: () => {
            void (async () => {
              try {
                if (await transformPanelRef.current?.save() === true) {
                  action();
                }
              } catch {
                Alert.alert("Error", "No fue posible guardar la edición.");
              } finally {
                finish();
              }
            })();
          }
        }
      ],
      { cancelable: false }
    );
  }

  usePreventRemove(
    hasUnsavedChanges || busy || loading,

    ({ repeat }) => {
      if (
        busyRef.current ||
        busy ||
        loading
      ) {
        return;
      }

      requestEditorAction(() => {
        pendingNavigationRef.current = repeat;
      });
    }
  );
  useEffect(() => {
  if (
    hasUnsavedChanges ||
    busy ||
    loading
  ) {
    return;
  }

  const action =
    pendingNavigationRef.current;

  if (!action) {
    return;
  }

  pendingNavigationRef.current = null;

  action();

}, [hasUnsavedChanges, busy, loading]);

  function handleDelete(object: ProjectionObject3D) {
    Alert.alert(
      "Eliminar objeto",
      `¿Deseas eliminar "${object.name}"?`,
      [
        {
          text: "Cancelar",
          style: "cancel"
        },
        {
          text: "Eliminar",
          style: "destructive",
          onPress: () => {
            void runMutation(async () => {
              if (projectId) {
                cancelObject3DTransform(projectId, object.id);
              }
              await deleteObject3D(object.id);

              setObjects(current =>
                current.filter(
                  item => item.id !== object.id
                )
              );

              setSelectedId(current =>
                current === object.id
                  ? null
                  : current
              );
            });
          }
        }
      ]
    );
  }

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={[
          colors.backgroundLight,
          colors.backgroundLightSecondary,
          colors.backgroundLight
        ]}
        style={StyleSheet.absoluteFill}
      />

      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          scrollEnabled={!viewportInteracting}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          <View style={styles.navigation}>
            <Pressable
              style={styles.iconButton}
              disabled={busy || confirming}
              onPress={() => router.back()}
              accessibilityLabel="Regresar"
            >
              <ArrowLeft
                size={23}
                color={colors.navy}
              />
            </Pressable>

            <Pressable
              style={styles.iconButton}
              disabled={busy || loading || confirming}
              onPress={() => requestEditorAction(() => { void loadObjects(); })}
              accessibilityLabel="Actualizar objetos"
            >
              <RefreshCw
                size={21}
                color={colors.primary}
              />
            </Pressable>
          </View>

          <View style={styles.header}>
            <View style={styles.headingIcon}>
              <Box size={32} color={colors.primary} />
            </View>

            <Text style={styles.title}>
              Escena 3D
            </Text>

            <Text style={styles.subtitle}>
              Administra los objetos tridimensionales
              de tu proyecto de proyección.
            </Text>
          </View>

          {loading ? (
            <View style={styles.stateCard}>
              <ActivityIndicator
                size="large"
                color={colors.primary}
              />

              <Text style={styles.muted}>
                Cargando objetos...
              </Text>
            </View>
          ) : error ? (
            <View style={styles.stateCard}>
              <Text style={styles.muted}>
                {error}
              </Text>

              <Pressable
                onPress={() => void loadObjects()}
              >
                <Text style={styles.retry}>
                  Reintentar
                </Text>
              </Pressable>
            </View>
          ) : (
            <>
             <SceneViewport
                objects={objects}
                selectedId={selectedId}
                onInteractionChange={setViewportInteracting}
              />
              <Pressable
                style={[
                  styles.primaryButton,
                  busy && styles.disabled
                ]}
                disabled={busy || confirming}
                onPress={() =>
                  setShowGeometrySelector(value => !value)
                }
              >
                <Plus size={22} color={colors.white} />

                <Text style={styles.primaryButtonText}>
                  {showGeometrySelector
                    ? "Cancelar creación"
                    : "Agregar objeto 3D"}
                </Text>
              </Pressable>

              {showGeometrySelector && (
                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>
                    Selecciona una geometría
                  </Text>

                  <GeometrySelector
                    disabled={busy || confirming}
                    onSelect={geometry =>
                      requestEditorAction(() => { void handleCreate(geometry); })
                    }
                  />
                </View>
              )}

              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>
                  Objetos de la escena
                </Text>

                <Text style={styles.counter}>
                  {objects.length}/
                  {PROJECTION_3D_LIMITS.maxObjectsPerProject}
                </Text>
              </View>

              {busy && (
                <ActivityIndicator color={colors.primary} />
              )}

              {objects.length === 0 ? (
                <View style={styles.stateCard}>
                  <Box
                    size={38}
                    color={colors.textMuted}
                  />

                  <Text style={styles.sectionTitle}>
                    Escena vacía
                  </Text>

                  <Text style={styles.muted}>
                    Agrega un objeto tridimensional
                    para comenzar.
                  </Text>
                </View>
              ) : (
                objects.map(object => (
                  <Object3DCard
                    key={object.id}
                    object={object}
                    selected={selectedId === object.id}
                    disabled={busy || confirming}
                    onSelect={() => {
                      if (selectedId !== object.id) {
                        requestEditorAction(() => setSelectedId(object.id));
                      }
                    }}
                    onToggleVisibility={() =>
                      requestEditorAction(() => { void handleToggleVisibility(object); })
                    }
                    onDelete={() =>
                      requestEditorAction(() => handleDelete(object))
                    }
                  />
                ))
              )}
              {hasUnsavedChanges && (
                <View style={styles.unsavedCard}>
                  <Text style={styles.unsavedText}>
                    Tienes transformaciones sin guardar.
                  </Text>
                </View>
              )}
              {selectedObject && (
                <TransformPanel
                  ref={transformPanelRef}
                  key={
                    `${selectedObject.id}:${editorRevision}`
                  }
                  object={selectedObject}
                  saving={savingTransform || busy}
                  onPreview={transform => {
                    if (
                      projectId &&
                      !busyRef.current &&
                      !confirmationRef.current
                    ) {
                      updateObject3DTransform(
                        projectId,
                        selectedObject.id,
                        transform
                      );
                    }
                  }}
                  onSave={transform =>
                    handleSaveTransform(
                      selectedObject.id,
                      transform
                    )
                  }
                  onDiscard={() =>
                    handleDiscardTransform(
                      selectedObject.id
                    )
                  }
                  onDirtyChange={
                    handleDirtyChange
                  }
                />
              )}

            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.backgroundLight
  },
  safeArea: {
    flex: 1
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 40,
    gap: 18
  },
  navigation: {
    flexDirection: "row",
    justifyContent: "space-between"
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.surfaceLight,
    alignItems: "center",
    justifyContent: "center"
  },
  header: {
    gap: 12
  },
  headingIcon: {
    width: 62,
    height: 62,
    borderRadius: 19,
    backgroundColor: colors.surfaceLightBlue,
    alignItems: "center",
    justifyContent: "center"
  },
  title: {
    fontSize: 29,
    fontWeight: "800",
    color: colors.textDark
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 23,
    color: colors.textDarkSecondary
  },
  card: {
    padding: 20,
    borderRadius: 22,
    backgroundColor: colors.surfaceLight,
    borderWidth: 1,
    borderColor: colors.borderLightBlue,
    gap: 16
  },
  primaryButton: {
    minHeight: 56,
    borderRadius: 16,
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: "800",
    color: colors.white
  },
  disabled: {
    opacity: 0.45
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center"
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: colors.textDark
  },
  counter: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.primary
  },
  stateCard: {
    minHeight: 180,
    padding: 24,
    borderRadius: 22,
    backgroundColor: colors.surfaceLight,
    alignItems: "center",
    justifyContent: "center",
    gap: 14
  },
  muted: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.textDarkSecondary
  },
  retry: {
    color: colors.primary,
    fontSize: 15,
    fontWeight: "700"
  },
  unsavedCard: {
    padding: 14,
    borderRadius: 12,
    backgroundColor: "#FFF4DE",
    borderWidth: 1,
    borderColor: "#F0D49A"
  },
  unsavedText: {
    color: "#92400E",
    fontSize: 13,
    fontWeight: "600"
  },
  transformGroup: {
    gap: 8
  },
  transformLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.textDark
  },
  vectorRow: {
    flexDirection: "row",
    gap: 10
  },
  vectorValue: {
    flex: 1,
    padding: 12,
    borderRadius: 12,
    backgroundColor: colors.surfaceLightBlue,
    gap: 5
  },
  number: {
    fontSize: 16,
    fontWeight: "800",
    color: colors.textDark
  }
});
