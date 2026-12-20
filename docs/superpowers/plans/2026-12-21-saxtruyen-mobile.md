# SaxTruyen Mobile App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the SaxTruyen mobile app (Expo + React Native) that uses the existing Express API. Screens: Home, Login, Title (content, with comments and ratings), Chapter reader, and Contact.

**Architecture:** A Drawer navigator (Trang chủ, Liên hệ, Đăng nhập/Đăng xuất) wraps a Stack navigator (Home → Title → Chapter). The Login screen sits in the drawer. One `api()` wrapper talks to `BASE_URL` (the laptop's LAN IP) and sends the in-memory token as `Authorization: Bearer`. Auth state lives in a React context. Styling uses `StyleSheet.create` with the same dark theme and violet accent as the website.

**Tech Stack:** Expo SDK 58 (blank JS template), React Navigation 7 (`native`, `stack`, `drawer` and their required peers), and `node:test` for the pure modules.

**Spec:** `docs/superpowers/specs/2026-12-20-saxtruyen-design.md` (section "Mobile app"). The API is in `server/src/routes/`. The website plan `docs/superpowers/plans/2026-12-21-saxtruyen-web.md` defines the visual language this app mirrors.

## Global Constraints

- **Dependencies:** only what `create-expo-app --template blank` brings, plus `@react-navigation/native`, `@react-navigation/stack`, `@react-navigation/drawer` and their peers (`react-native-gesture-handler`, `react-native-reanimated`, `react-native-screens`, `react-native-safe-area-context`, and `react-native-worklets` if Reanimated asks for it). Install them all with `npx expo install` so the versions match SDK 58. **No** AsyncStorage, axios, SVG, UI kit or icon libraries.
- **Images are PNG/JPG only.** React Native's `<Image>` can't render SVG, and an SVG library is forbidden. Task 1 converts the seed placeholders to PNG.
- **Server address:** `BASE_URL` lives in `mobile/src/api.js` and defaults to `http://192.168.110.178:3000`, the laptop's current Wi-Fi IP. It's the single value to change before a demo. The phone and the laptop must be on the same Wi-Fi, and the Windows firewall must allow Node on private networks.
- **Login:** the token lives in memory only, so it's lost when the app restarts. That's the spec's decision.
- **Theme:** the same colours as the website: bg `#191a1c`, surface `#2c2c2c`, surface-2 `#3a3a3a`, text `#e6e6e6`, muted `#a0a0a0`, accent `#8b5cf6`, danger `#e5484d`, success `#30a46c`, stars `#f5b301`. The UI text is Vietnamese.
- **Error messages:**
  - a 401 on login shows "Sai tên đăng nhập hoặc mật khẩu"
  - a 401 on a comment logs the user out and shows "Phiên đăng nhập đã hết, hãy đăng nhập lại"
  - a network failure shows "Không kết nối được máy chủ ({BASE_URL})"
- **Course techniques used:**
  - Stack + Drawer navigation
  - `navigation.navigate`, `replace` and `goBack`
  - `headerRight`
  - the screen `focus` listener
  - `StyleSheet.create` with style arrays
  - `FlatList`
  - `Animated.timing` with `useNativeDriver: true`
- **Testing:** the pure modules in `src/lib/` and `src/api.js` get `node:test` tests (`npm test`). The screens are verified with `npx expo export --platform android`, which must bundle without errors, plus a manual check in Expo Go on the phone.

## Review Focus

1. **Phone can't reach the server** (wrong IP, firewall, different Wi-Fi): Home shows the network error with `BASE_URL` and a "Thử lại" button, never an endless spinner. Pinned by the `api` network-failure test in Task 2 and the Home error state in Task 4.
2. **Image URLs:** relative paths (`/images/cover-1.png`) get the `BASE_URL` prefix, absolute `http(s)://` URLs pass through unchanged, and an empty `cover_url` shows a placeholder instead of an `<Image>` with an empty source. Pinned by the `imageUrl` test in Task 2.
3. **Comic page heights:** comic pages must not render at height 0 or stretch. Each page gets its aspect ratio from `Image.getSize`, falling back to 800/1100. Checked manually in Task 6.
4. **Session lost while commenting** (server reseeded, or a 401): the comment form tells the user to log in again and the drawer flips to "Đăng nhập". Checked manually in Task 5.
5. **Rapid prev/next in the reader** must not grow the back stack. `navigation.replace` is used, and Android back from any chapter returns to its Title. Checked manually in Task 6.

---

## File map

```
server/public/images/*.png      (Task 1: converted from the .svg placeholders)
server/src/seed.js              (Task 1: .svg -> .png paths)
server/test/seed.test.js        (Task 1: static image check -> .png)
mobile/
  App.js                       NavigationContainer + AuthProvider + Drawer(Home stack, Contact, Login)
  app.json                     name "SaxTruyen", dark UI, bg #191a1c
  package.json                 + "test": "node --test src/lib/*.test.js src/api.test.js"
  src/
    api.js                     BASE_URL, api(), imageUrl()
    api.test.js
    theme.js                   colors + shared styles (screen, card, button, input, error)
    AuthContext.js             AuthProvider, useAuth()
    lib/chapter.js, lib/search.js        copied from web/src/lib (+ their tests)
    components/TitleCard.js    animated fade-in card
    components/StarRating.js   display + Pressable input
    components/CommentForm.js
    screens/HomeScreen.js  TitleScreen.js  ChapterScreen.js  LoginScreen.js  ContactScreen.js
```

Ruling: `chapter.js` and `search.js` are **copied** from `web/src/lib`, not shared. Importing outside `mobile/` would need a custom Metro `watchFolders` config. The files are 5–7 lines each.

---

### Task 1: PNG placeholder images on the server

**Files:**
- Create: `server/public/images/cover-1..6.png` and `page-1..3.png`
- Modify: `server/src/seed.js` (the `.svg` → `.png` paths), `server/test/seed.test.js`

- [ ] **Step 1: Branch.** Run `git checkout -b mobile` from `web`. In `seed.test.js`, change the static check to `/images/cover-1.png`.
- [ ] **Step 2: Run.** `cd server && npm test`. Expected: FAIL (the cover-1.png request returns 404).
- [ ] **Step 3: Convert the images.** Render each SVG to PNG at its native size with headless Chrome: `chrome --headless=new --screenshot=<out.png> --window-size=300,420 file:///<abs>/cover-N.svg` for covers, and `800,1100` for pages. Delete the `.svg` files, update the `seed.js` paths to `.png`, and run `npm run seed`.
- [ ] **Step 4: Run.** `npm test`. Expected: PASS, 30/30. Then check `cd ../web && npm test && npm run build`: the website shows PNG covers, with no code change needed.
- [ ] **Step 5: Commit.** `git add -A && git commit -m "chore(server): PNG placeholder images (React Native can't render SVG)"`

---

### Task 2: Expo scaffold, navigation skeleton, api and lib modules

**Files:** create `mobile/` (template), plus `src/api.js`, `src/api.test.js`, `src/lib/*` (copied together with their tests) and `src/theme.js`. Modify `App.js` and `app.json`.

**Interfaces (produced, used by every later task):**
- `BASE_URL: string`
- `imageUrl(path: string): string | null`. It returns `null` for an empty value, passes `http(s)://` through unchanged, and otherwise returns `BASE_URL + path`.
- `api(path, { method = 'GET', body, token } = {}): Promise<any>`
  - It behaves the same as the website's `api`: JSON in and out, `null` on 204, and on error it throws `Error` with `.status`.
  - It also sends `Authorization: Bearer ${token}` when `token` is given.
  - A network failure throws status 0 with the message `Không kết nối được máy chủ (${BASE_URL})`.
- `theme.js` exports `colors` (Global Constraints) and `s`, a `StyleSheet` with `screen`, `card`, `btn`, `btnText`, `btnGhost`, `input`, `label`, `error`, `success`, `muted` and `h1`.
- Navigation names:
  - the Drawer has the screens `HomeStack`, `Contact` and `Login`
  - the Stack has `Home`, `Title` (params `{ id, name }`) and `Chapter` (params `{ id }`)

- [ ] **Step 1: Scaffold.**
  - From the repo root, run `npx create-expo-app@latest mobile --template blank`.
  - Then, in `mobile/`, run `npx expo install @react-navigation/native @react-navigation/stack @react-navigation/drawer react-native-gesture-handler react-native-reanimated react-native-screens react-native-safe-area-context`. If Reanimated's peer warning names it, also run `npx expo install react-native-worklets`.
  - Copy `web/src/lib/{chapter,search}.js` and their tests into `mobile/src/lib/`.
  - Add the `test` script.
  - In `app.json`, set `name: "SaxTruyen"`, `userInterfaceStyle: "dark"`, `backgroundColor`/`splash.backgroundColor: "#191a1c"`.
  - Add `dist/` and `.expo-export/` to `mobile/.gitignore`.
- [ ] **Step 2: Write the failing tests** in `src/api.test.js`. Copy the website's `api.test.js` cases with the paths adjusted to `BASE_URL + path`, then add:

```js
test('sends bearer token when given', async () => { /* stub fetch; api('/api/auth/me', { token: 'abc' }) -> headers.Authorization === 'Bearer abc' */ });
test('network failure names the server', async () => { /* fetch rejects -> { status: 0, message: `Không kết nối được máy chủ (${BASE_URL})` } */ });
test('imageUrl', () => {
  assert.equal(imageUrl('/images/cover-1.png'), `${BASE_URL}/images/cover-1.png`);
  assert.equal(imageUrl('https://x.vn/a.png'), 'https://x.vn/a.png');
  assert.equal(imageUrl(''), null);
  assert.equal(imageUrl(null), null);
});
```

- [ ] **Step 3: Run.** `npm test`. Expected: the api tests FAIL (the module is missing); the copied lib tests PASS.
- [ ] **Step 4: Implement `api.js` and `theme.js`.** Then write the `App.js` skeleton:
  - `import 'react-native-gesture-handler'` goes first.
  - `NavigationContainer` uses a dark theme based on `DarkTheme`, with `colors.background` and `card` set to the theme values and `primary` set to the accent.
  - `createDrawerNavigator` has `backBehavior="history"`. Its `HomeStack` holds a `createStackNavigator` with Home, Title and Chapter. Contact and Login are drawer screens.
  - Each screen is a placeholder `<Text>` for now.
  - The stack header style is dark. The drawer header is hidden for `HomeStack` (the stack draws its own header). The Home stack header shows a ☰ `headerLeft` that calls `navigation.openDrawer()`.
- [ ] **Step 5: Verify.** Run `npm test`; expected: all pass. Then run `npx expo export --platform android --output-dir .expo-export`; expected: it exports with no bundling error.
- [ ] **Step 6: Commit.** `git add -A && git commit -m "feat(mobile): Expo scaffold, drawer+stack navigation, api/imageUrl, theme"`

---

### Task 3: Auth (context, Login screen, drawer content, headerRight)

**Files:** create `src/AuthContext.js` and `src/screens/LoginScreen.js`, and modify `App.js`.

**Interfaces:**
- `AuthProvider({ children })` and `useAuth(): { user, token, login(username, password): Promise<void>, logout(): Promise<void>, expire(): void }`
  - `login` calls `/api/auth/login` and stores `{ user, token }`. On failure it throws the api error.
  - `logout` POSTs `/api/auth/logout` with the token, ignores errors, and clears the state.
  - `expire()` clears the state without calling the server (used after a 401).

- [ ] **Step 1: LoginScreen.**
  - Username and password `TextInput`s (`autoCapitalize="none"`, `secureTextEntry` for the password), a "Đăng nhập" button with a loading state, and an error line.
  - On success: `navigation.goBack()`, which returns to wherever the user came from (drawer `backBehavior="history"`).
  - A hint line "Tài khoản thử: user / user123".
- [ ] **Step 2: Custom drawer content** (`drawerContent`).
  - A header showing "Sax**Truyen**" and, when logged in, an avatar letter, the username and the role.
  - `DrawerItemList` for Trang chủ and Liên hệ.
  - When logged out, an item "Đăng nhập" that navigates to Login. When logged in, "Đăng xuất" calls `logout()`.
  - The Login drawer screen is hidden from the item list (`drawerItemStyle: { display: 'none' }`).
- [ ] **Step 3: Home `headerRight`.** It shows the username (tapping it opens the drawer) when logged in, or a "Đăng nhập" button that navigates to Login when logged out.
- [ ] **Step 4: Verify.** `npx expo export --platform android` → no error. On the phone: log in as `user/user123`, and the drawer and header show `user`. Log out, and they're back to "Đăng nhập". A wrong password shows the Vietnamese error.
- [ ] **Step 5: Commit.** `git add -A && git commit -m "feat(mobile): auth context, login screen, drawer content, header user button"`

---

### Task 4: Home screen

**Files:** create `src/screens/HomeScreen.js` and `src/components/{TitleCard,StarRating}.js`.

**Interfaces:**
- `<StarRating value={number|null} size?={number} />` is the display mode: ★ characters plus the number, or "Chưa có đánh giá".
- `<StarRating value={n} onChange={fn} />` is the input mode: 5 `Pressable` stars with `accessibilityLabel="{n} sao"`.
- `<TitleCard title={t} onPress={fn} />` shows the cover (`imageUrl`, or a 📚 placeholder), a type badge, a 2-line name (`numberOfLines={2}`) and the stars. It fades in on mount with `Animated.timing(opacity, { toValue: 1, duration: 300, useNativeDriver: true })`.

- [ ] **Step 1: HomeScreen.**
  - It loads `/api/titles` on the navigation `focus` event (so it refreshes when you return). `RefreshControl` provides pull-to-refresh.
  - A search `TextInput` ("Tìm truyện...") and three filter chips (Tất cả / Truyện tranh / Truyện chữ) drive `filterTitles(titles, search, type)`.
  - The results show in a `FlatList` with `numColumns={2}` and `keyExtractor` set to the id. Tapping a card navigates to `Title` with `{ id, name }`.
  - An empty result shows "Không tìm thấy truyện".
  - On error it shows the error text plus a "Thử lại" button, with no spinner.
- [ ] **Step 2: Verify.** `npx expo export --platform android` → no error. On the phone:
  - the grid of 6 titles with covers
  - "meo" filters to Mèo Con
  - the chips filter by type
  - pull-to-refresh works
  - with the server stopped, the error and Thử lại appear, and after restarting the server Thử lại loads
- [ ] **Step 3: Commit.** `git add -A && git commit -m "feat(mobile): home screen with search, type filter, animated cards"`

---

### Task 5: Title screen with comments and rating

**Files:** create `src/screens/TitleScreen.js` and `src/components/CommentForm.js`.

**Interfaces:**
- Consumes: `useAuth`, `api`, `imageUrl`, `StarRating`
- `<CommentForm titleId={number} onPosted={fn} />` uses `useAuth()` itself:
  - Logged out, it renders a "Đăng nhập để bình luận" button that navigates to `Login`.
  - Logged in, it renders name and email (pre-filled from the user, editable), a multiline content field (`maxLength` 2000), a `StarRating` input (default 5) and "Gửi bình luận".
  - On 201 it clears the content and calls `onPosted`.
  - On 401 it calls `expire()` and shows the session-expired message. On other errors it shows `err.message`.

- [ ] **Step 1: TitleScreen.** The header title is `route.params.name`. On mount it loads `/api/titles/{id}` and `/api/titles/{id}/comments`, then renders a `ScrollView` with:
  - **Banner:** the cover as a background `<Image blurRadius={20}>` (absolute fill) with a dark overlay. On top: the sharp cover, the name, the author, a type badge, the stars (the average computed from the comments, as on the website), 👁 views and 💬 count.
  - **"Đọc từ đầu"** navigates to `Chapter` with the first chapter's id. It's hidden when there are no chapters.
  - **Description:** 4 lines, with a "Xem thêm" toggle.
  - **"Chương ({n})":** rows that navigate to `Chapter`, or "Chưa có chương".
  - **"Bình luận ({n})":** a `CommentForm` and then the comments (avatar letter, name, stars, `toLocaleString('vi-VN')` date, content).
  - **Errors:** a 404 shows "Không tìm thấy truyện". Other errors show the message and "Thử lại".
- [ ] **Step 2: Verify.** `npx expo export --platform android` → no error. On the phone:
  - Logged out, the comment area shows the login button. Tap it, log in, and you're back on the title.
  - Post "Truyện hay quá 😀" with 4 stars: it appears at the top, and the count and average update.
  - It also shows on the website's title page.
  - Re-seed the server (`npm run seed`) and post again: you get the session-expired message, and the drawer shows Đăng nhập.
- [ ] **Step 3: Commit.** `git add -A && git commit -m "feat(mobile): title screen with blurred banner, chapters, comments and rating"`

---

### Task 6: Chapter reader

**Files:** create `src/screens/ChapterScreen.js`.

- [ ] **Step 1: ChapterScreen.**
  - It loads `/api/chapters/{id}` and sets the header title to `name`, with `title_name` shown smaller via `headerTitle`.
  - **Comic:** a `FlatList` over `chapterPages(content)`. Each item is a `PageImage` (in the same file) that takes the full screen width and sets its `aspectRatio` from `Image.getSize(url)`, falling back to `800/1100`. Pages have no gaps.
  - **Book:** a `ScrollView` of `paragraphs(content)` as `<Text>`, at font size 17 and line height 28, with horizontal padding.
  - **Footer** (`ListFooterComponent`, or the end of the ScrollView): "‹ Chương trước" and "Chương sau ›" buttons, shown only when `prev_id`/`next_id` aren't null, using `navigation.replace('Chapter', { id })`. Plus "Về trang truyện", which runs `navigation.goBack()`.
- [ ] **Step 2: Verify.** `npx expo export --platform android` → no error. On the phone:
  - Comic chapter 1 shows 3 full-width pages with correct proportions.
  - Tapping next twice, then Android back, returns to the Title, not to the previous chapters.
  - A book chapter shows readable paragraphs.
- [ ] **Step 3: Commit.** `git add -A && git commit -m "feat(mobile): chapter reader (comic pages, book text, prev/next)"`

---

### Task 7: Contact screen, README, demo pass

**Files:** create `src/screens/ContactScreen.js`, and modify the `README.md` Mobile section.

- [ ] **Step 1: ContactScreen.**
  - Contact info (the same placeholders as the website: email, phone and address), plus a short intro.
  - A form with Họ tên, Email (`keyboardType="email-address"`, `autoCapitalize="none"`) and Nội dung (multiline, `maxLength` 2000) that POSTs `/api/contact`.
  - Success shows "Cảm ơn bạn đã góp ý!" and clears the form. On error it shows the message.
  - `KeyboardAvoidingView` (`behavior="padding"` on iOS) keeps the fields above the keyboard.
- [ ] **Step 2: README.** The Mobile section covers:
  - installing Expo Go
  - setting `BASE_URL` in `mobile/src/api.js` to the IP shown by `ipconfig` (Wi-Fi IPv4)
  - running `npx expo start` and scanning the QR code
  - if the phone can't connect: allow Node.js through Windows Defender Firewall (Private), keep both devices on the same Wi-Fi, and use a phone hotspot if the school Wi-Fi isolates clients
- [ ] **Step 3: Demo pass on the phone.** Walk through the rubric:
  - API communication
  - Home
  - Login
  - content screen with comment and rating
  - Contact form; the message shows in the website's admin panel

  Write down any failure, fix it, and re-run `npm test` and the export.
- [ ] **Step 4: Commit.** `git add -A && git commit -m "feat(mobile): contact screen; README mobile setup"`
