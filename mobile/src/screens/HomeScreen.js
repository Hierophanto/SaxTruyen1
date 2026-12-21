import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';
import { api } from '../api';
import { filterTitles } from '../lib/search';
import { colors, s } from '../theme';
import TitleCard from '../components/TitleCard';

const FILTERS = [['', 'Tất cả'], ['comic', 'Truyện tranh'], ['book', 'Truyện chữ']];

export default function HomeScreen({ navigation }) {
  const [titles, setTitles] = useState(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');

  const load = useCallback(async () => {
    setError(''); // retry with no data yet shows the spinner again
    try {
      setTitles(await api('/api/titles'));
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, []);

  // Reload every time the screen comes back into view (e.g. after reading or commenting).
  useEffect(() => navigation.addListener('focus', load), [navigation, load]);

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  if (!titles) {
    return error ? (
      <View style={s.center}>
        <Text style={[s.error, { textAlign: 'center' }]}>{error}</Text>
        <Pressable style={s.btn} onPress={load}><Text style={s.btnText}>Thử lại</Text></Pressable>
      </View>
    ) : (
      <View style={s.center}><ActivityIndicator color={colors.accent} size="large" /></View>
    );
  }

  const header = (
    <View style={styles.header}>
      <TextInput style={s.input} value={search} onChangeText={setSearch} placeholder="🔍  Tìm truyện..."
        placeholderTextColor={colors.muted} autoCorrect={false} clearButtonMode="while-editing" />
      <View style={styles.chips}>
        {FILTERS.map(([value, label]) => (
          <Pressable key={value} onPress={() => setType(value)} style={[styles.chip, type === value && styles.chipOn]}>
            <Text style={[styles.chipText, type === value && { color: '#fff' }]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      {error ? <Text style={s.error}>{error}</Text> : null}
    </View>
  );

  return (
    <FlatList
      style={s.screen}
      contentContainerStyle={{ padding: 10 }}
      data={filterTitles(titles, search, type)}
      keyExtractor={(t) => String(t.id)}
      numColumns={2}
      ListHeaderComponent={header}
      ListEmptyComponent={<Text style={[s.muted, { textAlign: 'center', marginTop: 32 }]}>Không tìm thấy truyện</Text>}
      renderItem={({ item }) => (
        <TitleCard title={item} onPress={() => navigation.navigate('Title', { id: item.id, name: item.name })} />
      )}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accent} colors={[colors.accent]} />}
      keyboardShouldPersistTaps="handled"
    />
  );
}

const styles = StyleSheet.create({
  header: { padding: 6, gap: 10, marginBottom: 4 },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 99, backgroundColor: colors.surface },
  chipOn: { backgroundColor: colors.accent },
  chipText: { color: colors.text, fontSize: 13, fontWeight: '600' },
});
