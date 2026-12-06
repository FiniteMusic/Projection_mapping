
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import { ApiError } from "@/services/api-error";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  CheckCircle2,
  ChevronDown,
  Link2,
  Grid3X3,
  MonitorPlay,
  RefreshCw,
  Unplug,
  Wifi,
  ChevronRight,
  Scan,
  Image,
  Upload,
  Layers
} from "lucide-react-native";

import type {
  Project,
  Surface
} from "@projection/shared";

import { getSurfaces } from "@/services/surface.service";

import { colors } from "@/constants/theme";
import { getProjects } from "@/services/project.service";
import {
  endSession,
  getSession,
  pairSession
} from "@/services/session.service";
import {
  useProjectionSession
} from "@/contexts/projection-session.context";

export default function SessionsScreen() {

  const router = useRouter();

  const [surfaces, setSurfaces] =
    useState<Surface[]>([]);

  const [selectedSurfaceId, setSelectedSurfaceId] =
    useState("");

  const [showSurfaces, setShowSurfaces] =
    useState(false);

  const [loadingSurfaces, setLoadingSurfaces] =
    useState(false);

  const [surfacesError, setSurfacesError] =
    useState<string | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState("");
  const [showProjects, setShowProjects] = useState(false);
  const [pairingCode, setPairingCode] = useState("");

const {
  session,
  setSession,
  connected,
  restoring,
  restoreError,
  restoreSession,
  projectionMode,
  changingProjectionMode,
  projectionModeError,
  changeProjectionMode
} = useProjectionSession();

const activeProjectId =
  session && session.status !== "ended"
    ? session.projectId
    : null;

const projectSurfaces = surfaces.filter(
  (surface) => surface.projectId === activeProjectId
);

const selectedSurface = projectSurfaces.find(
  (surface) => surface.id === selectedSurfaceId
);

  const [loading, setLoading] = useState(true);
  const [pairing, setPairing] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [ending, setEnding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedProject = projects.find(
    (project) => project.id === projectId
  );

  const availableProjects = projects.filter(
    (project) => project.status !== "archived"
  );

  const busy =
  pairing ||
  refreshing ||
  ending ||
  changingProjectionMode;

  const modeControlsDisabled =
    busy ||
    !connected ||
    projectionMode === null;

  const loadProjects = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await getProjects();
      setProjects(response.projects);
    } catch (err) {
      console.error("[SESSIONS] Projects:", err);
      setError("No fue posible cargar los proyectos.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadProjects();
    }, [loadProjects])
  );


    useFocusEffect(
      useCallback(() => {
        let cancelled = false;

        setShowSurfaces(false);
        setSurfacesError(null);

        if (!activeProjectId) {
          setSurfaces([]);
          setSelectedSurfaceId("");
          setLoadingSurfaces(false);
          return;
        }

        async function loadSessionSurfaces() {
          setLoadingSurfaces(true);

          try {
            const response = await getSurfaces(
              activeProjectId!
            );

            if (cancelled) return;

            const items = response.surfaces;

            setSurfaces(items);

            setSelectedSurfaceId((previousId) => {
              const exists = items.some(
                (surface) => surface.id === previousId
              );

              return exists
                ? previousId
                : items[0]?.id ?? "";
            });
          } catch (error) {
            if (cancelled) return;

            setSurfaces([]);
            setSelectedSurfaceId("");

            setSurfacesError(
              "No fue posible cargar las superficies."
            );

            console.warn(
              "[SESSIONS] Surfaces loading failed:",
              error
            );
          } finally {
            if (!cancelled) {
              setLoadingSurfaces(false);
            }
          }
        }

        void loadSessionSurfaces();

        return () => {
          cancelled = true;
        };
      }, [activeProjectId])
    );


  async function handlePair() {
    if (busy) return;

    if (!projectId) {
      Alert.alert(
        "Selecciona un proyecto",
        "Debes elegir el proyecto que deseas proyectar."
      );
      return;
    }

    if (!/^\d{6}$/.test(pairingCode)) {
      Alert.alert(
        "Código inválido",
        "Introduce los seis dígitos mostrados en el reproductor."
      );
      return;
    }

    try {
      setPairing(true);
      setError(null);

      const response = await pairSession({
        pairingCode,
        projectId
      });

      setSession(response.session);
      setPairingCode("");

      Alert.alert(
        "Vinculación exitosa",
        "El reproductor fue vinculado al proyecto."
      );
    
    } catch (err) {
      console.error("[SESSIONS] Pairing:", err);

      if (err instanceof ApiError) {
        if (
          err.status === 409 &&
          err.code === "SESSION_ALREADY_OPEN"
        ) {
          setPairingCode("");

          await restoreSession();

          return;
        }

        if (
          err.kind === "TIMEOUT" ||
          err.kind === "NETWORK"
        ) {
          // Backend pudo completar la vinculación
          // aunque Mobile no recibiera la respuesta.
          await restoreSession();

          return;
        }
      }

      setError(
        "No fue posible vincular el reproductor. " +
        "Comprueba que el código sea correcto, " +
        "esté vigente y no haya sido utilizado."
      );

    } finally {
      setPairing(false);
    }

  }

  async function handleRefresh() {
    if (!session || busy) return;

    try {
      setRefreshing(true);
      setError(null);

      const response = await getSession(session.id);
      setSession(response.session);
    } catch (err) {
      console.error("[SESSIONS] Refresh:", err);
      setError("No fue posible consultar la sesión.");
    } finally {
      setRefreshing(false);
    }
  }

  async function finishSession() {
    if (!session || busy) return;

    try {
      setEnding(true);
      setError(null);

      const response = await endSession(session.id);
      setSession(response.session);

      Alert.alert(
        "Sesión finalizada",
        "La sesión de proyección se cerró correctamente."
      );
    } catch (err) {
      console.error("[SESSIONS] End:", err);
      setError("No fue posible finalizar la sesión.");
    } finally {
      setEnding(false);
    }
  }

  function confirmEndSession() {
    Alert.alert(
      "Finalizar sesión",
      "¿Deseas desconectar el reproductor?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Finalizar",
          style: "destructive",
          onPress: () => void finishSession()
        }
      ]
    );
  }


    function openSurfaceEditor() {
      if (!selectedSurface) return;

      router.push({
        pathname: "/(app)/project/surfaces/editor/[surfaceId]",
        params: {
          surfaceId: selectedSurface.id
        }
      });
    }

    function openSurfaceMedia() {
      if (!selectedSurface) return;

      router.push({
        pathname: "/(app)/project/surfaces/detail/[surfaceId]",
        params: {
          surfaceId: selectedSurface.id,
          action: "select-media"
        }
      });
    }

    function openProjectUpload() {
      if (!activeProjectId) return;

      router.push({
        pathname: "/(app)/project/media/[projectId]",
        params: {
          projectId: activeProjectId,
          action: "upload"
        }
      });
    }


  const sessionActive =
    session !== null && session.status !== "ended";

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={[
          colors.backgroundLight,
          colors.backgroundLightSecondary,
          colors.backgroundLight
        ]}
        locations={[0, 0.55, 1]}
        style={StyleSheet.absoluteFill}
      />

      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text style={styles.eyebrow}>
                CENTRO DE PROYECCIÓN
              </Text>

              <Text style={styles.title}>
                Sesiones
              </Text>

              <Text style={styles.subtitle}>
                Vincula y administra tus dispositivos de proyección.
              </Text>
            </View>

            <View style={styles.headerIcon}>
              <MonitorPlay
                size={27}
                color={colors.primary}
              />
            </View>
          </View>

          
              {restoring ? (
                <View style={styles.card}>
                  <ActivityIndicator
                    size="large"
                    color={colors.primary}
                  />

                  <Text style={styles.sectionTitle}>
                    Recuperando sesión
                  </Text>

                  <Text style={styles.description}>
                    Comprobando la vinculación del reproductor.
                  </Text>
                </View>
              ) : restoreError ? (
                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>
                    Sesión no disponible
                  </Text>

                  <Text style={styles.description}>
                    {restoreError}
                  </Text>

                  <Pressable
                    style={styles.secondaryButton}
                    onPress={() => void restoreSession()}
                  >
                    <RefreshCw
                      size={19}
                      color={colors.primary}
                    />

                    <Text style={styles.secondaryButtonText}>
                      Reintentar conexión
                    </Text>
                  </Pressable>
                </View>
              ) : sessionActive ? (
                <View style={styles.card}>

              <View style={styles.sectionHeader}>
                <CheckCircle2
                  size={23}
                  color={colors.success}
                />

                <Text style={styles.sectionTitle}>
                  Sesión vinculada
                </Text>
              </View>

              <Text style={styles.description}>
                El proyecto está asociado a un reproductor.
              </Text>

              <View style={styles.statusBox}>
                <View style={styles.statusRow}>
                  <Text style={styles.statusLabel}>
                    Estado de sesión
                  </Text>
                  <Text style={styles.statusValue}>
                    {session.status === "active"
                      ? "Activa"
                      : "En espera"}
                  </Text>
                </View>

                
                  <View style={styles.statusRow}>
                    <Text style={styles.statusLabel}>
                      Reproductor
                    </Text>

                    <Text style={styles.statusValue}>
                      {session.playerConnectionStatus === "connected"
                        ? "Conectado"
                        : "Desconectado"}
                    </Text>
                  </View>

                  
                  <View style={styles.statusRow}>
                    <Text style={styles.statusLabel}>
                      Controlador móvil
                    </Text>

                    <Text
                      style={[
                        styles.statusValue,
                        {
                          color: connected
                            ? colors.success
                            : colors.error
                        }
                      ]}
                    >
                      {connected ? "Conectado" : "Desconectado"}
                    </Text>
                  </View>


                <View style={styles.statusRow}>
                  <Text style={styles.statusLabel}>
                    Proyecto
                  </Text>
                  <Text style={styles.statusValue}>
                    {projects.find(
                      (project) => project.id === session.projectId
                    )?.name ?? session.projectId}
                  </Text>
                </View>
              </View>


              <View style={styles.modeSection}>
                <Text style={styles.sectionTitle}>
                  Modo de visualización
                </Text>

                <Text style={styles.description}>
                  Selecciona el contenido que se mostrará
                  en el reproductor.
                </Text>

                <View style={styles.modeOptions}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{
                      selected: projectionMode === "calibration",
                      disabled:
                        modeControlsDisabled ||
                        projectionMode === "calibration"
                    }}
                    style={[
                      styles.modeOption,
                      projectionMode === "calibration" &&
                        styles.modeOptionActive,
                      modeControlsDisabled && styles.disabled
                    ]}
                    disabled={
                      modeControlsDisabled ||
                      projectionMode === "calibration"
                    }
                    onPress={() =>
                      void changeProjectionMode("calibration")
                    }
                  >
                    <View style={styles.modeOptionHeader}>
                      <Grid3X3
                        size={25}
                        color={
                          projectionMode === "calibration"
                            ? colors.primary
                            : colors.textDarkSecondary
                        }
                      />

                      {projectionMode === "calibration" && (
                        <CheckCircle2
                          size={19}
                          color={colors.primary}
                        />
                      )}
                    </View>

                    <Text style={styles.modeOptionTitle}>
                      Calibración
                    </Text>

                    <Text style={styles.modeOptionDescription}>
                      Ajustar geometría
                    </Text>
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{
                      selected: projectionMode === "projection",
                      disabled:
                        modeControlsDisabled ||
                        projectionMode === "projection"
                    }}
                    style={[
                      styles.modeOption,
                      projectionMode === "projection" &&
                        styles.modeOptionActive,
                      modeControlsDisabled && styles.disabled
                    ]}
                    disabled={
                      modeControlsDisabled ||
                      projectionMode === "projection"
                    }
                    onPress={() =>
                      void changeProjectionMode("projection")
                    }
                  >
                    <View style={styles.modeOptionHeader}>
                      <MonitorPlay
                        size={25}
                        color={
                          projectionMode === "projection"
                            ? colors.primary
                            : colors.textDarkSecondary
                        }
                      />

                      {projectionMode === "projection" && (
                        <CheckCircle2
                          size={19}
                          color={colors.primary}
                        />
                      )}
                    </View>

                    <Text style={styles.modeOptionTitle}>
                      Proyección
                    </Text>

                    <Text style={styles.modeOptionDescription}>
                      Mostrar multimedia
                    </Text>
                  </Pressable>
                </View>

                <View style={styles.modeStatus}>
                  {changingProjectionMode ? (
                    <ActivityIndicator
                      size="small"
                      color={colors.primary}
                    />
                  ) : (
                    <View
                      style={[
                        styles.modeStatusDot,
                        {
                          backgroundColor:
                            connected && projectionMode !== null
                              ? colors.success
                              : colors.warning
                        }
                      ]}
                    />
                  )}

                  <Text style={styles.modeStatusText}>
                    {!connected
                      ? "Controlador desconectado"
                      : changingProjectionMode
                        ? "Cambiando modo..."
                        : projectionMode === null
                          ? "Sincronizando modo..."
                          : projectionMode === "calibration"
                            ? "Modo calibración activo"
                            : "Modo proyección activo"}
                  </Text>
                </View>

                {projectionModeError && (
                  <View style={styles.errorCard}>
                    <Text style={styles.errorText}>
                      {projectionModeError}
                    </Text>
                  </View>
                )}
              </View>
              
              <View style={styles.modeSection}>
                <View style={styles.sectionHeader}>
                  <Layers
                    size={22}
                    color={colors.primary}
                  />

                  <Text style={styles.sectionTitle}>
                    Control de superficies
                  </Text>
                </View>

                <Text style={styles.description}>
                  Selecciona la superficie que deseas modificar.
                </Text>

                {loadingSurfaces ? (
                  <ActivityIndicator
                    color={colors.primary}
                  />
                ) : surfacesError ? (
                  <Text style={styles.errorText}>
                    {surfacesError}
                  </Text>
                ) : projectSurfaces.length === 0 ? (
                  <Text style={styles.description}>
                    Este proyecto todavía no tiene superficies.
                  </Text>
                ) : (
                  <>
                    <Pressable
                      style={styles.selectButton}
                      disabled={busy}
                      onPress={() =>
                        setShowSurfaces((previous) => !previous)
                      }
                    >
                      <Text style={styles.selectText}>
                        {selectedSurface?.name ??
                          "Seleccionar superficie"}
                      </Text>

                      <ChevronDown
                        size={20}
                        color={colors.textDarkSecondary}
                      />
                    </Pressable>

                    {showSurfaces && (
                      <View style={styles.projectOptions}>
                        {projectSurfaces.map((surface) => (
                          <Pressable
                            key={surface.id}
                            style={styles.projectOption}
                            onPress={() => {
                              setSelectedSurfaceId(surface.id);
                              setShowSurfaces(false);
                            }}
                          >
                            <Text style={styles.projectOptionText}>
                              {surface.name}
                            </Text>

                            {surface.id === selectedSurfaceId && (
                              <CheckCircle2
                                size={18}
                                color={colors.primary}
                              />
                            )}
                          </Pressable>
                        ))}
                      </View>
                    )}

                    {selectedSurface && (
                      <>
                        <View style={styles.surfaceSummary}>
                          <View style={styles.statusRow}>
                            <Text style={styles.statusLabel}>
                              Superficie seleccionada
                            </Text>

                            <Text style={styles.statusValue}>
                              {selectedSurface.name}
                            </Text>
                          </View>

                          <View style={styles.statusRow}>
                            <Text style={styles.statusLabel}>
                              Contenido multimedia
                            </Text>

                            <Text style={styles.statusValue}>
                              {selectedSurface.mediaId
                                ? "Recurso asignado"
                                : "Sin recurso asignado"}
                            </Text>
                          </View>
                        </View>

                        <Pressable
                          style={[
                            styles.quickAction,
                            styles.quickActionPrimary,
                            busy && styles.disabled
                          ]}
                          disabled={busy}
                          onPress={openSurfaceEditor}
                        >
                          <View style={styles.quickActionIcon}>
                            <Scan
                              size={23}
                              color={colors.primary}
                            />
                          </View>

                          <View style={styles.quickActionText}>
                            <Text style={styles.quickActionTitle}>
                              Editar geometría
                            </Text>

                            <Text style={styles.quickActionDescription}>
                              Posición y coordenadas
                            </Text>
                          </View>

                          <ChevronRight
                            size={20}
                            color={colors.primary}
                          />
                        </Pressable>

                        <Pressable
                          style={[
                            styles.quickAction,
                            busy && styles.disabled
                          ]}
                          disabled={busy}
                          onPress={openSurfaceMedia}
                        >
                          <View style={styles.quickActionIcon}>
                            <Image
                              size={23}
                              color={colors.primary}
                            />
                          </View>

                          <View style={styles.quickActionText}>
                            <Text style={styles.quickActionTitle}>
                              {selectedSurface.mediaId
                                ? "Cambiar recurso"
                                : "Asignar recurso"}
                            </Text>

                            <Text style={styles.quickActionDescription}>
                              Seleccionar imagen o video
                            </Text>
                          </View>

                          <ChevronRight
                            size={20}
                            color={colors.primary}
                          />
                        </Pressable>
                      </>
                    )}
                  </>
                )}
              </View>

              <View style={styles.modeSection}>
                <Text style={styles.sectionTitle}>
                  Recursos multimedia
                </Text>

                <Text style={styles.description}>
                  Agrega contenido al proyecto vinculado.
                </Text>

                <Pressable
                  style={[
                    styles.quickAction,
                    styles.quickActionPrimary,
                    busy && styles.disabled
                  ]}
                  disabled={busy || !activeProjectId}
                  onPress={openProjectUpload}
                >
                  <View style={styles.quickActionIcon}>
                    <Upload
                      size={23}
                      color={colors.primary}
                    />
                  </View>

                  <View style={styles.quickActionText}>
                    <Text style={styles.quickActionTitle}>
                      Subir recurso
                    </Text>

                    <Text style={styles.quickActionDescription}>
                      Agregar imagen o video
                    </Text>
                  </View>

                  <ChevronRight
                    size={20}
                    color={colors.primary}
                  />
                </Pressable>
              </View>


              <Pressable
                style={styles.secondaryButton}
                onPress={() => void handleRefresh()}
                disabled={busy}
              >
                {refreshing ? (
                  <ActivityIndicator color={colors.primary} />
                ) : (
                  <RefreshCw
                    size={19}
                    color={colors.primary}
                  />
                )}

                <Text style={styles.secondaryButtonText}>
                  Actualizar estado
                </Text>
              </Pressable>

              <Pressable
                style={styles.endButton}
                onPress={confirmEndSession}
                disabled={busy}
              >
                {ending ? (
                  <ActivityIndicator color={colors.error} />
                ) : (
                  <Unplug
                    size={19}
                    color={colors.error}
                  />
                )}

                <Text style={styles.endButtonText}>
                  Finalizar sesión
                </Text>
              </Pressable>
            </View>
          ) : (
            <>
              <View style={styles.card}>
                <View style={styles.sectionHeader}>
                  <Link2
                    size={23}
                    color={colors.primary}
                  />

                  <Text style={styles.sectionTitle}>
                    Vincular reproductor
                  </Text>
                </View>

                <Text style={styles.description}>
                  Selecciona un proyecto e introduce el código
                  que aparece en la pantalla del reproductor.
                </Text>

                <Text style={styles.fieldLabel}>
                  Proyecto
                </Text>

                {loading ? (
                  <ActivityIndicator
                    color={colors.primary}
                  />
                ) : (
                  <>
                    <Pressable
                      style={styles.selectButton}
                      onPress={() =>
                        setShowProjects(!showProjects)
                      }
                    >
                      <Text style={styles.selectText}>
                        {selectedProject?.name ??
                          "Seleccionar proyecto"}
                      </Text>

                      <ChevronDown
                        size={20}
                        color={colors.textDarkSecondary}
                      />
                    </Pressable>

                    {showProjects && (
                      <View style={styles.projectOptions}>
                        {availableProjects.length === 0 ? (
                          <Text style={styles.description}>
                            No hay proyectos disponibles.
                          </Text>
                        ) : (
                          availableProjects.map((project) => (
                            <Pressable
                              key={project.id}
                              style={styles.projectOption}
                              onPress={() => {
                                setProjectId(project.id);
                                setShowProjects(false);
                              }}
                            >
                              <Text style={styles.projectOptionText}>
                                {project.name}
                              </Text>

                              {project.id === projectId && (
                                <CheckCircle2
                                  size={18}
                                  color={colors.primary}
                                />
                              )}
                            </Pressable>
                          ))
                        )}
                      </View>
                    )}
                  </>
                )}

                <Text style={styles.fieldLabel}>
                  Código de emparejamiento
                </Text>

                <TextInput
                  value={pairingCode}
                  onChangeText={(value) =>
                    setPairingCode(
                      value.replace(/\D/g, "").slice(0, 6)
                    )
                  }
                  placeholder="000000"
                  placeholderTextColor="#9AA9BE"
                  keyboardType="number-pad"
                  maxLength={6}
                  style={styles.codeInput}
                  textAlign="center"
                  autoCorrect={false}
                  editable={!busy}
                  accessibilityLabel="Código de seis dígitos"
                />

                <Text style={styles.hint}>
                  El código tiene una vigencia de cinco minutos.
                </Text>

                <Pressable
                  style={[
                    styles.primaryButton,
                    (busy ||
                      loading ||
                      !projectId ||
                      pairingCode.length !== 6) &&
                      styles.disabled
                  ]}
                  onPress={() => void handlePair()}
                  disabled={
                    busy ||
                    loading ||
                    !projectId ||
                    pairingCode.length !== 6
                  }
                >
                  {pairing ? (
                    <ActivityIndicator color={colors.white} />
                  ) : (
                    <Link2
                      size={20}
                      color={colors.white}
                    />
                  )}

                  <Text style={styles.primaryButtonText}>
                    {pairing
                      ? "Vinculando..."
                      : "Vincular reproductor"}
                  </Text>
                </Pressable>
              </View>

              <View style={styles.infoCard}>
                <Wifi size={22} color={colors.primary} />

                <View style={styles.infoText}>
                  <Text style={styles.infoTitle}>
                    ¿Cómo funciona?
                  </Text>

                  <Text style={styles.description}>
                    Abre el reproductor web, consulta su
                    código de seis dígitos e introdúcelo
                    aquí para vincular el proyecto.
                  </Text>
                </View>
              </View>
            </>
          )}

          {session?.status === "ended" && (
            <View style={styles.infoCard}>
              <CheckCircle2
                size={22}
                color={colors.success}
              />

              <View style={styles.infoText}>
                <Text style={styles.infoTitle}>
                  Sesión finalizada
                </Text>

                <Text style={styles.description}>
                  Puedes iniciar una nueva vinculación.
                </Text>

                <Pressable
                  onPress={() => {
                    setSession(null);
                    setProjectId("");
                    setPairingCode("");
                    setError(null);
                  }}
                >
                  <Text style={styles.linkText}>
                    Nueva vinculación
                  </Text>
                </Pressable>
              </View>
            </View>
          )}

          {error && (
            <View style={styles.errorCard}>
              <Text style={styles.errorText}>
                {error}
              </Text>
            </View>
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
    paddingTop: 24,
    paddingBottom: 120,
    gap: 22
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginBottom: 10
  },
  headerText: {
    flex: 1,
    gap: 7
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.2,
    color: colors.primary
  },
  title: {
    fontSize: 32,
    fontWeight: "800",
    color: colors.textDark
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 23,
    color: colors.textDarkSecondary
  },
  headerIcon: {
    width: 54,
    height: 54,
    borderRadius: 17,
    backgroundColor: colors.surfaceLightBlue,
    alignItems: "center",
    justifyContent: "center"
  },
  card: {
    backgroundColor: colors.surfaceLight,
    borderRadius: 24,
    padding: 22,
    borderWidth: 1,
    borderColor: colors.borderLightBlue,
    gap: 18
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: colors.textDark
  },
  description: {
    fontSize: 14,
    lineHeight: 22,
    color: colors.textDarkSecondary
  },
  fieldLabel: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.textDark,
    marginTop: 5
  },
  selectButton: {
    minHeight: 58,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: colors.borderLightBlue,
    backgroundColor: colors.backgroundLight,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10
  },
  selectText: {
    flex: 1,
    fontSize: 15,
    color: colors.textDark
  },
  projectOptions: {
    borderRadius: 15,
    borderWidth: 1,
    borderColor: colors.borderLightBlue,
    overflow: "hidden"
  },
  projectOption: {
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLightBlue
  },
  projectOptionText: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
    color: colors.textDark
  },
  codeInput: {
    minHeight: 78,
    borderRadius: 17,
    borderWidth: 1.5,
    borderColor: colors.borderLightBlue,
    backgroundColor: colors.backgroundLight,
    color: colors.textDark,
    fontSize: 32,
    fontWeight: "800",
    letterSpacing: 8
  },
  hint: {
    fontSize: 12,
    color: colors.textDarkSecondary,
    textAlign: "center"
  },
  primaryButton: {
    minHeight: 58,
    borderRadius: 16,
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10
  },
  primaryButtonText: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.white
  },
  disabled: {
    opacity: 0.5
  },
  infoCard: {
    backgroundColor: colors.surfaceLightBlue,
    borderRadius: 20,
    padding: 20,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14
  },
  infoText: {
    flex: 1,
    gap: 8
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: colors.textDark
  },
  statusBox: {
    backgroundColor: colors.surfaceLightBlue,
    borderRadius: 16,
    padding: 16,
    gap: 16
  },
  statusRow: {
    gap: 5
  },
  statusLabel: {
    fontSize: 12,
    color: colors.textDarkSecondary
  },
  statusValue: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.textDark
  },
  secondaryButton: {
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.borderLightBlue,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10
  },
  secondaryButtonText: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.primary
  },
  endButton: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10
  },
  endButtonText: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.error
  },
  linkText: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.primary
  },
  errorCard: {
    padding: 16,
    borderRadius: 14,
    backgroundColor: "#FFF0F2",
    borderWidth: 1,
    borderColor: "#F5CBD1"
  },
  errorText: {
    fontSize: 13,
    lineHeight: 20,
    color: "#A42C42"
  },

