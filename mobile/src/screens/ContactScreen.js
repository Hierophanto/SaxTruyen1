import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { api } from '../api';
import { s } from '../theme';

export default function ContactScreen() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null); // { ok, text }

  async function submit() {
    if (!name.trim() || !email.trim() || !message.trim()) return setStatus({ ok: false, text: 'Nhập đủ họ tên, email và nội dung' });
    setBusy(true);
    setStatus(null);
    try {
      await api('/api/contact', { method: 'POST', body: { name: name.trim(), email: email.trim(), message: message.trim() } });
      setName('');
      setEmail('');
      setMessage('');
      setStatus({ ok: true, text: 'Cảm ơn bạn đã góp ý!' });
    } catch (e) {
      setStatus({ ok: false, text: e.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Text style={s.h1}>Liên hệ</Text>
        <Text style={s.text}>
          SaxTruyen là nơi đọc truyện tranh và truyện chữ trực tuyến miễn phí. Có góp ý hay báo lỗi? Gửi cho chúng tôi nhé.
        </Text>
        <View style={[s.card, { gap: 6 }]}>
          <Text style={s.text}>📧 lienhe@saxtruyen.local</Text>
          <Text style={s.text}>📞 0123 456 789</Text>
          <Text style={s.text}>📍 Hà Nội, Việt Nam</Text>
        </View>

        <View style={[s.card, { gap: 12 }]}>
          <View>
            <Text style={s.label}>Họ tên</Text>
            <TextInput style={s.input} value={name} onChangeText={setName} maxLength={100} />
          </View>
          <View>
            <Text style={s.label}>Email</Text>
            <TextInput style={s.input} value={email} onChangeText={setEmail} maxLength={100}
              keyboardType="email-address" autoCapitalize="none" autoCorrect={false} />
          </View>
          <View>
            <Text style={s.label}>Nội dung</Text>
            <TextInput style={[s.input, { minHeight: 110, textAlignVertical: 'top' }]} value={message} onChangeText={setMessage}
              maxLength={2000} multiline />
          </View>
          {status && <Text style={status.ok ? s.success : s.error}>{status.text}</Text>}
          <Pressable style={({ pressed }) => [s.btn, (busy || pressed) && { opacity: 0.7 }]} onPress={submit} disabled={busy}>
            <Text style={s.btnText}>{busy ? 'Đang gửi...' : 'Gửi'}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
