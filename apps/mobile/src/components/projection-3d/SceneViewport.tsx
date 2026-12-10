
import {
  useEffect,
  useRef,
  useState
} from "react";

import {
  ActivityIndicator,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View
} from "react-native";

import {
  GLView,
  type ExpoWebGLRenderingContext
} from "expo-gl";

import type {
  ProjectionObject3D
} from "@projection/shared";

import {
  MobileSceneRenderer
} from "./rendering/renderer";

interface Props {
  objects: ProjectionObject3D[];
  selectedId: string | null;
  onInteractionChange?: (
    interacting: boolean
  ) => void;
}

export default function SceneViewport({
  objects,
  selectedId,
  onInteractionChange
}: Props) {
  const rendererRef =
    useRef<MobileSceneRenderer | null>(null);

  const latestSceneRef = useRef({
    objects,
    selectedId
  });

  const mountedRef = useRef(true);


const viewportSizeRef = useRef({
  width: 0,
  height: 0
});

const interactionCallbackRef =
  useRef(onInteractionChange);

useEffect(() => {
  interactionCallbackRef.current =
    onInteractionChange;
}, [onInteractionChange]);

const panResponder = useRef(
  PanResponder.create({
    onStartShouldSetPanResponder: () =>
      rendererRef.current !== null,

    onMoveShouldSetPanResponder: () => false,

    onPanResponderGrant: event => {
      const { locationX, locationY } =
        event.nativeEvent;

      const { width, height } =
        viewportSizeRef.current;

      rendererRef.current?.beginVertexDrag(
        locationX,
        locationY,
        width,
        height
      );

      interactionCallbackRef.current?.(true);
    },

    onPanResponderMove: event => {
      const { locationX, locationY } =
        event.nativeEvent;

      const { width, height } =
        viewportSizeRef.current;

      rendererRef.current?.moveVertexDrag(
        locationX,
        locationY,
        width,
        height
      );
    },

    onPanResponderRelease: () => {
      rendererRef.current?.endVertexDrag();

      interactionCallbackRef.current?.(false);
    },

    onPanResponderTerminate: () => {
      rendererRef.current?.endVertexDrag();

      interactionCallbackRef.current?.(false);
    },

    onPanResponderTerminationRequest: () =>
      false
  })
).current;


  const [ready, setReady] = useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const selectedObject = objects.find(
    object => object.id === selectedId
  );

  useEffect(() => {
    latestSceneRef.current = {
      objects,
      selectedId
    };

    try {
      rendererRef.current?.setObjects(
        objects,
        selectedId
      );
    } catch (cause) {
      console.error("[VIEWPORT] Update error:", cause);

      setError(
        "No fue posible actualizar la escena."
      );
    }
  }, [objects, selectedId]);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;

      rendererRef.current?.dispose();

      rendererRef.current = null;
    };
  }, []);

  function handleContextCreate(
    gl: ExpoWebGLRenderingContext
  ): void {
    if (!mountedRef.current) return;

    try {
      rendererRef.current?.dispose();

      const renderer =
        new MobileSceneRenderer(gl);

      rendererRef.current = renderer;

      const current = latestSceneRef.current;

      renderer.setObjects(
        current.objects,
        current.selectedId
      );

      setError(null);
      setReady(true);

    } catch (cause) {
      console.error(
        "[VIEWPORT] Initialization error:",
        cause
      );

      setError(
        cause instanceof Error
          ? cause.message
          : "No fue posible iniciar el motor 3D."
      );

      setReady(false);
    }
  }

  return (
    <View style={styles.container}>
      <GLView
        style={styles.viewport}
        onContextCreate={handleContextCreate}
      />

        <View
        style={StyleSheet.absoluteFill}
        {...panResponder.panHandlers}
        onLayout={event => {
            const { width, height } =
            event.nativeEvent.layout;

            viewportSizeRef.current = {
            width,
            height
            };
        }}
        />

      <View
        pointerEvents="none"
        style={styles.header}
      >
        <Text style={styles.headerText}>
          Perspectiva
        </Text>

        <Text style={styles.headerText}>
          {objects.length} objetos
        </Text>
      </View>

      {!ready && !error && (
        <View
          pointerEvents="none"
          style={styles.overlay}
        >
          <ActivityIndicator
            size="large"
            color="#60A5FA"
          />

          <Text style={styles.statusText}>
            Inicializando motor 3D...
          </Text>
        </View>
      )}

      {error && (
        <View style={styles.overlay}>
          <Text style={styles.errorTitle}>
            Error de renderizado
          </Text>

          <Text style={styles.statusText}>
            {error}
          </Text>
        </View>
      )}

      {ready && !error && (
        <View
          pointerEvents="none"
          style={styles.footer}
        >
          <View style={styles.statusDot} />

          <Text style={styles.statusText}>
            {selectedObject
              ? selectedObject.name + " seleccionado"
              : "Selecciona un objeto"}
          </Text>
        </View>

        
      )}
        {ready && !error && (
        <Pressable
            style={styles.resetButton}
            onPress={() => {
            rendererRef.current?.resetVertices(
                objects,
                selectedId
            );
            }}
        >
            <Text style={styles.resetButtonText}>
            Restablecer vértices
            </Text>
        </Pressable>
        )}

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 340,
    borderRadius: 20,
    overflow: "hidden",
    backgroundColor: "#1E293B"
  },

  viewport: {
    flex: 1
  },

  header: {
    position: "absolute",
    top: 12,
    left: 14,
    right: 14,
    flexDirection: "row",
    justifyContent: "space-between"
  },

  headerText: {
    color: "#CBD5E1",
    fontSize: 12,
    fontWeight: "600"
  },

  footer: {
    position: "absolute",
    bottom: 12,
    left: 12,
    right: 12,
    padding: 10,
    borderRadius: 10,
    backgroundColor: "#0F172ACC",
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },

  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#60A5FA"
  },

  statusText: {
    color: "#E2E8F0",
    fontSize: 12,
    textAlign: "center"
  },

  overlay: {
  ...StyleSheet.absoluteFill,
  backgroundColor: "#1E293B",
  alignItems: "center",
  justifyContent: "center",
  padding: 20,
  gap: 12
},

  errorTitle: {
    color: "#F87171",
    fontSize: 16,
    fontWeight: "700"
  },

  resetButton: {
  position: "absolute",
  top: 40,
  right: 12,
  paddingHorizontal: 12,
  paddingVertical: 8,
  borderRadius: 8,
  backgroundColor: "#334155"
},

resetButtonText: {
  color: "#FFFFFF",
  fontSize: 11,
  fontWeight: "600"
}
});
