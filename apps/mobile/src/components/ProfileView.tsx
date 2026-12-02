import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api, type Medal, type Profile } from '../lib/api';
import { formatArea, formatDistance, formatDuration } from '../lib/format';
import { font, theme } from '../lib/theme';
import { Kicker, LevelBadge, XpBar } from './ui';

/** Texto curto de cada medalha (selo redondo e plano). As mais difíceis ficam em laranja. */
const MEDAL_STYLE: Record<string, [string, boolean]> = {
  first_run: ['1ª', false],
  first_capture: ['1ª', false],
  thief: ['INV', false],
  km_10: ['10', false],
  area_10k: ['10K', false],
  km_100: ['100', true],
  area_1km2: ['KM²', true],
};

export function MedalBadge({ medal, size = 52 }: { medal: Medal; size?: number }) {
  const [glyph, top] = MEDAL_STYLE[medal.id] ?? ['★', false];
  const bg = medal.earned ? (top ? theme.run : theme.ink) : theme.surfaceAlt;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: bg,
        borderWidth: medal.earned ? 0 : 1,
        borderStyle: 'dashed',
        borderColor: '#C4C8CF',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <View style={{ position: 'absolute', width: size - 8, height: size - 8, borderRadius: size, borderWidth: 1, borderColor: medal.earned ? '#FFFFFF40' : 'transparent' }} />
      <Text style={{ fontSize: glyph.length > 2 ? size * 0.3 : size * 0.38, fontFamily: font.display, color: medal.earned ? '#FFFFFF' : '#A3A8B1' }}>{glyph}</Text>
    </View>
  );
}

export function ProfileView({
  userId,
  footer,
  belowHero,
}: {
  userId: string;
  footer?: (p: Profile, reload: () => void) => React.ReactNode;
  /** algo logo abaixo do cartão de nível (ex.: botão Personalizar no próprio perfil) */
  belowHero?: React.ReactNode;
}) {
  const [p, setP] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(false);
  const load = useCallback(() => {
    setLoading(true);
    api
      .profile(userId)
      .then(setP)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [userId]);
  useFocusEffect(load);

  if (!p) return <ActivityIndicator style={{ marginTop: 40 }} color={theme.accent} />;
  const pct = Math.min(1, p.xpIntoLevel / p.xpForNext);
  const earned = p.medals.filter((m) => m.earned).length;
  const tiles: [string, string][] = [
    ['Território', formatArea(p.totals.areaM2)],
    ['Distância', formatDistance(p.totals.distanceM)],
    ['Corridas', String(p.totals.runs)],
    ['Conquistas', String(p.totals.captures)],
    ['Invasões', String(p.totals.steals)],
    ['Tempo', formatDuration(p.totals.movingTimeS)],
  ];
  const titles = p.legendOf ?? [];

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={theme.accent} />}>
      <View style={st.hero}>
        <LevelBadge level={p.level} size={64} inverted />
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={st.name} numberOfLines={1}>
            {p.username}
          </Text>
          <Text style={st.xp}>
            {p.xp.toLocaleString('pt-BR')} XP · faltam {(p.xpForNext - p.xpIntoLevel).toLocaleString('pt-BR')} para o nível {p.level + 1}
          </Text>
          <XpBar fraction={pct} height={4} track="#FFFFFF26" />
        </View>
      </View>
      {belowHero}

      <View style={st.tiles}>
        {tiles.map(([label, value]) => (
          <View key={label} style={st.tile}>
            <Text style={st.tileLabel}>{label}</Text>
            <Text style={st.tileValue} numberOfLines={1} adjustsFontSizeToFit>
              {value}
            </Text>
          </View>
        ))}
      </View>
      <Text style={st.pace}>
        Ritmo médio {p.totals.pace} /km · {p.totals.losses} {p.totals.losses === 1 ? 'área perdida' : 'áreas perdidas'}
      </Text>

      {titles.length > 0 && (
        <>
          <Kicker>Títulos</Kicker>
          <View style={{ gap: 8 }}>
            {titles.map((t) => (
              <View key={t.regionId} style={st.title}>
                <View style={{ flex: 1 }}>
                  <Text style={st.titleName}>Lenda de {t.name}</Text>
                  <Text style={st.titleSub}>
                    {t.city} · {t.runs} {t.runs === 1 ? 'corrida' : 'corridas'} nos últimos 90 dias
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </>
      )}

      <View style={st.head}>
        <Kicker>Medalhas</Kicker>
        <Text style={st.count}>
          {earned} de {p.medals.length}
        </Text>
      </View>
      <View style={st.medals}>
        {p.medals.map((m) => (
          <View key={m.id} style={st.medal}>
            <MedalBadge medal={m} />
            <Text style={[st.medalName, !m.earned && { color: theme.textDim }]}>{m.name}</Text>
            <Text style={st.medalDesc}>{m.description}</Text>
          </View>
        ))}
      </View>
      {footer?.(p, load)}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  hero: { flexDirection: 'row', gap: 14, alignItems: 'center', backgroundColor: theme.ink, borderRadius: theme.radius, padding: 16 },
  name: { color: '#FFFFFF', fontSize: 30, lineHeight: 32, fontFamily: font.display, textTransform: 'uppercase', letterSpacing: 0.4 },
  xp: { color: '#FFFFFFB3', fontSize: 12, fontFamily: font.bodyMedium, fontVariant: ['tabular-nums'] },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', backgroundColor: theme.surface, borderRadius: theme.radius, borderWidth: 1, borderColor: theme.border, overflow: 'hidden' },
  tile: { width: '50%', paddingHorizontal: 14, paddingVertical: 10, borderColor: theme.border, borderBottomWidth: 1, borderRightWidth: 1, marginRight: -1, marginBottom: -1 },
  tileLabel: { color: theme.textDim, fontSize: 10, fontFamily: font.bodyBold, textTransform: 'uppercase', letterSpacing: 0.8 },
  tileValue: { color: theme.text, fontSize: 26, fontFamily: font.display, fontVariant: ['tabular-nums'] },
  pace: { color: theme.textDim, fontFamily: font.bodyMedium, fontSize: 13, textAlign: 'center' },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  count: { color: theme.textDim, fontFamily: font.bodyMedium, fontSize: 12 },
  title: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: theme.surface, borderRadius: 12, borderWidth: 1, borderColor: theme.border, borderLeftWidth: 3, borderLeftColor: theme.run, padding: 12 },
  titleName: { color: theme.text, fontFamily: font.bodyBold, fontSize: 14 },
  titleSub: { color: theme.textDim, fontFamily: font.body, fontSize: 12, marginTop: 2 },
  medals: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  medal: { width: '31.8%', backgroundColor: theme.surface, borderRadius: 12, borderWidth: 1, borderColor: theme.border, paddingVertical: 12, paddingHorizontal: 6, alignItems: 'center' },
  medalName: { color: theme.text, fontFamily: font.bodyBold, fontSize: 12, marginTop: 6, textAlign: 'center' },
  medalDesc: { color: theme.textDim, fontSize: 10, fontFamily: font.body, textAlign: 'center', marginTop: 2 },
});
