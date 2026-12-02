// Componentes visuais reutilizáveis: cartões com borda fina, botões retos, barra de XP, selo de nível.
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';
import { font, theme } from '../lib/theme';

export function Screen({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[{ flex: 1, backgroundColor: theme.bg }, style]}>{children}</View>;
}

export function Title({ children }: { children: ReactNode }) {
  return <Text style={s.title}>{children}</Text>;
}

export function Dim({ children, style }: { children: ReactNode; style?: object }) {
  return <Text style={[s.dim, style]}>{children}</Text>;
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  loading,
  disabled,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'run' | 'reward' | 'secondary' | 'danger' | 'ghost';
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}) {
  const bg = { primary: theme.accent, run: theme.run, reward: theme.run, secondary: theme.accentSoft, danger: theme.danger, ghost: 'transparent' }[variant];
  const fg = variant === 'secondary' ? theme.text : variant === 'ghost' ? theme.text : '#FFFFFF';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.85 : 1 },
        variant === 'ghost' && s.ghost,
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : <Text style={[s.btnText, { color: fg }]}>{title}</Text>}
    </Pressable>
  );
}

export function Input(props: TextInputProps & { label: string }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={s.label}>{props.label}</Text>
      <TextInput placeholderTextColor={theme.textDim} autoCapitalize="none" {...props} style={[s.input, props.style]} />
    </View>
  );
}

export function Stat({ label, value, big }: { label: string; value: string; big?: boolean }) {
  return (
    <View style={{ alignItems: 'center', flex: 1 }}>
      <Text style={[s.statValue, big && { fontSize: 40 }]}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </View>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <View style={s.seg}>
      {options.map((o) => (
        <Pressable key={o.value} onPress={() => onChange(o.value)} style={[s.segItem, value === o.value && s.segActive]}>
          <Text style={[s.segText, value === o.value && { color: theme.text }]}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function ColorDot({ color, size = 14 }: { color: string; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />;
}

/** Círculo com as iniciais do jogador, na cor dele. */
export function PlayerBadge({ name, color, size = 40 }: { name: string; color: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#FFFFFF', fontFamily: font.bodyBold, fontSize: size * 0.36 }}>{name.slice(0, 2).toUpperCase()}</Text>
    </View>
  );
}

/** Barra fina de progresso (XP, metas). */
export function XpBar({ fraction, height = 6, track = theme.surfaceAlt, color = theme.xp }: { fraction: number; height?: number; track?: string; color?: string }) {
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: track, overflow: 'hidden' }}>
      <View style={{ width: `${Math.max(0, Math.min(1, fraction)) * 100}%`, height, borderRadius: height / 2, backgroundColor: color }} />
    </View>
  );
}

/** Selo quadrado com o número do nível. */
export function LevelBadge({ level, size = 46, inverted }: { level: number; size?: number; inverted?: boolean }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: 8,
        backgroundColor: inverted ? '#FFFFFF1A' : theme.ink,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ fontFamily: font.bodyBold, fontSize: size * 0.18, color: '#FFFFFF99', letterSpacing: 0.6, marginBottom: -2 }}>NÍV</Text>
      <Text style={{ fontFamily: font.display, fontSize: size * 0.46, color: '#FFFFFF', lineHeight: size * 0.52 }}>{level}</Text>
    </View>
  );
}

/** Rótulo pequeno em caixa alta, para cabeçalhos de seção. */
export function Kicker({ children, style }: { children: ReactNode; style?: object }) {
  return <Text style={[s.kicker, style]}>{children}</Text>;
}

/** Pílula de status (ativo, aguardando...). */
export function Pill({ text, tone = 'dim' }: { text: string; tone?: 'dim' | 'info' | 'warn' | 'ok' }) {
  const c = { dim: [theme.surfaceAlt, theme.textDim], info: ['#E6EEFD', theme.info], warn: [theme.runSoft, theme.runDeep], ok: [theme.okSoft, '#0E7A44'] }[tone];
  return <Text style={{ backgroundColor: c[0], color: c[1], fontFamily: font.bodyBold, fontSize: 11, letterSpacing: 0.3, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, overflow: 'hidden' }}>{text.toUpperCase()}</Text>;
}

export const s = StyleSheet.create({
  title: { color: theme.text, fontSize: 30, fontFamily: font.display, textTransform: 'uppercase', letterSpacing: 0.3 },
  dim: { color: theme.textDim, fontSize: 14, fontFamily: font.body },
  kicker: { color: theme.textDim, fontSize: 11, fontFamily: font.bodyBold, textTransform: 'uppercase', letterSpacing: 1 },
  card: { backgroundColor: theme.surface, borderRadius: theme.radius, padding: 16, borderWidth: 1, borderColor: theme.border },
  btn: { height: 50, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22 },
  ghost: { borderWidth: 1, borderColor: theme.border },
  btnText: { fontSize: 15, fontFamily: font.bodyBold, letterSpacing: 0.2 },
  label: { color: theme.textDim, fontSize: 12, marginBottom: 6, fontFamily: font.bodyBold, textTransform: 'uppercase', letterSpacing: 0.6 },
  input: { backgroundColor: theme.surface, color: theme.text, borderRadius: 10, borderWidth: 1, borderColor: theme.border, paddingHorizontal: 14, height: 50, fontSize: 16, fontFamily: font.body },
  statValue: { color: theme.text, fontSize: 28, fontFamily: font.display, fontVariant: ['tabular-nums'] },
  statLabel: { color: theme.textDim, fontSize: 10, fontFamily: font.bodyBold, textTransform: 'uppercase', marginTop: 2, letterSpacing: 0.8 },
  seg: { flexDirection: 'row', backgroundColor: theme.surfaceAlt, borderRadius: 10, padding: 3 },
  segItem: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  segActive: { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border },
  segText: { color: theme.textDim, fontFamily: font.bodyBold, fontSize: 13 },
});
