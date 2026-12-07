
import {
  useEffect,
  useRef,
  useState,
  useImperativeHandle,
  forwardRef
} from "react";

import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";

import {
  Save,
  RotateCcw
} from "lucide-react-native";

import {
  PROJECTION_3D_LIMITS,
  transform3DSchema,
  type Transform3D,
  type ProjectionObject3D
} from "@projection/shared";

import { colors } from "@/constants/theme";

type Dimension = keyof Transform3D;

type Axis = "x" | "y" | "z";

/**
 * Secciones disponibles para la edición
 * de transformaciones tridimensionales.
 */
const sections: {
  field: Dimension;
  label: string;
  unit: string;
}[] = [
  {
    field: "position",
    label: "Posición",
    unit: "m"
  },
  {
    field: "rotation",
    label: "Rotación",
    unit: "°"
  },
  {
    field: "scale",
    label: "Escala",
    unit: "factor"
  }
];

const axes: Axis[] = ["x", "y", "z"];

const radToDeg = (value: number): number =>
  value * 180 / Math.PI;

const degToRad = (value: number): number =>
  value * Math.PI / 180;

/**
 * Genera una copia independiente de una
 * transformación tridimensional.
 */
const clone = (
  value: Transform3D
): Transform3D => ({
  position: { ...value.position },
  rotation: { ...value.rotation },
  scale: { ...value.scale }
});

/**
 * Operaciones disponibles para el componente
 * que administra el panel de transformaciones.
 */
export interface TransformPanelHandle {
  save: () => Promise<boolean>;
}

/**
 * Propiedades del panel de transformaciones.
 */
interface Props {
  object: ProjectionObject3D;

  saving: boolean;

  onPreview: (
    transform: Transform3D
  ) => void;

  onSave: (
    transform: Transform3D
  ) => Promise<void>;

  onDiscard: () => Promise<void>;

  onDirtyChange: (
    dirty: boolean
  ) => void;
}

/**
 * Panel de edición de transformaciones 3D.
 *
 * Permite modificar posición, rotación y escala,
 * transmitir cambios temporales, guardar y
 * restaurar el estado persistido.
 *
 * Expone el método save mediante una referencia
 * para resolver cambios pendientes antes de
 * ejecutar acciones de navegación.
 */
const TransformPanel = forwardRef<
  TransformPanelHandle,
  Props
