
import {
  useCallback,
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
  useRouter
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
  type ProjectionObject3D
} from "@projection/shared";

import { colors } from "@/constants/theme";

import Object3DCard from
  "@/components/projection-3d/Object3DCard";

import GeometrySelector from
  "@/components/projection-3d/GeometrySelector";

import {
  getObjects3D,
  createObject3D,
  updateObject3D,
  deleteObject3D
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

  const selectedObject = objects.find(
    object => object.id === selectedId
  );

  const loadObjects = useCallback(async () => {
    const requestId = ++requestIdRef.current;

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
        setLoading(false);
      }
    }
  }, [projectId]);

  useFocusEffect(
    useCallback(() => {
      void loadObjects();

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
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          <View style={styles.navigation}>
            <Pressable
              style={styles.iconButton}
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
              disabled={busy || loading}
              onPress={() => void loadObjects()}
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
              <Pressable
                style={[
                  styles.primaryButton,
                  busy && styles.disabled
                ]}
                disabled={busy}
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
                    disabled={busy}
                    onSelect={geometry =>
                      void handleCreate(geometry)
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
                    disabled={busy}
                    onSelect={() =>
                      setSelectedId(object.id)
                    }
                    onToggleVisibility={() =>
                      void handleToggleVisibility(object)
                    }
                    onDelete={() =>
                      handleDelete(object)
                    }
                  />
                ))
              )}

              {selectedObject && (
                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>
                    Transformación del objeto
                  </Text>

                  <Text style={styles.muted}>
                    {selectedObject.name}
                  </Text>

                  {(
                    [
                      ["position", "Posición"],
                      ["rotation", "Rotación"],
                      ["scale", "Escala"]
                    ] as const
                  ).map(([key, label]) => {
                    const vector =
                      selectedObject.transform[key];

                    return (
                      <View
                        key={key}
                        style={styles.transformGroup}
                      >
                        <Text style={styles.transformLabel}>
                          {label}
                          {key === "rotation" ? " (rad)" : ""}
                          {key === "position" ? " (m)" : ""}
                        </Text>

                        <View style={styles.vectorRow}>
                          {(["x", "y", "z"] as const).map(
                            axis => (
                              <View
                                key={axis}
                                style={styles.vectorValue}
                              >
                                <Text style={styles.muted}>
                                  {axis.toUpperCase()}
                                </Text>

                                <Text style={styles.number}>
                                  {vector[axis].toFixed(2)}
                                </Text>
                              </View>
                            )
                          )}
                        </View>
                      </View>
                    );
                  })}
                </View>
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
