import 'react-native-gesture-handler';
import { StatusBar } from 'expo-status-bar';
import { Pressable, Text } from 'react-native';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { createDrawerNavigator } from '@react-navigation/drawer';
import { createStackNavigator } from '@react-navigation/stack';
import { colors } from './src/theme';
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

// Home → Title → Chapter. The stack draws its own header; the drawer's is hidden for it.
function HomeStack() {
  return (
    <Stack.Navigator screenOptions={header}>
      <Stack.Screen name="Home" component={HomeScreen}
        options={({ navigation }) => ({ title: 'SaxTruyen', headerLeft: () => <MenuButton navigation={navigation} /> })} />
      <Stack.Screen name="Title" component={TitleScreen} options={({ route }) => ({ title: route.params?.name ?? 'Truyện' })} />
      <Stack.Screen name="Chapter" component={ChapterScreen} options={{ title: 'Đọc truyện' }} />
    </Stack.Navigator>
  );
}

export default function App() {
  return (
    <NavigationContainer theme={theme}>
      <StatusBar style="light" />
      <Drawer.Navigator backBehavior="history"
        screenOptions={{ ...header, drawerStyle: { backgroundColor: colors.surface }, drawerActiveTintColor: colors.accent, drawerInactiveTintColor: colors.text }}>
        <Drawer.Screen name="HomeStack" component={HomeStack} options={{ title: 'Trang chủ', headerShown: false }} />
        <Drawer.Screen name="Contact" component={ContactScreen} options={{ title: 'Liên hệ' }} />
        <Drawer.Screen name="Login" component={LoginScreen} options={{ title: 'Đăng nhập' }} />
      </Drawer.Navigator>
    </NavigationContainer>
  );
}
