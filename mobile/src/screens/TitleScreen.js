import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api, imageUrl } from '../api';
import { colors, s } from '../theme';
import { Cover, TypeBadge } from '../components/TitleCard';
import StarRating from '../components/StarRating';
import CommentForm from '../components/CommentForm';

// Imported titles credit where they came from (MangaDex asks for credit wherever its chapters are read).
const SOURCE = { mangadex: 'MangaDex', gutenberg: 'Project Gutenberg' };

// Same as the website: average of the loaded comments, 1 decimal.
const average = (comments) =>
  comments.length ? Math.round((comments.reduce((sum, c) => sum + c.rating, 0) / comments.length) * 10) / 10 : null;

export default function TitleScreen({ route, navigation }) {
  const { id } = route.params;
  const [title, setTitle] = useState(null);
  const [comments, setComments] = useState([]);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState(false);

  const loadComments = useCallback(() => api(`/api/titles/${id}/comments`).then(setComments).catch(() => {}), [id]);

  // Loaded once on mount (each GET counts a view).
  const load = useCallback(async () => {
    setError('');
    try {
      const [t, c] = await Promise.all([api(`/api/titles/${id}`), api(`/api/titles/${id}/comments`)]);
      setTitle(t);
      setComments(c);
    } catch (e) {
      setError(e.status === 404 ? 'Không tìm thấy truyện' : e.message);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  if (!title) {
    return error ? (
      <View style={s.center}>
        <Text style={[s.error, { textAlign: 'center' }]}>{error}</Text>
        {error !== 'Không tìm thấy truyện' && (
          <Pressable style={s.btn} onPress={load}><Text style={s.btnText}>Thử lại</Text></Pressable>
        )}
      </View>
    ) : (
      <View style={s.center}><ActivityIndicator color={colors.accent} size="large" /></View>
    );
  }

  const cover = imageUrl(title.cover_url);
  const read = (chapterId) => navigation.navigate('Chapter', { id: chapterId });
  // The app shows Vietnamese chapters only (all chapters if a title has none in Vietnamese).
  const vi = title.chapters.filter((c) => c.language === 'vi');
  const chapters = vi.length ? vi : title.chapters;

  return (
    <ScrollView style={s.screen} keyboardShouldPersistTaps="handled">
      <View style={styles.banner}>
        {cover && <Image source={{ uri: cover }} style={StyleSheet.absoluteFill} blurRadius={20} resizeMode="cover" />}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(25,26,28,0.7)' }]} />
        <Cover path={title.cover_url} style={styles.cover} />
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={s.h1}>{title.name}</Text>
          {title.author ? <Text style={s.muted}>{title.author}</Text> : null}
          {SOURCE[title.source?.split(':')[0]] ? <Text style={s.muted}>Nguồn: {SOURCE[title.source.split(':')[0]]}</Text> : null}
          <TypeBadge type={title.type} />
          <StarRating value={average(comments)} size={15} />
          <Text style={s.muted}>{title.views} lượt xem · {comments.length} bình luận</Text>
        </View>
      </View>

      <View style={s.content}>
        {chapters.length > 0 && (
          <Pressable style={s.btn} onPress={() => read(chapters[0].id)}>
            <Text style={s.btnText}>Đọc từ đầu</Text>
          </Pressable>
        )}

        {title.description ? (
          <Pressable onPress={() => setExpanded(!expanded)}>
            <Text style={s.text} numberOfLines={expanded ? undefined : 4}>{title.description}</Text>
            <Text style={{ color: colors.accent, marginTop: 4 }}>{expanded ? 'Thu gọn' : 'Xem thêm'}</Text>
          </Pressable>
        ) : null}

        <Text style={s.h2}>Chương ({chapters.length})</Text>
        {chapters.length === 0 && <Text style={s.muted}>Chưa có chương</Text>}
        {chapters.map((ch) => (
          <Pressable key={ch.id} style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]} onPress={() => read(ch.id)}>
            <Text style={s.text} numberOfLines={1}>Chương {ch.number}{ch.name === `Chương ${ch.number}` ? '' : `: ${ch.name}`}</Text>
          </Pressable>
        ))}

        <Text style={s.h2}>Bình luận ({comments.length})</Text>
        <CommentForm titleId={id} onPosted={loadComments} />
        {comments.length === 0 && <Text style={s.muted}>Chưa có bình luận nào.</Text>}
        {comments.map((c) => (
          <View key={c.id} style={styles.comment}>
            <View style={styles.avatar}><Text style={s.btnText}>{c.name[0].toUpperCase()}</Text></View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[s.text, { fontWeight: '700' }]}>{c.name}</Text>
              <StarRating value={c.rating} />
              <Text style={s.muted}>{new Date(c.created_at).toLocaleString('vi-VN')}</Text>
              <Text style={s.text}>{c.content}</Text>
            </View>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', gap: 14, padding: 16, overflow: 'hidden' },
  cover: { width: 110 },
  row: { backgroundColor: colors.surface, borderRadius: 6, paddingVertical: 10, paddingHorizontal: 12 },
  comment: { flexDirection: 'row', gap: 10, backgroundColor: colors.surface, borderRadius: 8, padding: 12 },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
});
