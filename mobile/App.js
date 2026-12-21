import 'react-native-gesture-handler';
import { StatusBar } from 'expo-status-bar';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { createDrawerNavigator, DrawerContentScrollView, DrawerItem, DrawerItemList } from '@react-navigation/drawer';
import { createStackNavigator } from '@react-navigation/stack';
import { colors } from './src/theme';
import { AuthProvider, useAuth } from './src/AuthContext';
import HomeScreen from './src/screens/HomeScreen';
import TitleScreen from './src/screens/TitleScreen';
import ChapterScreen from './src/screens/ChapterScreen';
import LoginScreen from './src/screens/LoginScreen';
import ContactScreen from './src/screens/ContactScreen';

const Drawer = createDrawerNavigator();
const Stack = createStackNavigator();

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: colors.bg, card: colors.surface, primary: colors.accent, text: colors.text, border: colors.surface2 },
};

const header = {
  headerStyle: { backgroundColor: colors.surface },
  headerTintColor: colors.text,
  headerTitleStyle: { fontWeight: '700' },
};

function MenuButton({ navigation }) {
  return (
    <Pressable onPress={() => navigation.openDrawer()} hitSlop={12} style={{ paddingHorizontal: 16 }} accessibilityLabel="Mở menu">
      <Text style={{ color: colors.text, fontSize: 22 }}>☰</Text>
    </Pressable>
  );
}

function UserButton({ navigation }) {
  const { user } = useAuth();
  return user ? (
    <Pressable onPress={() => navigation.openDrawer()} style={styles.userBtn} accessibilityLabel="Tài khoản">
      <Text style={styles.avatar}>{user.username[0].toUpperCase()}</Text>
      <Text style={{ color: colors.text, fontWeight: '600', maxWidth: 90 }} numberOfLines={1}>{user.username}</Text>
    </Pressable>
  ) : (
    <Pressable onPress={() => navigation.navigate('Login')} style={[styles.userBtn, styles.loginBtn]}>
      <Text style={styles.loginText}>Đăng nhập</Text>
    </Pressable>
  );
}

function DrawerContent(props) {
  const { user, logout } = useAuth();
  return (
    <DrawerContentScrollView {...props}>
      <View style={styles.drawerHead}>
        <Text style={styles.logo}>Sax<Text style={{ color: colors.accent }}>Truyen</Text></Text>
        {user && (
          <View style={styles.drawerUser}>
            <Text style={styles.avatar}>{user.username[0].toUpperCase()}</Text>
            <View>
              <Text style={{ color: colors.text, fontWeight: '700' }}>{user.username}</Text>
              <Text style={{ color: colors.muted, fontSize: 12 }}>{user.role === 'admin' ? 'Quản trị viên' : 'Thành viên'}</Text>
            </View>
          </View>
        )}
      </View>
      <DrawerItemList {...props} />
      {user ? (
        <DrawerItem label="Đăng xuất" labelStyle={{ color: colors.danger }} onPress={() => { logout(); props.navigation.closeDrawer(); }} />
      ) : (
        <DrawerItem label="Đăng nhập" labelStyle={{ color: colors.accent }} onPress={() => props.navigation.navigate('Login')} />
      )}
    </DrawerContentScrollView>
  );
}

// Home → Title → Chapter. The stack draws its own header; the drawer's is hidden for it.
function HomeStack() {
  return (
    <Stack.Navigator screenOptions={header}>
      <Stack.Screen name="Home" component={HomeScreen}
        options={({ navigation }) => ({
          title: 'SaxTruyen',
          headerLeft: () => <MenuButton navigation={navigation} />,
          headerRight: () => <UserButton navigation={navigation} />,
        })} />
      <Stack.Screen name="Title" component={TitleScreen} options={({ route }) => ({ title: route.params?.name ?? 'Truyện' })} />
      <Stack.Screen name="Chapter" component={ChapterScreen} options={{ title: 'Đọc truyện' }} />
    </Stack.Navigator>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <NavigationContainer theme={theme}>
        <StatusBar style="light" />
        <Drawer.Navigator backBehavior="history" drawerContent={(props) => <DrawerContent {...props} />}
          screenOptions={{ ...header, drawerStyle: { backgroundColor: colors.surface }, drawerActiveTintColor: colors.accent, drawerInactiveTintColor: colors.text }}>
          <Drawer.Screen name="HomeStack" component={HomeStack} options={{ title: 'Trang chủ', headerShown: false }} />
          <Drawer.Screen name="Contact" component={ContactScreen} options={{ title: 'Liên hệ' }} />
          <Drawer.Screen name="Login" component={LoginScreen} options={{ title: 'Đăng nhập', drawerItemStyle: { display: 'none' } }} />
        </Drawer.Navigator>
      </NavigationContainer>
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  userBtn: { marginRight: 12, flexDirection: 'row', alignItems: 'center', gap: 6 },
  avatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.accent, color: '#fff', fontWeight: '800', textAlign: 'center', lineHeight: 32, overflow: 'hidden' },
  loginBtn: { backgroundColor: colors.accent, borderRadius: 6, paddingHorizontal: 12, paddingVertical: 6 },
  loginText: { color: '#fff', fontWeight: '700' },
  drawerHead: { paddingHorizontal: 16, paddingBottom: 16, marginBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.surface2, gap: 12 },
  logo: { color: colors.text, fontSize: 24, fontWeight: '800' },
  drawerUser: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