>(function TransformPanel(
  {
    object,
    saving,
    onPreview,
    onSave,
    onDiscard,
    onDirtyChange
  },
  ref
) {
  const [draft, setDraft] =
    useState<Transform3D>(
      () => clone(object.transform)
    );

  const [inputs, setInputs] =
    useState<Record<string, string>>({});

  const [changed, setChanged] =
    useState(false);

  const [message, setMessage] =
    useState<string | null>(null);

  const draftRef = useRef(draft);

  const inputsRef =
    useRef<Record<string, string>>({});

  const changedRef = useRef(false);

  const operationRef = useRef(false);

  /**
   * Actualiza el indicador de cambios pendientes
   * y notifica inmediatamente al componente padre.
   */
  function markDirty(dirty: boolean): void {
    changedRef.current = dirty;

    setChanged(dirty);

    onDirtyChange(dirty);
  }

  /**
   * Notificar cambios pendientes al editor.
   */
  useEffect(() => {
    onDirtyChange(changed);
  }, [changed, onDirtyChange]);

  /**
   * Reinicializar el panel cuando cambia
   * el objeto seleccionado o su estado persistido.
   */
  useEffect(() => {
    const fresh = clone(object.transform);

    draftRef.current = fresh;
    inputsRef.current = {};
    changedRef.current = false;

    setDraft(fresh);
    setInputs({});
    setChanged(false);
    setMessage(null);

    onDirtyChange(false);

  }, [object.id, object.updatedAt, onDirtyChange]);

  /**
   * Actualizar un componente individual
   * de la transformación.
   */
  function update(
    field: Dimension,
    axis: Axis,
    text: string
  ): void {
    if (saving || operationRef.current) {
      return;
    }

    const key = `${field}.${axis}`;

    const nextInputs = {
      ...inputsRef.current,
      [key]: text
    };

    inputsRef.current = nextInputs;

    setInputs(nextInputs);

    // Registrar modificaciones incluso cuando
    // el valor introducido todavía sea inválido.
    markDirty(true);

    setMessage(null);

    const userValue = Number(
      text.replace(",", ".")
    );

    if (
      !text.trim() ||
      !Number.isFinite(userValue)
    ) {
      return;
    }

    const value =
      field === "rotation"
        ? degToRad(userValue)
        : userValue;

    const next: Transform3D = {
      ...draftRef.current,

      [field]: {
        ...draftRef.current[field],
        [axis]: value
      }
    };

    const parsed =
      transform3DSchema.safeParse(next);

    if (!parsed.success) {
      return;
    }

    draftRef.current = parsed.data;

    setDraft(parsed.data);

    // Transmitir únicamente transformaciones
    // que cumplan el contrato de Shared.
    onPreview(parsed.data);
  }

  /**
   * Restaurar el estado persistido.
   *
   * La restauración es administrada por Backend
   * mediante la operación REST correspondiente.
   */
  async function reset(): Promise<void> {
    if (saving || operationRef.current) {
      return;
    }

    operationRef.current = true;

    try {
      await onDiscard();

      // El componente padre actualiza el objeto
      // y reinicializa el panel con la respuesta
      // obtenida desde Backend.
      inputsRef.current = {};

      setInputs({});

      markDirty(false);

      setMessage(
        "Transformación restaurada."
      );

    } catch {
      setMessage(
        "No fue posible restaurar la transformación."
      );

    } finally {
      operationRef.current = false;
    }
  }

  /**
   * Guardar la transformación actual.
   *
   * Devuelve true cuando el guardado fue exitoso
   * o cuando no existen cambios pendientes.
   *
   * Devuelve false cuando la transformación
   * es inválida o no pudo persistirse.
   */
  async function save(): Promise<boolean> {
    if (saving || operationRef.current) {
      return false;
    }

    if (!changedRef.current) {
      return true;
    }

    const candidate = clone(
      draftRef.current
    );

    const complete = {
      ...inputsRef.current
    };

    // Reconstruir la transformación utilizando
    // todos los valores visibles en los campos.
    for (const section of sections) {
      for (const axis of axes) {
        const key =
          `${section.field}.${axis}`;

        const input = complete[key];

        if (input === undefined) {
          continue;
        }

        const value = Number(
          input.replace(",", ".")
        );

        if (
          !input.trim() ||
          !Number.isFinite(value)
        ) {
          setMessage(
            "Corrige los valores numéricos antes de guardar."
          );

          return false;
        }

        candidate[section.field][axis] =
          section.field === "rotation"
            ? degToRad(value)
            : value;
      }
    }

    // Validar la transformación completa
    // antes de realizar una escritura.
    const parsed =
      transform3DSchema.safeParse(
        candidate
      );

    if (!parsed.success) {
      setMessage(
        "La transformación supera los límites permitidos."
      );

      return false;
    }

    operationRef.current = true;

    try {
      await onSave(parsed.data);

      const fresh = clone(parsed.data);

      draftRef.current = fresh;

      inputsRef.current = {};

      setDraft(fresh);

      setInputs({});

      markDirty(false);

      setMessage(
        "Transformación guardada."
      );

      return true;

    } catch {
      setMessage(
        "No se pudo guardar. Los cambios siguen sin confirmarse."
      );

      return false;

    } finally {
      operationRef.current = false;
    }
  }

  /**
   * Exponer el método save al componente padre.
   *
   * Permite guardar antes de cambiar de objeto,
   * actualizar la escena o abandonar el editor.
   */
  useImperativeHandle(ref, () => ({
    save
  }));

  return (
    <View style={styles.card}>
      <Text style={styles.title}>
        Transformación del objeto
      </Text>

      <Text style={styles.muted}>
        {object.name}
      </Text>

      {sections.map(section => (
        <View
          key={section.field}
          style={styles.section}
        >
          <Text style={styles.heading}>
            {section.label} ({section.unit})
          </Text>

          <View style={styles.row}>
            {axes.map(axis => {
              const key =
                `${section.field}.${axis}`;

              const value =
                draft[section.field][axis];

              const displayed =
                section.field === "rotation"
                  ? radToDeg(value)
                  : value;

              return (
                <View
                  key={axis}
                  style={styles.inputBox}
                >
                  <Text style={styles.axis}>
                    {axis.toUpperCase()}
                  </Text>

                  <TextInput
                    style={styles.input}

                    keyboardType="numbers-and-punctuation"

                    selectTextOnFocus

                    value={
                      inputs[key] ??
                      String(
                        Number(
                          displayed.toFixed(4)
                        )
                      )
                    }

                    onChangeText={text =>
                      update(
                        section.field,
                        axis,
                        text
                      )
                    }

                    editable={!saving}

                    accessibilityLabel={
                      `${section.label} ${axis}`
                    }
                  />
                </View>
              );
            })}
          </View>
        </View>
      ))}

      <Text style={styles.hint}>
        Posición: {PROJECTION_3D_LIMITS.minPosition} a {PROJECTION_3D_LIMITS.maxPosition} m.
        Rotación: −360° a 360°.
        Escala: {PROJECTION_3D_LIMITS.minScale} a {PROJECTION_3D_LIMITS.maxScale}.
      </Text>

      {message && (
        <Text style={styles.muted}>
          {message}
        </Text>
      )}

      <View style={styles.buttons}>
        <Pressable
          style={[
            styles.secondary,
            saving && styles.disabled
          ]}

          onPress={() => void reset()}

          disabled={saving}
        >
          <RotateCcw
            color={colors.primary}
            size={17}
          />

          <Text style={styles.secondaryText}>
            Descartar
          </Text>
        </Pressable>

        <Pressable
          style={[
            styles.primary,
            (!changed || saving) &&
              styles.disabled
          ]}

          onPress={() => void save()}

          disabled={!changed || saving}
        >
          {saving ? (
            <ActivityIndicator
              color={colors.white}
            />
          ) : (
            <Save
              color={colors.white}
              size={17}
            />
          )}

          <Text style={styles.primaryText}>
            Guardar
          </Text>
        </Pressable>
      </View>
    </View>
  );
});

