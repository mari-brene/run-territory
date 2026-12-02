// Ranking de um bairro/região: quem domina agora, quem mais conquistou lá na semana/mês e a lenda (quem mais corre lá).
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Dim, Kicker, Pill, PlayerBadge, Screen, Segmented } from '../../components/ui';
import { api, type RegionRanking } from '../../lib/api';
import { formatArea } from '../../lib/format';
import { useSession } from '../../lib/session';
import { font, theme } from '../../lib/theme';

type Period = 'now' | 'week' | 'month';

export default function RegionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useSession();
  const [period, setPeriod] = useState<Period>('now');
  const [data, setData] = useState<RegionRanking | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    api
      .regionRanking(Number(id), period)
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id, period]);
  useFocusEffect(load);

  return (
    <Screen style={{ padding: 16, gap: 10 }}>
      <Stack.Screen options={{ title: data?.region.name ?? 'Bairro' }} />
      {data && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Dim>
            {data.region.city ? `${data.region.city} · ` : ''}
            {formatArea(data.region.areaM2)}
          </Dim>
          {data.region.hot && <Pill text="Bairro da semana · XP em dobro" tone="warn" />}
        </View>
      )}
      {!!data?.legend?.length && (
        <View style={st.legend}>
          <Kicker>Lenda do bairro · últimos 90 dias</Kicker>
          {data.legend.slice(0, 3).map((l) => (
            <Pressable key={l.userId} style={st.legendRow} onPress={() => router.push(`/player/${l.userId}`)}>
              <Text style={[st.legendRank, l.rank === 1 && { color: theme.run }]}>{l.rank}</Text>
              <PlayerBadge name={l.username} color={l.color} size={26} />
              <Text style={[st.name, { flex: 1 }]}>{l.username}</Text>
              <Text style={st.value}>
                {l.runs} {l.runs === 1 ? 'corrida' : 'corridas'}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
      <Segmented<Period>
        value={period}
        onChange={setPeriod}
        options={[
          { value: 'now', label: 'Domínio agora' },
          { value: 'week', label: 'Semana' },
          { value: 'month', label: 'Mês' },
        ]}
      />
      <Dim>{period === 'now' ? 'Quanto do bairro é de cada jogador neste momento.' : 'Área conquistada dentro do bairro no período.'}</Dim>
      <FlatList
        data={data?.rows ?? []}
        keyExtractor={(r) => r.userId}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={theme.text} />}
        ListEmptyComponent={<Dim style={{ textAlign: 'center', marginTop: 30 }}>Ninguém conquistou nada aqui ainda.</Dim>}
        renderItem={({ item }) => (
          <Pressable onPress={() => router.push(`/player/${item.userId}`)} style={[st.row, item.userId === user?.id && st.me]}>
            <Text style={[st.rank, item.rank === 1 && { color: theme.run }]}>{item.rank}</Text>
            <PlayerBadge name={item.username} color={item.color} size={34} />
            <View style={{ flex: 1 }}>
              <Text style={st.name}>{item.username}</Text>
              <Dim style={{ fontSize: 12 }}>Nível {item.level}</Dim>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={st.value}>{formatArea(item.value)}</Text>
              <Dim style={{ fontSize: 12 }}>{(item.share * 100).toFixed(1).replace('.', ',')}% do bairro</Dim>
            </View>
          </Pressable>
        )}
      />
    </Screen>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 12, backgroundColor: theme.surface, borderBottomWidth: 1, borderColor: theme.border },
  me: { backgroundColor: theme.runSoft },
  rank: { color: theme.textDim, fontFamily: font.display, fontSize: 22, width: 26, textAlign: 'center', fontVariant: ['tabular-nums'] },
  name: { color: theme.text, fontFamily: font.bodyBold, fontSize: 14 },
  value: { color: theme.text, fontFamily: font.bodyBlack, fontSize: 14, fontVariant: ['tabular-nums'] },
  legend: { backgroundColor: theme.surface, borderRadius: theme.radius, borderWidth: 1, borderColor: theme.border, borderLeftWidth: 3, borderLeftColor: theme.run, padding: 12, gap: 8 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  legendRank: { color: theme.textDim, fontFamily: font.display, fontSize: 18, width: 18, textAlign: 'center' },
});
