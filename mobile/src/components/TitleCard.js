import { useEffect, useRef } from 'react';
import { Animated, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { imageUrl } from '../api';
import { colors, s, TYPE_LABEL } from '../theme';
import StarRating from './StarRating';

export function Cover({ path, style }) {
  const uri = imageUrl(path);
  return (
    <View style={[styles.cover, style]}>
      {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : <Text style={{ fontSize: 32 }}>📚</Text>}
    </View>
  );
}

export function TypeBadge({ type, style }) {
  return (
    <View style={[s.badge, type === 'book' && { backgroundColor: colors.book }, style]}>
      <Text style={s.badgeText}>{TYPE_LABEL[type]}</Text>
    </View>
  );
}

// Grid card (half the screen width). Fades in on mount; the animation runs on the native thread.
export default function TitleCard({ title, onPress }) {
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(opacity, { toValue: 1, duration: 300, useNativeDriver: true }).start();
  }, [opacity]);

  return (
    <Animated.View style={[styles.cell, { opacity }]}>
      <Pressable onPress={onPress} style={({ pressed }) => pressed && { opacity: 0.75 }} accessibilityRole="button" accessibilityLabel={title.name}>
        <View>
          <Cover path={title.cover_url} />
          <TypeBadge type={title.type} style={styles.badge} />
        </View>
        <Text numberOfLines={2} style={styles.name}>{title.name}</Text>
        <StarRating value={title.avg_rating} size={12} />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cell: { width: '50%', padding: 6 },
  cover: { aspectRatio: 5 / 7, borderRadius: 6, overflow: 'hidden', backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: 6, left: 6 },
  name: { color: colors.text, fontSize: 14, fontWeight: '600', marginTop: 6, marginBottom: 2 },
});
