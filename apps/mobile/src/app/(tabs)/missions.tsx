// Sequência de dias, marcos da semana, bairro da semana, missões diárias/semanais e desafios entre amigos.
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Animated, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Celebration } from '../../components/Celebration';
import { Button, Card, Dim, Kicker, Pill, PlayerBadge, XpBar } from '../../components/ui';
import { api, type Challenge, type ChallengeMetric, type Milestone, type Mission, type Progress } from '../../lib/api';
import { formatArea, formatDistance } from '../../lib/format';
import { useSession } from '../../lib/session';
import { font, theme } from '../../lib/theme';

/** Rótulo curto do tipo de missão (no quadrado à esquerda). */
const MISSION_TAG: Record<Mission['metric'], string> = {
  distance_m: 'KM',
  runs: 'CORR',
  captures: 'CONQ',
  steals: 'TOMA',
  area_m2: 'M²',
};
const WEEK_DAYS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

const METRIC_LABEL: Record<ChallengeMetric, string> = { distance: 'Distância', area: 'Área conquistada', conquests: 'Conquistas' };

export const formatChallengeScore = (metric: ChallengeMetric, v: number) =>
  metric === 'distance' ? formatDistance(v) : metric === 'area' ? formatArea(v) : `${v}`;

function formatMissionValue(m: Mission, v: number) {
  if (m.metric === 'distance_m') return formatDistance(v);
  if (m.metric === 'area_m2') return formatArea(v);
  return String(Math.round(v));
}

function timeLeft(iso: string | null) {
  if (!iso) return '';
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return 'terminando';
  const h = Math.floor(ms / 3600_000);
  return h >= 24 ? `${Math.floor(h / 24)} d ${h % 24} h` : `${h} h ${Math.floor((ms % 3600_000) / 60_000)} min`;
}

function MissionRow({ m, onClaim }: { m: Mission; onClaim: (m: Mission) => void }) {
  const pct = Math.min(1, m.progress / m.goal);
  return (
    <View style={[st.mission, m.claimed && { opacity: 0.55 }]}>
      <View style={st.icon}>
        <Text style={st.iconText}>{MISSION_TAG[m.metric] ?? '•'}</Text>
      </View>
      <View style={{ flex: 1, gap: 6 }}>
        <Text style={st.title}>{m.title}</Text>
        <XpBar fraction={pct} height={4} color={m.completed ? theme.ok : theme.ink} />
        <Dim style={st.meta}>
          {formatMissionValue(m, m.progress)} / {formatMissionValue(m, m.goal)}
        </Dim>
      </View>
      <View style={st.reward}>
        {m.claimed ? (
          <Text style={st.done}>Resgatado</Text>
        ) : m.completed ? (
          <Pressable style={({ pressed }) => [st.claim, pressed && { opacity: 0.85 }]} onPress={() => onClaim(m)}>
            <Text style={st.claimText}>Resgatar</Text>
          </Pressable>
        ) : null}
        <Text style={st.xp}>
          {m.xp} <Text style={st.xpUnit}>XP</Text>
        </Text>
      </View>
    </View>
  );
}

