// Mapa principal: o corredor no centro, bairros e territórios, nível e XP sempre à vista, botão largo de correr.
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TerritoryMap, type TerritoryMapHandle } from '../../components/TerritoryMap';
import { LevelBadge, XpBar } from '../../components/ui';
import { api } from '../../lib/api';
import { formatArea } from '../../lib/format';
import { useMapData } from '../../lib/mapData';
import { useRun } from '../../lib/run';
import { useSession } from '../../lib/session';
import { font, lift, theme } from '../../lib/theme';

export default function MapScreen() {
  const { user, settings } = useSession();
  const run = useRun();
  const { territories, regions, live, setViewport } = useMapData(run.territoryVersion);
  const map = useRef<TerritoryMapHandle>(null);
  const [here, setHere] = useState<{ lat: number; lng: number } | null>(null);
  const [starting, setStarting] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [hot, setHot] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    api
      .progress()
      .then((p) => setHot(p.hotRegions.map((r) => r.name).join(', ') || null))
      .catch(() => {});
  }, [user?.id, run.territoryVersion]);

  useEffect(() => {
    (async () => {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') return;
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setHere({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      map.current?.flyTo(pos.coords.longitude, pos.coords.latitude, 16.5);
    })().catch(() => {});
  }, []);

  const mine = territories?.features.find((f) => f.properties.relation === 'me');
  const rivals = new Set(territories?.features.filter((f) => f.properties.relation !== 'me').map((f) => f.properties.userId)).size;

  const start = async () => {
    setStarting(true);
    setErr(null);
    try {
      let fallback = here;
      if (settings.simulation) {
        const b = await map.current?.visibleBounds();
        if (b) fallback = { lng: (b[0] + b[2]) / 2, lat: (b[1] + b[3]) / 2 };
      }
      await run.start(fallback ?? undefined);
      router.push('/run');
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setStarting(false);
    }
  };

  const xpFrac = user ? user.xpIntoLevel / user.xpForNext : 0;

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <TerritoryMap
        ref={map}
        territories={territories}
        regions={regions}
        live={live}
        myColor={user?.color}
        position={here ? { ...here, t: 0 } : null}
        onRegionChange={async () => setViewport((await map.current?.visibleBounds()) ?? null)}
      />

      <SafeAreaView edges={['top']} style={st.top} pointerEvents="box-none">
        <View style={st.topRow} pointerEvents="box-none">
          <Pressable style={st.meChip} onPress={() => router.push('/customize')} accessibilityLabel="Personalizar território">
            <LevelBadge level={user?.level ?? 1} size={40} />
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={st.name} numberOfLines={1}>
                {user?.username}
              </Text>
              <XpBar fraction={xpFrac} height={4} />
              <Text style={st.xpText}>
                {user ? `${user.xpIntoLevel.toLocaleString('pt-BR')} / ${user.xpForNext.toLocaleString('pt-BR')} XP` : ''}
              </Text>
            </View>
          </Pressable>
          <Pressable
            style={st.round}
            onPress={() => here && map.current?.flyTo(here.lng, here.lat, 16.5)}
            accessibilityLabel="Centralizar em você"
          >
            <View style={st.target}>
              <View style={st.targetDot} />
            </View>
          </Pressable>
        </View>
        <View style={st.zone}>
          <View style={[st.zoneDot, { backgroundColor: user?.color ?? theme.run }]} />
          <Text style={st.zoneText}>
            Seu território <Text style={st.zoneNum}>{formatArea(mine?.properties.areaM2 ?? 0)}</Text> · {rivals} rivais · {live.length} correndo
          </Text>
        </View>
        {hot && (
          <View style={st.hot}>
            <Text style={st.hotText} numberOfLines={1}>
              Bairro da semana: {hot} · XP em dobro
            </Text>
          </View>
        )}
      </SafeAreaView>

      <View style={st.bottom} pointerEvents="box-none">
        {settings.simulation && <Text style={st.sim}>MODO SIMULAÇÃO · A CORRIDA COMEÇA NO CENTRO DO MAPA</Text>}
        {err && <Text style={st.err}>{err}</Text>}
        {!mine && !run.run && <Text style={st.hint}>Sua primeira corrida cria uma base de 30 m no ponto de partida.</Text>}
        <Pressable
          onPress={run.run ? () => router.push('/run') : start}
          disabled={starting}
          style={({ pressed }) => [st.runBtn, run.run && { backgroundColor: theme.ink }, pressed && { backgroundColor: run.run ? theme.ink : theme.runDeep }]}
          accessibilityLabel={run.run ? 'Voltar à corrida' : 'Correr'}
        >
          {starting ? <ActivityIndicator color="#fff" /> : <Text style={st.runLabel}>{run.run ? 'Voltar à corrida' : 'Correr'}</Text>}
        </Pressable>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  top: { position: 'absolute', top: 0, left: 0, right: 0, padding: 12, gap: 8, alignItems: 'flex-start' },
  topRow: { flexDirection: 'row', gap: 8, alignItems: 'center', alignSelf: 'stretch' },
  meChip: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: theme.surface, borderRadius: 14, padding: 8, paddingRight: 14, ...lift(8) },
  name: { fontFamily: font.bodyBold, fontSize: 15, color: theme.text },
  xpText: { fontFamily: font.bodyMedium, fontSize: 11, color: theme.textDim, fontVariant: ['tabular-nums'] },
  round: { width: 48, height: 48, borderRadius: 12, backgroundColor: theme.surface, alignItems: 'center', justifyContent: 'center', ...lift(8) },
  target: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: theme.text, alignItems: 'center', justifyContent: 'center' },
  targetDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: theme.text },
  zone: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: theme.ink + 'EB', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
  zoneDot: { width: 8, height: 8, borderRadius: 4 },
  zoneText: { color: '#FFFFFF', fontFamily: font.bodyMedium, fontSize: 12 },
  zoneNum: { fontFamily: font.bodyBlack, fontVariant: ['tabular-nums'] },
  hot: { backgroundColor: theme.surface, borderLeftWidth: 3, borderLeftColor: theme.run, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 4, maxWidth: '100%', ...lift(4) },
  hotText: { color: theme.text, fontFamily: font.bodyBold, fontSize: 12 },
  bottom: { position: 'absolute', left: 16, right: 16, bottom: 16, gap: 8, alignItems: 'stretch' },
  runBtn: {
    height: 56,
    borderRadius: 14,
    backgroundColor: theme.run,
    alignItems: 'center',
    justifyContent: 'center',
    ...lift(10),
  },
  runLabel: { fontFamily: font.display, fontSize: 24, color: '#FFFFFF', letterSpacing: 1.4, textTransform: 'uppercase' },
  hint: { color: theme.text, textAlign: 'center', fontSize: 12, fontFamily: font.bodyMedium, backgroundColor: '#FFFFFFF0', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, overflow: 'hidden', alignSelf: 'center' },
  sim: { color: '#FFFFFF', textAlign: 'center', fontFamily: font.bodyBold, fontSize: 10, letterSpacing: 1, backgroundColor: theme.ink, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 4, overflow: 'hidden', alignSelf: 'center' },
  err: { color: '#FFFFFF', textAlign: 'center', fontFamily: font.bodyBold, backgroundColor: theme.danger, padding: 8, borderRadius: 8, overflow: 'hidden' },
});
