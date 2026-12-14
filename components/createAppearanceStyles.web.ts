import { StyleSheet } from 'react-native';

import { webPaletteColor } from '@/lib/webPalette';

const colorRoles: Record<string, Parameters<typeof webPaletteColor>[0]> = {
  color: 'text',
  backgroundColor: 'surface',
  borderColor: 'border',
  borderTopColor: 'border',
  borderRightColor: 'border',
  borderBottomColor: 'border',
  borderLeftColor: 'border',
};

type Styles = Parameters<typeof StyleSheet.create>[0];

export const appearanceColor = webPaletteColor;

export function createAppearanceStyles<T extends Styles>(styles: T & Styles): Readonly<T> {
  const themed = Object.fromEntries(Object.entries(styles).map(([name, style]) => {
    const properties = Object.entries(style).map(([property, value]) => {
      const role = colorRoles[property];
      return [property, role && typeof value === 'string' ? webPaletteColor(role, value) : value];
    });
    return [name, Object.fromEntries(properties)];
  }));

  return StyleSheet.create(themed as T & Styles);
}
