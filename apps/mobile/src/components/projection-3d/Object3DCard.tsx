
import {
  Pressable,
  StyleSheet,
  Text,
  View
} from "react-native";

import {
  Box,
  Circle,
  Cylinder,
  Triangle,
  Square,
  Eye,
  EyeOff,
  Trash2,
  ChevronRight
} from "lucide-react-native";

import type {
  Geometry3DType,
  ProjectionObject3D
} from "@projection/shared";

import { colors } from "@/constants/theme";

interface Object3DCardProps {
  object: ProjectionObject3D;
  selected: boolean;
  disabled?: boolean;
  onSelect: () => void;
  onToggleVisibility: () => void;
  onDelete: () => void;
}

const GEOMETRY_CONFIG = {
  box: { label: "Prisma rectangular", icon: Box },
  plane: { label: "Plano", icon: Square },
  sphere: { label: "Esfera", icon: Circle },
  cylinder: { label: "Cilindro", icon: Cylinder },
  cone: { label: "Cono", icon: Triangle }
} satisfies Record<
  Geometry3DType,
  { label: string; icon: typeof Box }
>;

export default function Object3DCard({
  object,
  selected,
  disabled = false,
  onSelect,
  onToggleVisibility,
  onDelete
}: Object3DCardProps) {
  const config = GEOMETRY_CONFIG[object.geometry.type];
  const GeometryIcon = config.icon;

  return (
    <View
      style={[
        styles.card,
        selected && styles.selectedCard
      ]}
    >
      <Pressable
        style={styles.mainContent}
        onPress={onSelect}
        accessibilityRole="button"
        accessibilityState={{ selected }}
      >
        <View style={styles.iconContainer}>
          <GeometryIcon
            size={27}
            color={colors.primary}
          />
        </View>

        <View style={styles.info}>
          <Text style={styles.name}>
            {object.name}
          </Text>

          <Text style={styles.geometry}>
            {config.label}
          </Text>

          <View style={styles.materialRow}>
            <View
              style={[
                styles.colorPreview,
                {
                  backgroundColor: object.material.color
                }
              ]}
            />

            <Text style={styles.geometry}>
              {object.visible ? "Visible" : "Oculto"}
            </Text>
          </View>
        </View>

        <ChevronRight
          size={20}
          color={colors.textMuted}
        />
      </Pressable>

      <View style={styles.actions}>
        <Pressable
          style={styles.actionButton}
          onPress={onToggleVisibility}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={
            object.visible
              ? "Ocultar objeto"
              : "Mostrar objeto"
          }
        >
          {object.visible ? (
            <Eye size={20} color={colors.primary} />
          ) : (
            <EyeOff size={20} color={colors.textMuted} />
          )}
        </Pressable>

        <Pressable
          style={styles.actionButton}
          onPress={onDelete}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel="Eliminar objeto"
        >
          <Trash2 size={20} color={colors.error} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 16,
    borderRadius: 20,
    backgroundColor: colors.surfaceLight,
    borderWidth: 1,
    borderColor: colors.borderLightBlue,
    gap: 14
  },
  selectedCard: {
    borderColor: colors.primary,
    backgroundColor: colors.surfaceLightBlue
  },
  mainContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13
  },
  iconContainer: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: colors.surfaceLightBlue,
    alignItems: "center",
    justifyContent: "center"
  },
  info: {
    flex: 1,
    gap: 5
  },
  name: {
    fontSize: 16,
    fontWeight: "800",
    color: colors.textDark
  },
  geometry: {
    fontSize: 13,
    color: colors.textDarkSecondary
  },
  materialRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7
  },
  colorPreview: {
    width: 15,
    height: 15,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.borderLightBlue
  },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10
  },
  actionButton: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: colors.surfaceLight,
    borderWidth: 1,
    borderColor: colors.borderLightBlue,
    alignItems: "center",
    justifyContent: "center"
  }
});
