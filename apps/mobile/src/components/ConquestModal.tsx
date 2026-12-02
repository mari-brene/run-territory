// Resumo de conquista ao terminar a corrida: folha de baixo com cabeçalho escuro, ganhos, XP e nível.
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import type { RunSummary } from '../lib/api';
import { formatArea } from '../lib/format';
import { font, theme } from '../lib/theme';
import { Celebration } from './Celebration';
import { Button } from './ui';

export function ConquestModal({
  summary,
  levelUp,
  unlocked,
  onClose,
  onCustomize,
}: {
  summary: RunSummary;
  /** novo nível, quando a corrida fez subir */
  levelUp: number | null;
  unlocked: string[];
  onClose: () => void;
  onCustomize: () => void;
}) {
  const conquered = summary.areaGainedM2 > 0;
  const [shown, setShown] = useState(0);
  const up = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(up, { toValue: 1, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    const t0 = Date.now();
    const id = setInterval(() => {
      const t = Math.min(1, (Date.now() - t0) / 900);
      setShown(Math.round(summary.xpEarned * (1 - (1 - t) ** 3)));
      if (t >= 1) clearInterval(id);
    }, 33);
    return () => clearInterval(id);
  }, [up, summary.xpEarned]);

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <View style={st.backdrop}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Fechar" />
        <Animated.View style={[st.sheet, { opacity: up, transform: [{ translateY: up.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }] }]}>
          <View style={st.head}>
            <Text style={st.kicker}>{conquered ? 'Corrida concluída' : 'Corrida registrada'}</Text>
            <Text style={st.title}>{conquered ? 'Território conquistado' : 'Sem área nova desta vez'}</Text>
          </View>
          <View style={st.body}>
            {conquered && <Row label="Área nova" value={`+${formatArea(summary.areaGainedM2)}`} />}
            {summary.steals.map((s, i) => (
              <Row key={i} label={`Tomado de ${s.victim}`} value={formatArea(s.areaM2)} />
            ))}
            {!!summary.bonusXp && <Row label="Bairro da semana (XP em dobro)" value={`+${summary.bonusXp.toLocaleString('pt-BR')} XP`} />}
            <View style={st.xpRow}>
              <Text style={st.xp}>+{shown.toLocaleString('pt-BR')}</Text>
              <Text style={st.xpUnit}>XP</Text>
            </View>
            {levelUp && (
              <View style={st.level}>
                <Text style={st.levelText}>Nível {levelUp} alcançado</Text>
              </View>
            )}
            {unlocked.length > 0 && (
              <View style={st.unlocks}>
                <Text style={st.unlocksLabel}>Liberado para personalizar</Text>
                <Text style={st.unlocksText}>{unlocked.join(' · ')}</Text>
              </View>
            )}
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
              {unlocked.length > 0 && <Button title="Personalizar" variant="secondary" onPress={onCustomize} style={{ flex: 1, paddingHorizontal: 8 }} />}
              <Button title="Continuar" onPress={onClose} style={{ flex: 1 }} />
            </View>
          </View>
        </Animated.View>
        {conquered && <Celebration play={1} />}
      </View>
    </Modal>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={st.gain}>
      <Text style={st.gainLabel}>{label}</Text>
      <Text style={st.gainValue}>{value}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#0B0D1099' },
  sheet: { backgroundColor: theme.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, overflow: 'hidden' },
  head: { backgroundColor: theme.ink, paddingHorizontal: 18, paddingTop: 18, paddingBottom: 16 },
  kicker: { color: '#FFFFFFA6', fontFamily: font.bodyBold, fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase' },
  title: { color: '#FFFFFF', fontFamily: font.display, fontSize: 30, lineHeight: 32, textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 2 },
  body: { padding: 18, paddingBottom: 34, gap: 8 },
  gain: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, borderBottomWidth: 1, borderColor: theme.border, paddingVertical: 8 },
  gainLabel: { fontFamily: font.bodyMedium, color: theme.text, fontSize: 14, flexShrink: 1 },
  gainValue: { fontFamily: font.bodyBlack, color: theme.text, fontSize: 14, fontVariant: ['tabular-nums'] },
  xpRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 4 },
  xp: { fontFamily: font.display, fontSize: 44, color: theme.run, fontVariant: ['tabular-nums'] },
  xpUnit: { fontFamily: font.bodyBold, fontSize: 14, color: theme.textDim },
  level: { alignSelf: 'flex-start', backgroundColor: theme.ink, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 4 },
  levelText: { color: '#FFFFFF', fontFamily: font.bodyBold, fontSize: 12, letterSpacing: 0.4 },
  unlocks: { backgroundColor: theme.bg, borderRadius: 12, padding: 10 },
  unlocksLabel: { color: theme.textDim, fontFamily: font.bodyBold, fontSize: 11, letterSpacing: 1, textTransform: 'uppercase' },
  unlocksText: { color: theme.text, fontFamily: font.bodyBold, marginTop: 2 },
});
