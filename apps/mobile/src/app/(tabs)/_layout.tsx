import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/tabs';
import { View, type ColorValue } from 'react-native';
import { useSession } from '../../lib/session';
import { font, theme } from '../../lib/theme';

// Ícones de traço simples desenhados com Views (sem emoji, sem biblioteca extra).
type IconProps = { color: ColorValue };
const box = { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' } as const;

function TargetIcon({ color }: IconProps) {
  return (
    <View style={box}>
      <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: color, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color }} />
      </View>
    </View>
  );
}
function BarsIcon({ color }: IconProps) {
  return (
    <View style={[box, { flexDirection: 'row', alignItems: 'flex-end', gap: 3, paddingBottom: 2 }]}>
      {[10, 18, 13].map((h, i) => (
        <View key={i} style={{ width: 5, height: h, borderRadius: 1.5, backgroundColor: color }} />
      ))}
    </View>
  );
}
function MapIcon({ color }: IconProps) {
  return (
    <View style={box}>
      <View style={{ width: 16, height: 16, borderRadius: 8, borderBottomRightRadius: 0, transform: [{ rotate: '45deg' }], borderWidth: 2, borderColor: color, alignItems: 'center', justifyContent: 'center', marginTop: -4 }}>
        <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: color }} />
      </View>
    </View>
  );
}
function PeopleIcon({ color }: IconProps) {
  return (
    <View style={[box, { flexDirection: 'row', gap: 1 }]}>
      {[0, 1].map((i) => (
        <View key={i} style={{ alignItems: 'center', gap: 1 }}>
          <View style={{ width: 7, height: 7, borderRadius: 4, borderWidth: 2, borderColor: color }} />
          <View style={{ width: 10, height: 6, borderTopLeftRadius: 5, borderTopRightRadius: 5, borderWidth: 2, borderBottomWidth: 0, borderColor: color }} />
        </View>
      ))}
    </View>
  );
}
function PersonIcon({ color }: IconProps) {
  return (
    <View style={[box, { gap: 2 }]}>
      <View style={{ width: 9, height: 9, borderRadius: 5, borderWidth: 2, borderColor: color }} />
      <View style={{ width: 16, height: 8, borderTopLeftRadius: 8, borderTopRightRadius: 8, borderWidth: 2, borderBottomWidth: 0, borderColor: color }} />
    </View>
  );
}

export default function TabsLayout() {
  const { ready, user } = useSession();
  if (ready && !user) return <Redirect href="/" />;
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: theme.bg },
        headerTintColor: theme.text,
        headerTitleStyle: { fontFamily: font.display, fontSize: 26, textTransform: 'uppercase' },
        headerShadowVisible: false,
        tabBarStyle: { backgroundColor: theme.surface, borderTopColor: theme.border, height: 64, paddingTop: 6 },
        tabBarLabelStyle: { fontFamily: font.bodyBold, fontSize: 11 },
        tabBarActiveTintColor: theme.run,
        tabBarInactiveTintColor: theme.textDim,
        sceneStyle: { backgroundColor: theme.bg },
      }}
    >
      <Tabs.Screen name="missions" options={{ title: 'Missões', tabBarIcon: TargetIcon }} />
      <Tabs.Screen name="ranking" options={{ title: 'Ranking', tabBarIcon: BarsIcon }} />
      <Tabs.Screen name="map" options={{ title: 'Mapa', headerShown: false, tabBarIcon: MapIcon }} />
      <Tabs.Screen name="friends" options={{ title: 'Amigos', tabBarIcon: PeopleIcon }} />
      <Tabs.Screen name="profile" options={{ title: 'Perfil', tabBarIcon: PersonIcon }} />
      {/* Histórico sai da barra (fica no Perfil) para o Mapa ficar no meio. */}
      <Tabs.Screen name="history" options={{ title: 'Histórico', href: null }} />
    </Tabs>
  );
}
