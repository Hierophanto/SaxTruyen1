import { Pressable, Text, View } from 'react-native';
import { colors } from '../theme';
import { starParts } from '../lib/rating';

// One star; fill is 0, 0.5 or 1. Half: a grey star with the left half of a gold one on top.
function Star({ fill, size }) {
  return (
    <View>
      <Text style={{ fontSize: size, color: fill === 1 ? colors.star : '#555' }}>★</Text>
      {fill === 0.5 && (
        <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: '50%', overflow: 'hidden' }}>
          <Text style={{ fontSize: size, color: colors.star }}>★</Text>
        </View>
      )}
    </View>
  );
}

const TAP = 34; // width of one tappable star; its left half gives n - 0.5

// Display: <StarRating value={4.3} /> (rounded to half stars)   Input: <StarRating value={n} onChange={setN} /> (0.5 steps)
export default function StarRating({ value, onChange, size = 13 }) {
  if (onChange) {
    return (
      <View style={{ flexDirection: 'row' }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable key={n} onPress={(e) => onChange(e.nativeEvent.locationX < TAP / 2 ? n - 0.5 : n)} hitSlop={4}
            accessibilityRole="button" accessibilityLabel={`${n} sao`} accessibilityState={{ selected: n === value }}
            style={{ width: TAP, alignItems: 'center' }}>
            <Star fill={n <= value ? 1 : n - 0.5 === value ? 0.5 : 0} size={30} />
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
      {parts.half > 0 && <Star fill={0.5} size={size} />}
      {stars(parts.empty, '#555')}
      <Text style={{ color: colors.muted, fontSize: size }}> {value}</Text>
    </View>
  );
}
