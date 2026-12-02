// Tela inicial
import { Redirect, router } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../components/ui';
import { useSession } from '../lib/session';
import { font, theme } from '../lib/theme';

export default function Welcome() {
  const { ready, user, settings } = useSession();
  if (!ready)
    return (
      <View style={[st.root, { justifyContent: 'center' }]}>
        <ActivityIndicator color={theme.accent} size="large" />
      </View>
    );
  if (user) return <Redirect href="/map" />;

  return (
    <SafeAreaView style={st.root}>
      <View style={st.hero}>
        <View style={st.mark} />
        <Text style={st.brand}>RUN{'\n'}TERRITORY</Text>
        <Text style={st.tag}>Corra pela cidade. Feche o percurso. Domine o mapa.</Text>
        <View style={st.rules}>
          {['Saia do seu território e desenhe um rastro', 'Volte para ele e a área fechada vira sua', 'Passe por áreas rivais para tomá-las'].map((t, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 12, alignItems: 'baseline' }}>
              <Text style={st.ruleN}>{i + 1}</Text>
              <Text style={st.rule}>{t}</Text>
            </View>
          ))}
        </View>
      </View>
      <View style={{ gap: 12, padding: 24 }}>
        <Button title="Criar conta" variant="run" onPress={() => router.push('/register')} />
        <Button title="Já tenho conta" variant="ghost" onPress={() => router.push('/login')} />
        <Text style={st.server} onPress={() => router.push('/settings')}>
          Configurar servidor · {settings.apiUrl}
        </Text>
      </View>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  hero: { flex: 1, justifyContent: 'center', paddingHorizontal: 28 },
  mark: { width: 40, height: 6, borderRadius: 3, backgroundColor: theme.run, marginBottom: 20 },
  brand: { color: theme.text, fontSize: 60, fontFamily: font.display, lineHeight: 60, letterSpacing: 0.5 },
  tag: { color: theme.textDim, fontSize: 17, marginTop: 14, lineHeight: 24, fontFamily: font.body },
  rules: { marginTop: 32, gap: 12 },
  ruleN: { color: theme.run, fontSize: 22, fontFamily: font.display, width: 14 },
  rule: { color: theme.text, fontSize: 15, fontFamily: font.bodyMedium, flex: 1 },
  server: { color: theme.textDim, fontSize: 13, textAlign: 'center', marginTop: 4, padding: 8, fontFamily: font.body },
});
