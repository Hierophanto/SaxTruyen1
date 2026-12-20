import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import { colors, s } from '../theme';
import StarRating from './StarRating';

export default function CommentForm({ titleId, onPosted }) {
  const navigation = useNavigation();
  const { user, token, expire } = useAuth();
  // null = not edited yet: fall back to the logged-in user's details (they may log in after mount).
  const [name, setName] = useState(null);
  const [email, setEmail] = useState(null);
  const [content, setContent] = useState('');
  const [rating, setRating] = useState(5);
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
      await api(`/api/titles/${titleId}/comments`, {
        method: 'POST', token, body: { name: nameVal.trim(), email: emailVal.trim(), content: content.trim(), rating },
      });
      setContent('');
      setRating(5);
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
        multiline placeholder="Bạn nghĩ gì về truyện này?" placeholderTextColor={colors.muted} />
      <StarRating value={rating} onChange={setRating} />
      {error ? <Text style={s.error}>{error}</Text> : null}
      <Pressable style={({ pressed }) => [s.btn, (busy || pressed) && { opacity: 0.7 }]} onPress={submit} disabled={busy}>
        <Text style={s.btnText}>{busy ? 'Đang gửi...' : 'Gửi bình luận'}</Text>
      </Pressable>
    </View>
  );
}
