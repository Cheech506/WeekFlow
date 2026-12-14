// Group existing light colors by their job. The same blue can be a button
// background, a label, or a border, so each group has its own dark colors.
const surface = {
  white: '#1b2535', '#ffffff': '#1b2535', '#f9fafb': '#182231', '#f8fafc': '#182231',
  '#f3f4f6': '#141d2b', '#e5e7eb': '#303d50', '#e2e8f0': '#303d50', '#cbd5e1': '#45556d',
  '#f8fbff': '#1c2a40', '#eef6ff': '#1c2c47', '#eff6ff': '#1c2c47', '#dbeafe': '#253c5e',
  '#e0e7ff': '#303457', '#f8f7ff': '#24223a', '#faf7ff': '#26223c', '#faf5ff': '#28213c',
  '#f5f3ff': '#292541', '#ede9fe': '#35294e', '#ddd6fe': '#3c2d58',
  '#f0fdf4': '#182f29', '#ecfdf5': '#182f29', '#dcfce7': '#203d32',
  '#f0fdfa': '#193330', '#ccfbf1': '#23413d',
  '#fff1f2': '#392832', '#fef2f2': '#39262d', '#fee2e2': '#4a2b35',
  '#fffbeb': '#342d23', '#fff7ed': '#352a24', '#fef3c7': '#453522', '#ffedd5': '#453124',
  '#16a34a': '#15803d', '#f59e0b': '#a85b0d', '#f97316': '#b64b12', '#e11d48': '#be123c',
};

const text = {
  '#111827': '#edf3fd', '#1f2937': '#e5edf9', '#334155': '#d9e4f3', '#374151': '#d9e4f3',
  '#475569': '#bac8dc', '#4b5563': '#bac8dc', '#596579': '#b3c2d8', '#5b6474': '#b3c2d8',
  '#64748b': '#b2c1d6', '#6b7280': '#b2c1d6', '#94a3b8': '#a6b7ce', '#9ca3af': '#a6b7ce',
  '#1d4ed8': '#a4c1ff', '#1e3a8a': '#bdd2ff', '#1e40af': '#b2ccff',
  '#2563eb': '#9cbaff', '#2e78b7': '#9bcfff', '#3730a3': '#c6c0ff',
  '#4c1d95': '#dec5ff', '#5b21b6': '#d5b9ff', '#6d28d9': '#d0afff', '#7c3aed': '#c9a7ff',
  '#047857': '#8ce2ba', '#0f766e': '#80ddd2', '#115e59': '#95e5dc',
  '#14532d': '#a3e9bb', '#15803d': '#8be0a8', '#166534': '#a1e6b7', '#3f6212': '#c1e694',
  '#78350f': '#ffd0a1', '#92400e': '#ffca97', '#9a3412': '#ffbd95',
  '#b45309': '#ffc488', '#c2410c': '#ffaf89',
  '#7f1d1d': '#ffc2c8', '#991b1b': '#ffb0ba', '#b91c1c': '#ffabb7',
};

const border = {
  '#d8dde6': '#465670', '#d1d5db': '#526581', '#cbd5e1': '#465670', '#9ca3af': '#65758e',
  '#e5e7eb': '#38465a', '#e2e8f0': '#38465a', '#dbeafe': '#354b6a', '#bfdbfe': '#40597b',
  '#93c5fd': '#5680a8', '#c7d2fe': '#4a5077', '#c4b5fd': '#625391', '#ddd6fe': '#4e426d',
  '#d8b4fe': '#6c5191', '#99f6e4': '#3d766e', '#5eead4': '#498d82',
  '#86efac': '#4b896d', '#bbf7d0': '#3d7057', '#f87171': '#a94b59', '#fecaca': '#733e48',
  '#fbbf24': '#896335', '#fdba74': '#996b42', '#fed7aa': '#725338',
};

const palettes = { surface, text, border };

type ColorRole = keyof typeof palettes;

function variableName(role: ColorRole, color: string) {
  return `--wf-${role}-${color.replace('#', '')}`;
}

export function webPaletteColor(role: ColorRole, lightColor: string) {
  return Object.hasOwn(palettes[role], lightColor)
    ? `var(${variableName(role, lightColor)}, ${lightColor})`
    : lightColor;
}

const darkVariables = Object.entries(palettes).flatMap(([role, colors]) =>
  Object.entries(colors).map(([light, dark]) => `${variableName(role as ColorRole, light)}: ${dark};`)
).join('\n');

const darkStyles = `
  color-scheme: dark;
  --wf-page: #101827;
  --wf-input-text: #edf3fd;
  --wf-placeholder: #aab9ce;
  ${darkVariables}
`;

export const webAppearanceStyles = `
:root { color-scheme: light; --wf-page: #fff; }
:root[data-weekflow-appearance="dark"] { ${darkStyles} }
@media (prefers-color-scheme: dark) {
  :root:not([data-weekflow-appearance="light"]) { ${darkStyles} }
}
body { background-color: var(--wf-page); }
:where(input, textarea) { color: var(--wf-input-text, #111827); }
:root :is(input, textarea)::placeholder { color: var(--wf-placeholder, #6b7280); opacity: 1; }
`;
