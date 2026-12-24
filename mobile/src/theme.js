import { StyleSheet } from 'react-native';

// Same palette as the website (web/src/styles.css).
export const colors = {
  bg: '#191a1c',
  surface: '#2c2c2c',
  surface2: '#3a3a3a',
  text: '#e6e6e6',
  muted: '#a0a0a0',
  accent: '#f97316',
  book: '#0ea5a4',
  danger: '#e5484d',
  success: '#30a46c',
  star: '#f5b301',
};

export const TYPE_LABEL = { comic: 'Truyện tranh', book: 'Truyện chữ' };

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 12 },
  h1: { color: colors.text, fontSize: 22, fontWeight: '800' },
  h2: { color: colors.text, fontSize: 17, fontWeight: '700', marginTop: 8 },
  text: { color: colors.text, fontSize: 15, lineHeight: 22 },
  muted: { color: colors.muted, fontSize: 13 },
  card: { backgroundColor: colors.surface, borderRadius: 10, padding: 14 },
  label: { color: colors.text, fontSize: 13, fontWeight: '600', marginBottom: 4 },
  input: {
    backgroundColor: colors.bg,
    borderColor: colors.surface2,
    borderWidth: 1,
    borderRadius: 6,
    color: colors.text,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  btn: { backgroundColor: colors.accent, borderRadius: 6, paddingVertical: 11, paddingHorizontal: 16, alignItems: 'center' },
  btnGhost: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.surface2 },
  btnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  error: { color: colors.danger, fontSize: 14 },
  success: { color: colors.success, fontSize: 14 },
  badge: { alignSelf: 'flex-start', backgroundColor: colors.accent, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 1 },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12, backgroundColor: colors.bg },
});
