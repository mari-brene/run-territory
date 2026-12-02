// Ranking por território, distância e conquistas (semanal, mensal e geral) e disputa por bairros.
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Dim, Pill, PlayerBadge, Screen, Segmented } from '../../components/ui';
import { api, type RankingRow, type Region } from '../../lib/api';
import { formatArea, formatDistance } from '../../lib/format';
import { useSession } from '../../lib/session';
import { font, theme } from '../../lib/theme';

type By = 'area' | 'distance' | 'conquests';
type Period = 'week' | 'month' | 'all';

export default function Ranking() {
  const [mode, setMode] = useState<'players' | 'regions'>('players');
  return (
    <Screen style={{ padding: 16, gap: 10 }}>
      <Segmented value={mode} onChange={setMode} options={[{ value: 'players', label: 'Jogadores' }, { value: 'regions', label: 'Bairros' }]} />
      {mode === 'players' ? <PlayersRanking /> : <RegionsList />}
    </Screen>
  );
}

function RegionsList() {
  const [regions, setRegions] = useState<Region[]>([]);
  const [loading, setLoading] = useState(false);
  const load = useCallback(() => {
    setLoading(true);
    api
      .regions()
      .then(setRegions)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);
  useFocusEffect(load);
  return (
    <FlatList
      data={regions}
      keyExtractor={(r) => String(r.id)}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={theme.accent} />}
      ListEmptyComponent={
        <Dim style={{ textAlign: 'center', marginTop: 30 }}>Nenhum bairro cadastrado no servidor ainda (veja docs/BAIRROS.md).</Dim>
      }
      renderItem={({ item }) => (
        <Pressable onPress={() => router.push(`/region/${item.id}`)} style={[st.row, item.myAreaM2 > 0 && item.leader?.areaM2 === item.myAreaM2 && st.me]}>
          {item.leader ? <PlayerBadge name={item.leader.username} color={item.leader.color} size={38} /> : <PlayerBadge name="?" color={theme.textDim} size={38} />}
          <View style={{ flex: 1, gap: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={st.name}>{item.name}</Text>
              {item.hot && <Pill text="XP em dobro" tone="warn" />}
            </View>
            <Dim style={{ fontSize: 12 }}>
              {item.leader ? `Líder ${item.leader.username} · ${(item.leader.share * 100).toFixed(1).replace('.', ',')}%` : 'Sem dono'}
              {item.players > 1 ? ` · ${item.players} na disputa` : ''}
            </Dim>
            {item.legend && (
              <Dim style={{ fontSize: 12 }}>
                Lenda {item.legend.username} · {item.legend.runs} {item.legend.runs === 1 ? 'corrida' : 'corridas'}
              </Dim>
            )}
          </View>
          {item.myAreaM2 > 0 && <Text style={st.value}>{formatArea(item.myAreaM2)}</Text>}
        </Pressable>
      )}
    />
  );
}

function PlayersRanking() {
  const { user } = useSession();
  const [by, setBy] = useState<By>('area');
  const [period, setPeriod] = useState<Period>('all');
  const [scope, setScope] = useState<'all' | 'friends'>('all');
  const [rows, setRows] = useState<RankingRow[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    api
      .rankings(by, period, scope)
      .then(setRows)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [by, period, scope]);
  useFocusEffect(load);

  const fmt = (v: number) => (by === 'area' ? formatArea(v) : by === 'distance' ? formatDistance(v) : `${v} conquistas`);

  return (
    <>
      <Segmented<By> value={by} onChange={setBy} options={[{ value: 'area', label: 'Território' }, { value: 'distance', label: 'Distância' }, { value: 'conquests', label: 'Conquistas' }]} />
      <Segmented<Period> value={period} onChange={setPeriod} options={[{ value: 'week', label: 'Semana' }, { value: 'month', label: 'Mês' }, { value: 'all', label: 'Geral' }]} />
      <Segmented value={scope} onChange={setScope} options={[{ value: 'all', label: 'Todos' }, { value: 'friends', label: 'Eu e aliados' }]} />
      {by === 'area' && period !== 'all' && <Dim>Área conquistada no período (o geral mostra o território atual).</Dim>}
      <FlatList
        data={rows}
        keyExtractor={(r) => r.userId}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={theme.accent} />}
        ListEmptyComponent={<Dim style={{ textAlign: 'center', marginTop: 30 }}>Ninguém no ranking ainda.</Dim>}
        renderItem={({ item }) => (
          <Pressable onPress={() => router.push(`/player/${item.userId}`)} style={[st.row, item.userId === user?.id && st.me]}>
            <Text style={[st.rank, item.rank <= 3 && { color: theme.run }]}>{item.rank}</Text>
            <PlayerBadge name={item.username} color={item.color} size={34} />
            <View style={{ flex: 1 }}>
              <Text style={st.name}>{item.username}</Text>
              <Dim style={{ fontSize: 12 }}>Nível {item.level}</Dim>
            </View>
            <Text style={st.value}>{fmt(item.value)}</Text>
          </Pressable>
        )}
      />
    </>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 12, backgroundColor: theme.surface, borderBottomWidth: 1, borderColor: theme.border },
  me: { backgroundColor: theme.runSoft },
  rank: { color: theme.textDim, fontFamily: font.display, fontSize: 22, width: 26, textAlign: 'center', fontVariant: ['tabular-nums'] },
  name: { color: theme.text, fontFamily: font.bodyBold, fontSize: 14 },
  value: { color: theme.text, fontFamily: font.bodyBlack, fontSize: 14, fontVariant: ['tabular-nums'] },
});
