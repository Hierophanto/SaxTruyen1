import { Pressable, Text, View } from 'react-native';
import { colors } from '../theme';

// Display: <StarRating value={4.5} />   Input: <StarRating value={n} onChange={setN} />
export default function StarRating({ value, onChange, size = 13 }) {
  if (onChange) {
    return (
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable key={n} onPress={() => onChange(n)} hitSlop={4} accessibilityRole="button" accessibilityLabel={`${n} sao`}
            accessibilityState={{ selected: n === value }}>
            <Text style={{ fontSize: 30, color: n <= value ? colors.star : '#555' }}>★</Text>
          </Pressable>
        ))}
      </View>
    );
  }
  if (value === null || value === undefined) return <Text style={{ color: colors.muted, fontSize: size }}>Chưa có đánh giá</Text>;
  const full = Math.round(value);
  return (
    <Text style={{ fontSize: size }} accessibilityLabel={`${value} trên 5 sao`}>
      <Text style={{ color: colors.star }}>{'★'.repeat(full)}</Text>
      <Text style={{ color: '#555' }}>{'★'.repeat(5 - full)}</Text>
      <Text style={{ color: colors.muted }}> {value}</Text>
    </Text>
  );
}
