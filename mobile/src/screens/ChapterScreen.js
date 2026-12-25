import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api, imageUrl } from '../api';
import { chapterPages, paragraphs } from '../lib/chapter';
import { colors, s } from '../theme';
import CommentForm, { CommentList } from '../components/CommentForm';

// Full-width page; height follows the image's real proportions once known.
function PageImage({ path }) {
  const uri = imageUrl(path);
  const [ratio, setRatio] = useState(800 / 1100);
  useEffect(() => {
    Image.getSize(uri, (w, h) => w && h && setRatio(w / h), () => {});
  }, [uri]);
  return <Image source={{ uri }} style={{ width: '100%', aspectRatio: ratio }} resizeMode="contain" />;
}

export default function ChapterScreen({ route, navigation }) {
  const { id } = route.params;
  const [chapter, setChapter] = useState(null);
  const [error, setError] = useState('');
  const [comments, setComments] = useState([]);
  const commentsPath = `/api/chapters/${id}/comments`;
  const loadComments = useCallback(() => api(commentsPath).then(setComments).catch(() => {}), [commentsPath]);
  useEffect(() => { loadComments(); }, [loadComments]);

  const load = useCallback(async () => {
    setError('');
    try {
      const ch = await api(`/api/chapters/${id}`);
      setChapter(ch);
      navigation.setOptions({
        headerTitle: () => (
          <View>
            <Text style={{ color: colors.text, fontSize: 16, fontWeight: '700' }} numberOfLines={1}>{ch.name}</Text>
            <Text style={s.muted} numberOfLines={1}>{ch.title_name}</Text>
          </View>
        ),
      });
    } catch (e) {
      setError(e.status === 404 ? 'Không tìm thấy chương' : e.message);
    }
  }, [id, navigation]);

  useEffect(() => { load(); }, [load]);

  if (!chapter) {
    return error ? (
      <View style={s.center}>
        <Text style={[s.error, { textAlign: 'center' }]}>{error}</Text>
        <Pressable style={s.btn} onPress={load}><Text style={s.btnText}>Thử lại</Text></Pressable>
      </View>
    ) : (
      <View style={s.center}><ActivityIndicator color={colors.accent} size="large" /></View>
    );
  }

  // replace, not navigate: Back from any chapter returns straight to the title.
  const go = (chapterId) => navigation.replace('Chapter', { id: chapterId });
  const footer = (
    <View style={styles.footer}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {chapter.prev_id && (
          <Pressable style={[s.btn, s.btnGhost, { flex: 1 }]} onPress={() => go(chapter.prev_id)}>
            <Text style={s.btnText}>‹ Chương trước</Text>
          </Pressable>
        )}
        {chapter.next_id && (
          <Pressable style={[s.btn, { flex: 1 }]} onPress={() => go(chapter.next_id)}>
            <Text style={s.btnText}>Chương sau ›</Text>
          </Pressable>
        )}
      </View>
      <Pressable style={[s.btn, s.btnGhost]} onPress={() => navigation.goBack()}>
        <Text style={s.btnText}>Về trang truyện</Text>
      </Pressable>
      <Text style={s.h2}>Bình luận chương ({comments.length})</Text>
      <CommentForm path={commentsPath} onPosted={loadComments} />
      <CommentList comments={comments} />
    </View>
  );

  if (chapter.type === 'comic') {
    return (
      <FlatList style={s.screen} data={chapterPages(chapter.content)} keyExtractor={(url, i) => i + url}
        renderItem={({ item }) => <PageImage path={item} />} ListFooterComponent={footer} />
    );
  }

  return (
    <ScrollView style={s.screen} contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 16 }}>
      {paragraphs(chapter.content).map((p, i) => <Text key={i} style={styles.para}>{p}</Text>)}
      {footer}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  para: { color: colors.text, fontSize: 17, lineHeight: 28, marginBottom: 14 },
  footer: { gap: 10, padding: 16 },
});