export default TransformPanel;

/**
 * Estilos del panel de transformaciones.
 */
const styles = StyleSheet.create({
  card: {
    padding: 20,
    borderRadius: 22,
    backgroundColor: colors.surfaceLight,
    borderColor: colors.borderLightBlue,
    borderWidth: 1,
    gap: 14
  },

  title: {
    fontSize: 17,
    fontWeight: "800",
    color: colors.textDark
  },

  muted: {
    fontSize: 13,
    color: colors.textDarkSecondary
  },

  section: {
    gap: 8
  },

  heading: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.textDark
  },

  row: {
    flexDirection: "row",
    gap: 9
  },

  inputBox: {
    flex: 1,
    borderRadius: 12,
    padding: 10,
    backgroundColor: colors.surfaceLightBlue,
    gap: 5
  },

  axis: {
    color: colors.primary,
    fontWeight: "800",
    fontSize: 12
  },

  input: {
    fontSize: 15,
    color: colors.textDark,
    padding: 0
  },

  hint: {
    fontSize: 12,
    color: colors.textDarkSecondary,
    lineHeight: 18
  },

  buttons: {
    flexDirection: "row",
    gap: 10
  },

  primary: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: 14,
    minHeight: 47,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 7
  },

  secondary: {
    flex: 1,
    backgroundColor: colors.surfaceLightBlue,
    borderRadius: 14,
    minHeight: 47,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 7
  },

  primaryText: {
    color: colors.white,
    fontWeight: "700"
  },

  secondaryText: {
    color: colors.primary,
    fontWeight: "700"
  },

  disabled: {
    opacity: 0.45
  }
});
