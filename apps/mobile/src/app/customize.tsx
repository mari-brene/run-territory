// Personalizar: o jeito do seu território no mapa (padrão e emblema do pino).
// Itens com cadeado liberam com nível ou medalha; o servidor confere de novo ao salvar.
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Image, ImageBackground, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Dim, Kicker } from '../components/ui';
import { api } from '../lib/api';
import { LOOK_OPTIONS, isUnlocked, requirementLabel, sanitizeLook, type Look, type LookOption, type Progress } from '../lib/look';
import { useSession } from '../lib/session';
import { font, theme } from '../lib/theme';

const PATTERN_IMG: Record<string, number> = {
  listras: require('../../assets/map/pattern-listras.png'),
  bolinhas: require('../../assets/map/pattern-bolinhas.png'),
  hexagonos: require('../../assets/map/pattern-hexagonos.png'),
  xadrez: require('../../assets/map/pattern-xadrez.png'),
};
const EMBLEM_IMG: Record<string, number> = {
  estrela: require('../../assets/map/emblem-estrela.png'),
  raio: require('../../assets/map/emblem-raio.png'),
  chama: require('../../assets/map/emblem-chama.png'),
  coroa: require('../../assets/map/emblem-coroa.png'),
};

/** Amostra de território: cor do jogador, padrão por cima e o emblema no meio. */
function TerritorySample({ color, pattern, emblem, initial, size }: { color: string; pattern: string; emblem: string; initial: string; size: number }) {
  return (
    <View style={{ width: size, height: size * 0.72, borderRadius: 8, borderWidth: 2, borderColor: color, backgroundColor: color + '40', overflow: 'hidden' }}>
      {PATTERN_IMG[pattern] && <ImageBackground source={PATTERN_IMG[pattern]} resizeMode="repeat" style={StyleSheet.absoluteFill} imageStyle={{ opacity: 0.6 }} />}
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
        {EMBLEM_IMG[emblem] ? (
          <Image source={EMBLEM_IMG[emblem]} style={{ width: size * 0.3, height: size * 0.3 }} />
        ) : (
          <View style={{ width: size * 0.3, height: size * 0.3, borderRadius: size, backgroundColor: theme.ink, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: '#FFFFFF', fontFamily: font.bodyBold, fontSize: size * 0.12 }}>{initial}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

function Lock({ text }: { text: string }) {
  return (
    <View style={st.lock}>
      <Text style={st.lockText}>{text}</Text>
    </View>
  );
}

type Group = 'pattern' | 'emblem';

export default function Customize() {
  const { user, refreshUser } = useSession();
  const saved = useMemo(() => sanitizeLook(user?.look), [user?.look]);
  const [look, setLook] = useState<Look>(saved);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    api
      .profile(user.id)
      .then((p) => setProgress({ level: p.level, medals: p.medals.filter((m) => m.earned).map((m) => m.id) }))
      .catch(() => setProgress({ level: user.level, medals: [] }));
  }, [user]);

  if (!user || !progress) return <ActivityIndicator style={{ flex: 1, backgroundColor: theme.bg }} color={theme.text} />;

  const changed = look.pattern !== saved.pattern || look.emblem !== saved.emblem;
  const color = user.color;
  const initial = user.username.slice(0, 1).toUpperCase();

  const save = async () => {
    const locked = (['pattern', 'emblem'] as Group[])
      .map((g) => (LOOK_OPTIONS[g] as LookOption<string>[]).find((o) => o.value === look[g])!)
      .find((o) => !isUnlocked(o.requires, progress));
    if (locked) {
      Alert.alert('Ainda bloqueado', `${locked.name} libera com ${requirementLabel(locked.requires!)}.`);
      return;
    }
    setSaving(true);
    try {
      // Só padrão e emblema mudam aqui; o resto do visual salvo fica como está.
      await api.updateLook({ ...saved, pattern: look.pattern, emblem: look.emblem });
      await refreshUser();
      router.back();
    } catch (e: any) {
      Alert.alert('Não deu para salvar', e.message);
    } finally {
      setSaving(false);
    }
  };

  const options = (group: Group, render: (o: LookOption<string>) => React.ReactNode) => (
    <View style={st.row}>
      {(LOOK_OPTIONS[group] as LookOption<string>[]).map((o) => {
        const open = isUnlocked(o.requires, progress);
        const on = look[group] === o.value;
        return (
          <Pressable key={o.value} disabled={!open} onPress={() => setLook((l) => ({ ...l, [group]: o.value }))} style={[st.opt, on && st.optOn, !open && st.optLocked]}>
            <View style={!open ? { opacity: 0.4 } : undefined}>{render(o)}</View>
            <Text style={[st.optText, !open && { color: theme.textDim }]}>{o.name}</Text>
            {!open && <Lock text={requirementLabel(o.requires!)} />}
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 120 }}>
        <View style={st.stage}>
          <TerritorySample color={color} pattern={look.pattern} emblem={look.emblem} initial={initial} size={200} />
          <Dim style={{ fontSize: 12, textAlign: 'center' }}>É assim que seu território aparece no mapa para os outros corredores.</Dim>
        </View>

        <Kicker style={{ marginTop: 6 }}>Padrão do território</Kicker>
        {options('pattern', (o) => (
          <TerritorySample color={color} pattern={o.value} emblem="" initial="" size={54} />
        ))}
        <Kicker style={{ marginTop: 6 }}>Emblema do pino</Kicker>
        {options('emblem', (o) =>
          EMBLEM_IMG[o.value] ? (
            <Image source={EMBLEM_IMG[o.value]} style={{ width: 36, height: 36 }} />
          ) : (
            <View style={st.initial}>
              <Text style={{ color: '#FFFFFF', fontFamily: font.bodyBold, fontSize: 15 }}>{initial}</Text>
            </View>
          ),
        )}
      </ScrollView>

      <SafeAreaView edges={['bottom']} style={st.footer}>
        <Button title={changed ? 'Salvar' : 'Nada mudou ainda'} variant="run" onPress={save} loading={saving} disabled={!changed} />
      </SafeAreaView>
    </View>
  );
}

const st = StyleSheet.create({
  stage: { backgroundColor: '#ECEBE7', borderRadius: theme.radius, borderWidth: 1, borderColor: theme.border, padding: 20, alignItems: 'center', gap: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  opt: { minWidth: 72, alignItems: 'center', gap: 6, backgroundColor: theme.surface, borderRadius: 10, borderWidth: 1, borderColor: theme.border, paddingHorizontal: 10, paddingVertical: 10 },
  optOn: { borderColor: theme.text, borderWidth: 2, paddingHorizontal: 9, paddingVertical: 9 },
  optLocked: { backgroundColor: theme.surfaceAlt },
  optText: { fontFamily: font.bodyBold, fontSize: 12, color: theme.text },
  lock: { position: 'absolute', top: -8, right: -4, backgroundColor: theme.ink, borderRadius: 4, paddingHorizontal: 5, paddingVertical: 1 },
  lockText: { color: '#FFFFFF', fontFamily: font.bodyBold, fontSize: 9 },
  initial: { width: 36, height: 36, borderRadius: 18, backgroundColor: theme.ink, alignItems: 'center', justifyContent: 'center' },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16, backgroundColor: theme.bg + 'F2' },
});
