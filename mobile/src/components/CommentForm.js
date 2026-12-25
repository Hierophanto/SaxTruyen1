import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import { colors, s } from '../theme';
import StarRating from './StarRating';

// path: where to post (a series or a chapter). rating: the series stars to start from (the user's own
// rating); leave it out for chapter comments, which have no stars.
export default function CommentForm({ path, rating, onPosted }) {
  const withStars = rating !== undefined;
  const navigation = useNavigation();
  const { user, token, expire } = useAuth();
  // null = not edited yet: fall back to the logged-in user's details (they may log in after mount).
  const [name, setName] = useState(null);
  const [email, setEmail] = useState(null);
  const [content, setContent] = useState('');
  const [picked, setPicked] = useState(null); // null = follow the user's current rating
  const stars = picked ?? rating;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!user) {
    return (
      <View style={{ gap: 8 }}>
        {error ? <Text style={s.error}>{error}</Text> : null}
        <Pressable style={s.btn} onPress={() => { setError(''); navigation.navigate('Login'); }}>
          <Text style={s.btnText}>Đăng nhập để bình luận</Text>
        </Pressable>
      </View>
    );
  }

  const nameVal = name ?? user.username;
  const emailVal = email ?? user.email;

  async function submit() {
    if (!nameVal.trim() || !emailVal.trim() || !content.trim()) return setError('Nhập đủ tên, email và nội dung');
    setBusy(true);
    setError('');
    try {
      const body = { name: nameVal.trim(), email: emailVal.trim(), content: content.trim() };
      await api(path, { method: 'POST', token, body: withStars ? { ...body, rating: stars } : body });
      setContent('');
      setPicked(null);
      onPosted();
    } catch (e) {
      if (e.status === 401) expire();
      setError(e.status === 401 ? 'Phiên đăng nhập đã hết, hãy đăng nhập lại' : e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={[s.card, { gap: 10 }]}>
      <TextInput style={s.input} value={nameVal} onChangeText={setName} maxLength={100} placeholder="Tên" placeholderTextColor={colors.muted} />
      <TextInput style={s.input} value={emailVal} onChangeText={setEmail} maxLength={100} placeholder="Email" placeholderTextColor={colors.muted}
        keyboardType="email-address" autoCapitalize="none" />
      <TextInput style={[s.input, { minHeight: 90, textAlignVertical: 'top' }]} value={content} onChangeText={setContent} maxLength={2000}
        multiline placeholder={withStars ? 'Bạn nghĩ gì về truyện này?' : 'Bạn nghĩ gì về chương này?'} placeholderTextColor={colors.muted} />
      {withStars && <StarRating value={stars} onChange={setPicked} />}
      {error ? <Text style={s.error}>{error}</Text> : null}
      <Pressable style={({ pressed }) => [s.btn, (busy || pressed) && { opacity: 0.7 }]} onPress={submit} disabled={busy}>
        <Text style={s.btnText}>{busy ? 'Đang gửi...' : 'Gửi bình luận'}</Text>
      </Pressable>
    </View>
  );
}

// Comment rows for a series (with the writer's stars) or a chapter (no stars).
export function CommentList({ comments }) {
  if (comments.length === 0) return <Text style={s.muted}>Chưa có bình luận nào.</Text>;
  return comments.map((c) => (
    <View key={c.id} style={styles.comment}>
      <View style={styles.avatar}><Text style={s.btnText}>{c.name[0].toUpperCase()}</Text></View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[s.text, { fontWeight: '700' }]}>{c.name}</Text>
        {typeof c.rating === 'number' && <StarRating value={c.rating} />}
        <Text style={s.muted}>{new Date(c.created_at).toLocaleString('vi-VN')}</Text>
        <Text style={s.text}>{c.content}</Text>
      </View>
    </View>
  ));
}

const styles = StyleSheet.create({
  comment: { flexDirection: 'row', gap: 10, backgroundColor: colors.surface, borderRadius: 8, padding: 12 },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
});
