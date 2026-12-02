// Retorno discreto de conquista: um anel laranja que se abre e some. Toca de novo sempre que `play` muda.
import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import { theme } from '../lib/theme';

export function Celebration({ play }: { play: number }) {
  const { width: W, height: H } = useWindowDimensions();
  const t = useRef(new Animated.Value(0)).current;
  const reduced = useRef(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((v) => (reduced.current = v)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!play || reduced.current) return;
    t.setValue(0);
    Animated.timing(t, { toValue: 1, duration: 1000, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [play, t]);

  if (!play || reduced.current) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View
        style={{
          position: 'absolute',
          left: W / 2 - 40,
          top: H * 0.42 - 40,
          width: 80,
          height: 80,
          borderRadius: 40,
          borderWidth: 3,
          borderColor: theme.run,
          opacity: t.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 0.9, 0] }),
          transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.3, 5] }) }],
        }}
      />
    </View>
  );
}