modeSection: {
  borderTopWidth: 1,
  borderTopColor: colors.borderLightBlue,
  paddingTop: 20,
  gap: 12
},
modeOptions: {
  flexDirection: "row",
  gap: 10
},
modeOption: {
  flex: 1,
  minHeight: 118,
  borderRadius: 16,
  borderWidth: 1.5,
  borderColor: colors.borderLightBlue,
  backgroundColor: colors.surfaceLight,
  padding: 14,
  gap: 8
},
modeOptionActive: {
  borderColor: colors.primary,
  backgroundColor: colors.surfaceLightBlue
},
modeOptionHeader: {
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "space-between",
  marginBottom: 4
},
modeOptionTitle: {
  fontSize: 14,
  fontWeight: "800",
  color: colors.textDark
},
modeOptionDescription: {
  fontSize: 12,
  lineHeight: 17,
  color: colors.textDarkSecondary
},
modeStatus: {
  flexDirection: "row",
  alignItems: "center",
  backgroundColor: colors.backgroundLight,
  borderRadius: 12,
  paddingHorizontal: 12,
  paddingVertical: 12,
  gap: 9
},
modeStatusDot: {
  width: 9,
  height: 9,
  borderRadius: 5
},
modeStatusText: {
  flex: 1,
  fontSize: 12,
  fontWeight: "600",
  color: colors.textDarkSecondary
},

surfaceSummary: {
  backgroundColor: colors.backgroundLight,
  borderRadius: 14,
  padding: 15,
  gap: 14
},
quickAction: {
  flexDirection: "row",
  alignItems: "center",
  minHeight: 78,
  borderRadius: 16,
  borderWidth: 1,
  borderColor: colors.borderLightBlue,
  backgroundColor: colors.surfaceLight,
  padding: 12,
  gap: 12
},
quickActionPrimary: {
  backgroundColor: colors.surfaceLightBlue
},
quickActionIcon: {
  width: 44,
  height: 44,
  borderRadius: 13,
  backgroundColor: colors.surfaceLight,
  alignItems: "center",
  justifyContent: "center"
},
quickActionText: {
  flex: 1,
  gap: 5
},
quickActionTitle: {
  fontSize: 14,
  fontWeight: "800",
  color: colors.textDark
},
quickActionDescription: {
  fontSize: 12,
  lineHeight: 17,
  color: colors.textDarkSecondary
}
});
