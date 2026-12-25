import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api, imageUrl } from '../api';
import { colors, s } from '../theme';
import { Cover, TypeBadge } from '../components/TitleCard';
import StarRating from '../components/StarRating';
import CommentForm, { CommentList } from '../components/CommentForm';
import { useAuth } from '../AuthContext';

// Imported titles credit where they came from (MangaDex asks for credit wherever its chapters are read).
const SOURCE = { mangadex: 'MangaDex', gutenberg: 'Project Gutenberg' };

export default function TitleScreen({ route, navigation }) {
  const { id } = route.params;
  const [title, setTitle] = useState(null);
  const [comments, setComments] = useState([]);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState(false);
  const { user, token, expire } = useAuth();

  const commentsPath = `/api/titles/${id}/comments`;
  // Loaded on mount and again after login/logout, so "your rating" matches the account (each GET counts a view).
  const load = useCallback(async () => {
    setError('');
    try {
      const [t, c] = await Promise.all([api(`/api/titles/${id}`, { token }), api(`/api/titles/${id}/comments`)]);
      setTitle(t);
      setComments(c);
    } catch (e) {
      setError(e.status === 404 ? 'Không tìm thấy truyện' : e.message);
    }
  }, [id, token]);

  async function rate(stars) {
    try {
      const r = await api(`/api/titles/${id}/rating`, { method: 'PUT', token, body: { stars } });
      setTitle((t) => ({ ...t, ...r }));
      api(commentsPath).then(setComments).catch(() => {}); // your own comments show your current stars (no view counted)
    } catch (e) {
      if (e.status === 401) expire();
    }
  }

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
          <StarRating value={title.avg_rating} size={15} />
          <Text style={s.muted}>{title.rating_count} đánh giá · {title.views} lượt xem · {comments.length} bình luận</Text>
        </View>
      </View>

      <View style={s.content}>
        <View style={{ gap: 6 }}>
          <Text style={s.muted}>Đánh giá của bạn</Text>
          {user ? <StarRating value={title.my_rating ?? 0} onChange={rate} /> : (
            <Pressable style={[s.btn, s.btnGhost]} onPress={() => navigation.navigate('Login')}>
              <Text style={s.btnText}>Đăng nhập để đánh giá</Text>
            </Pressable>
          )}
        </View>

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
        {/* A series comment also sets the user's rating: reload the title too. */}
        <CommentForm path={commentsPath} rating={title.my_rating ?? 5} onPosted={load} />
        <CommentList comments={comments} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', gap: 14, padding: 16, overflow: 'hidden' },
  cover: { width: 110 },
  row: { backgroundColor: colors.surface, borderRadius: 6, paddingVertical: 10, paddingHorizontal: 12 },
});
