import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useAuth } from '../AuthContext';
import { colors, s } from '../theme';

export default function LoginScreen({ navigation }) {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    if (!username.trim() || !password) return setError('Nhập tên đăng nhập và mật khẩu');
    setBusy(true);
    setError('');
    try {
      await login(username.trim(), password);
      setPassword('');
      navigation.canGoBack() ? navigation.goBack() : navigation.navigate('HomeStack');
    } catch (e) {
      setError(e.status === 401 ? 'Sai tên đăng nhập hoặc mật khẩu' : e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[s.content, { paddingTop: 32 }]} keyboardShouldPersistTaps="handled">
        <Text style={[s.h1, { fontSize: 28 }]}>Sax<Text style={{ color: colors.accent }}>Truyen</Text></Text>
        <Text style={s.muted}>Đăng nhập để bình luận và đánh giá truyện.</Text>

        <View style={[s.card, { gap: 12, marginTop: 8 }]}>
          <View>
            <Text style={s.label}>Tên đăng nhập</Text>
            <TextInput style={s.input} value={username} onChangeText={setUsername} autoCapitalize="none"
              autoCorrect={false} placeholder="user" placeholderTextColor={colors.muted} />
          </View>
          <View>
            <Text style={s.label}>Mật khẩu</Text>
            <TextInput style={s.input} value={password} onChangeText={setPassword} secureTextEntry
              placeholder="••••••" placeholderTextColor={colors.muted} onSubmitEditing={submit} />
          </View>
          {error ? <Text style={s.error}>{error}</Text> : null}
          <Pressable style={({ pressed }) => [s.btn, (busy || pressed) && { opacity: 0.7 }]} onPress={submit} disabled={busy}>
            <Text style={s.btnText}>{busy ? 'Đang đăng nhập...' : 'Đăng nhập'}</Text>
          </Pressable>
        </View>
        <Text style={s.muted}>Tài khoản thử: user / user123 · Chưa có tài khoản? Đăng ký trên website.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