function StreakCard({ p }: { p: Progress }) {
  const todayIdx = (new Date().getDay() + 6) % 7;
  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
        <Text style={st.big}>{p.streak.days}</Text>
        <View style={{ flex: 1 }}>
          <Text style={st.title}>{p.streak.days === 1 ? 'dia seguido' : 'dias seguidos'}</Text>
          <Dim style={st.meta}>{p.streak.ranToday ? 'Hoje já conta.' : 'Corra 500 m hoje para manter a sequência.'}</Dim>
        </View>
      </View>
      <View style={st.days}>
        {WEEK_DAYS.map((d, i) => (
          <View key={d} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
            <View style={[st.dayBar, p.streak.week[i] && { backgroundColor: theme.run }]} />
            <Text style={[st.dayText, i === todayIdx && { color: theme.text }]}>{d}</Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

function MilestoneBox({ m, onClaim }: { m: Milestone; onClaim: (m: Milestone) => void }) {
  return (
    <View style={[st.mile, m.claimed && { opacity: 0.55 }]}>
      <Text style={st.mileKm}>{m.km} km</Text>
      <Text style={st.meta}>{m.xp} XP</Text>
      {m.claimed ? (
        <Text style={st.done}>Resgatado</Text>
      ) : m.reached ? (
        <Pressable style={({ pressed }) => [st.claim, { marginTop: 4 }, pressed && { opacity: 0.85 }]} onPress={() => onClaim(m)}>
          <Text style={st.claimText}>Resgatar</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function ChallengeCard({ c, onAction }: { c: Challenge; onAction: (c: Challenge, a: 'accept' | 'decline' | 'cancel') => void }) {
  const status =
    c.status === 'pending'
      ? c.role === 'opponent'
        ? `${c.rival.username} desafiou você`
        : `Esperando ${c.rival.username} aceitar`
      : c.status === 'active'
        ? `Termina em ${timeLeft(c.endsAt)}`
        : c.status === 'finished'
          ? c.result === 'won'
            ? 'Você venceu'
            : c.result === 'draw'
              ? 'Empate'
              : `${c.rival.username} venceu`
          : c.status === 'declined'
            ? 'Recusado'
            : 'Cancelado';
  const showScore = c.status === 'active' || c.status === 'finished';
  return (
    <Card style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <PlayerBadge name={c.rival.username} color={c.rival.color} size={34} />
        <Text style={[st.title, { flex: 1 }]} onPress={() => router.push(`/player/${c.rival.userId}`)}>
          Você × {c.rival.username}
        </Text>
        <Dim style={{ fontSize: 12 }}>
          {METRIC_LABEL[c.metric]} · {c.days} {c.days === 1 ? 'dia' : 'dias'}
        </Dim>
      </View>
      {showScore && (
        <View style={st.score}>
          <Text style={[st.scoreValue, c.me.score >= c.rival.score && { color: theme.run }]}>{formatChallengeScore(c.metric, c.me.score)}</Text>
          <View style={st.vs}>
            <Text style={st.vsText}>×</Text>
          </View>
          <Text style={[st.scoreValue, c.rival.score > c.me.score && { color: theme.danger }]}>{formatChallengeScore(c.metric, c.rival.score)}</Text>
        </View>
      )}
      <View style={{ flexDirection: 'row' }}>
        <Pill text={status} tone={c.status === 'active' ? 'info' : c.status === 'pending' ? 'warn' : c.result === 'won' ? 'ok' : 'dim'} />
      </View>
      {c.status === 'pending' && c.role === 'opponent' && (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Button title="Aceitar" onPress={() => onAction(c, 'accept')} />
          </View>
          <View style={{ flex: 1 }}>
            <Button title="Recusar" variant="secondary" onPress={() => onAction(c, 'decline')} />
          </View>
        </View>
      )}
      {c.status === 'pending' && c.role === 'challenger' && <Button title="Cancelar desafio" variant="secondary" onPress={() => onAction(c, 'cancel')} />}
    </Card>
  );
}

export default function Missions() {
  const { user, refreshUser } = useSession();
  const [celebrate, setCelebrate] = useState(0);
  const [gain, setGain] = useState<string | null>(null);
  const float = useState(() => new Animated.Value(0))[0];
  const [missions, setMissions] = useState<Mission[]>([]);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([api.missions().then(setMissions), api.challenges().then(setChallenges), api.progress().then(setProgress)])
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);
  useFocusEffect(load);

  const rewarded = (xpEarned: number, level: number) => {
    refreshUser().catch(() => {});
    setGain(`+${xpEarned} XP${user && level > user.level ? ` · nível ${level}` : ''}`);
    setCelebrate((n) => n + 1);
    float.setValue(0);
    Animated.timing(float, { toValue: 1, duration: 1400, useNativeDriver: true }).start(() => setGain(null));
  };
  const claim = async (m: Mission) => {
    try {
      const r = await api.claimMission(m.id);
      setMissions(r.missions);
      rewarded(r.xpEarned, r.level);
    } catch (e: any) {
      Alert.alert('Erro', e.message);
    }
  };
  const claimMilestone = async (m: Milestone) => {
    try {
      const r = await api.claimMilestone(m.id);
      setProgress(r.progress);
      rewarded(r.xpEarned, r.level);
    } catch (e: any) {
      Alert.alert('Erro', e.message);
    }
  };
  const act = async (c: Challenge, a: 'accept' | 'decline' | 'cancel') => {
    try {
      await api.challengeAction(c.id, a);
      load();
    } catch (e: any) {
      Alert.alert('Erro', e.message);
    }
  };

  const daily = missions.filter((m) => m.period === 'day');
  const weekly = missions.filter((m) => m.period === 'week');
  const open = challenges.filter((c) => c.status === 'pending' || c.status === 'active');
  const past = challenges.filter((c) => c.status !== 'pending' && c.status !== 'active').slice(0, 10);

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }} refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={theme.accent} />}>
        <Dim>Complete, resgate a recompensa e suba de nível.</Dim>
        {progress && (
          <>
            <StreakCard p={progress} />
            <View style={st.head}>
              <Kicker>Marcos da semana</Kicker>
              <Dim style={st.small}>{formatDistance(progress.milestones.distanceM)} corridos</Dim>
            </View>
            <View style={st.miles}>
              {progress.milestones.items.map((m) => (
                <MilestoneBox key={m.id} m={m} onClaim={claimMilestone} />
              ))}
            </View>
            {progress.hotRegions.map((h) => (
              <Card key={h.id} style={st.hot}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <Text style={[st.title, { flex: 1 }]}>Bairro da semana: {h.name}</Text>
                  <Pill text={`termina em ${timeLeft(h.endsAt)}`} tone="warn" />
                </View>
                <Dim style={[st.meta, { marginTop: 4 }]}>Tudo o que você corre e conquista lá vale XP em dobro até domingo.</Dim>
              </Card>
            ))}
            {progress.newbieProtection.active && (
              <Card>
                <Text style={st.title}>Sua base está protegida</Text>
                <Dim style={[st.meta, { marginTop: 4 }]}>
                  Ninguém toma sua base até {progress.newbieProtection.until ? new Date(progress.newbieProtection.until).toLocaleDateString('pt-BR') : 'o fim da primeira semana'} ou até você chegar ao nível {progress.newbieProtection.untilLevel ?? 3}.
                </Dim>
              </Card>
            )}
          </>
        )}
        <View style={st.head}>
          <Kicker>Hoje</Kicker>
          {daily[0] && <Dim style={st.small}>renovam em {timeLeft(daily[0].endsAt)}</Dim>}
        </View>
        {daily.map((m) => (
          <MissionRow key={m.id} m={m} onClaim={claim} />
        ))}
        <View style={st.head}>
          <Kicker>Semana</Kicker>
          {weekly[0] && <Dim style={st.small}>renovam em {timeLeft(weekly[0].endsAt)}</Dim>}
        </View>
        {weekly.map((m) => (
          <MissionRow key={m.id} m={m} onClaim={claim} />
        ))}

        <View style={[st.head, { marginTop: 6 }]}>
          <Kicker>Desafios</Kicker>
          <Text style={st.link} onPress={() => router.push('/challenge/new')}>
            Novo desafio
          </Text>
        </View>
        {open.length === 0 && <Dim>Nenhum desafio aberto. Desafie um aliado para ver quem corre mais.</Dim>}
        {open.map((c) => (
          <ChallengeCard key={c.id} c={c} onAction={act} />
        ))}
        {past.length > 0 && <Kicker style={{ marginTop: 6 }}>Encerrados</Kicker>}
        {past.map((c) => (
          <ChallengeCard key={c.id} c={c} onAction={act} />
        ))}
      </ScrollView>
      <Celebration play={celebrate} />
      {gain && (
        <Animated.Text
          pointerEvents="none"
          style={[
            st.float,
            {
              opacity: float.interpolate({ inputRange: [0, 0.15, 0.75, 1], outputRange: [0, 1, 1, 0] }),
              transform: [{ translateY: float.interpolate({ inputRange: [0, 1], outputRange: [10, -40] }) }],
            },
          ]}
        >
          {gain}
        </Animated.Text>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 8 },
  small: { fontSize: 12, fontFamily: font.bodyMedium, fontVariant: ['tabular-nums'] },
  link: { color: theme.run, fontFamily: font.bodyBold, fontSize: 14 },
  mission: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, backgroundColor: theme.surface, borderRadius: theme.radius, borderWidth: 1, borderColor: theme.border },
  icon: { width: 36, height: 36, borderRadius: 10, backgroundColor: theme.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  iconText: { fontFamily: font.display, fontSize: 12, color: theme.text, letterSpacing: 0.3 },
  title: { color: theme.text, fontFamily: font.bodyBold, fontSize: 14 },
  meta: { fontSize: 12, fontFamily: font.bodyMedium, color: theme.textDim, fontVariant: ['tabular-nums'] },
  reward: { width: 76, alignItems: 'flex-end', gap: 4 },
  xp: { fontFamily: font.display, fontSize: 20, color: theme.text, fontVariant: ['tabular-nums'] },
  xpUnit: { fontFamily: font.bodyBold, fontSize: 12, color: theme.textDim },
  claim: { alignSelf: 'stretch', backgroundColor: theme.ok, borderRadius: 8, paddingVertical: 7, alignItems: 'center' },
  claimText: { color: '#FFFFFF', fontFamily: font.bodyBold, fontSize: 12 },
  done: { color: theme.ok, fontFamily: font.bodyBold, fontSize: 12 },
  big: { fontFamily: font.display, fontSize: 44, lineHeight: 46, color: theme.text, fontVariant: ['tabular-nums'] },
  days: { flexDirection: 'row', gap: 4 },
  dayBar: { alignSelf: 'stretch', height: 6, borderRadius: 3, backgroundColor: theme.surfaceAlt },
  dayText: { fontSize: 10, fontFamily: font.bodyBold, color: theme.textDim, textTransform: 'uppercase' },
  miles: { flexDirection: 'row', gap: 8 },
  mile: { flex: 1, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border, borderRadius: 10, padding: 10, gap: 2 },
  mileKm: { fontFamily: font.display, fontSize: 24, color: theme.text },
  hot: { borderLeftWidth: 3, borderLeftColor: theme.run },
  score: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 },
  scoreValue: { color: theme.text, fontFamily: font.display, fontSize: 28, fontVariant: ['tabular-nums'] },
  vs: { paddingHorizontal: 4 },
  vsText: { color: theme.textDim, fontFamily: font.bodyBold, fontSize: 13 },
  float: { position: 'absolute', alignSelf: 'center', top: '40%', fontFamily: font.display, fontSize: 30, color: theme.run, backgroundColor: theme.surface, paddingHorizontal: 14, paddingVertical: 2, borderRadius: 8, overflow: 'hidden' },
});
