import { Pressable, Text, View } from 'react-native';
import { colors } from '../theme';
import { starParts } from '../lib/rating';

// Display: <StarRating value={4.3} /> (rounded to half stars)   Input: <StarRating value={n} onChange={setN} />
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
  const parts = starParts(value);
  if (!parts) return <Text style={{ color: '#555', fontSize: size }} accessibilityLabel="Chưa có đánh giá">★★★★★</Text>;
  const stars = (n, color) => <Text style={{ fontSize: size, color }}>{'★'.repeat(n)}</Text>;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }} accessible accessibilityLabel={`${value} trên 5 sao`}>
      {stars(parts.full, colors.star)}
      {parts.half > 0 && (
        // Half star: a grey star with the left half of a gold one on top.
        <View>
          {stars(1, '#555')}
          <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: '50%', overflow: 'hidden' }}>{stars(1, colors.star)}</View>
        </View>
      )}
      {stars(parts.empty, '#555')}
      <Text style={{ color: colors.muted, fontSize: size }}> {value}</Text>
    </View>
  );
}
