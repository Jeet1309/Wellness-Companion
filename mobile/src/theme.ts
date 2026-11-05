export const colors = {
  ground: '#F1F5F0',
  surface: '#FCFDFC',
  ink: '#173D34',
  secondary: '#426057',
  muted: '#5B7066',
  accent: '#C9E76D',
  food: '#E98770',
  calendar: '#DDEBE2',
  line: '#DCE5DD',
  white: '#FFFFFF',
  success: '#52725F',
  danger: '#9A4934',
  paleFood: '#F7E7E0',
  paleAccent: '#F8FAEF',
} as const;

export const spacing = {
  screen: 24,
  section: 24,
  card: 20,
  row: 12,
} as const;

export const radius = {
  card: 24,
  button: 16,
  control: 14,
} as const;

export const shadow = {
  color: '#173D34',
  opacity: 0.07,
  radius: 16,
  offset: { width: 0, height: 8 },
  elevation: 3,
} as const;
