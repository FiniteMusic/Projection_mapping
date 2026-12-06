
import {
  Pressable,
  StyleSheet,
  Text,
  View
} from "react-native";

import {
  Box,
  Square,
  Circle,
  Cylinder,
  Triangle
} from "lucide-react-native";

import type {
  Geometry3D
} from "@projection/shared";

import { colors } from "@/constants/theme";

interface GeometrySelectorProps {
  onSelect: (geometry: Geometry3D) => void;
  disabled?: boolean;
}

const OPTIONS = [
  {
    label: "Cubo",
    icon: Box,
    geometry: {
      type: "box",
      width: 1,
      height: 1,
      depth: 1
    }
  },
  {
    label: "Plano",
    icon: Square,
    geometry: {
      type: "plane",
      width: 1,
      height: 1
    }
  },
  {
    label: "Esfera",
    icon: Circle,
    geometry: {
      type: "sphere",
      radius: 0.5
    }
  },
  {
    label: "Cilindro",
    icon: Cylinder,
    geometry: {
      type: "cylinder",
      radius: 0.5,
      height: 1
    }
  },
  {
    label: "Cono",
    icon: Triangle,
    geometry: {
      type: "cone",
      radius: 0.5,
      height: 1
    }
  }
] satisfies {
  label: string;
  icon: typeof Box;
  geometry: Geometry3D;
}[];

export default function GeometrySelector({
  onSelect,
  disabled = false
}: GeometrySelectorProps) {
  return (
    <View style={styles.container}>
      {OPTIONS.map(option => {
        const Icon = option.icon;

        return (
          <Pressable
            key={option.geometry.type}
            disabled={disabled}
            onPress={() => onSelect({
              ...option.geometry
            })}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.option,
              pressed && styles.pressed,
              disabled && styles.disabled
            ]}
          >
            <Icon
              size={30}
              color={colors.primary}
            />

            <Text style={styles.label}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12
  },
  option: {
    flexGrow: 1,
    flexBasis: "28%",
    minHeight: 90,
    padding: 12,
    borderRadius: 16,
    backgroundColor: colors.surfaceLightBlue,
    borderWidth: 1,
    borderColor: colors.borderLightBlue,
    alignItems: "center",
    justifyContent: "center",
    gap: 9
  },
  label: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.textDark
  },
  pressed: {
    opacity: 0.65
  },
  disabled: {
    opacity: 0.45
  }
});
