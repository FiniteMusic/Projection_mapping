import { useEffect, useRef, useState } from "react";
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
