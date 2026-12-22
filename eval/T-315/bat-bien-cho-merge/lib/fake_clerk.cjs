// Clerk giả (chép từ eval/T-287/lib.cjs để việc này tự đứng được): đăng xuất kiểu spa / clerk5, expire(), BroadcastChannel giữa các tab.
const FAKE_CLERK = `
const R = window.__React, KEY = '__fc';
const cfg = window.__fcCfg || {};
const load = () => { try { return JSON.parse(sessionStorage.getItem(KEY) || '{}'); } catch { return {}; } };
const state = Object.assign({ signedIn: !!cfg.startUser, userId: cfg.startUser || null, signOutCalls: 0, failOnce: !!cfg.failOnce, signedOutAt: 0, atSignOut: null }, load());
state.loading = false; // chỉ trong bộ nhớ
const save = () => { const { loading, ...rest } = state; sessionStorage.setItem(KEY, JSON.stringify(rest)); };
save();
const bc = new BroadcastChannel('fakeclerk');
const listeners = new Set();
const emit = () => { save(); listeners.forEach((f) => f()); };
const users = {};
const userObj = (id) => users[id] || (users[id] = { id, fullName: 'Người dùng ' + id, primaryEmailAddress: { emailAddress: id + '@example.invalid' } });
const goOut = () => { state.signedIn = false; state.userId = null; state.signedOutAt = Date.now(); emit(); };
bc.onmessage = (e) => { if (e.data === 'signout' && state.signedIn) goOut(); };
const dump = (st) => { const o = {}; for (let i = 0; i < st.length; i++) { const k = st.key(i); if (k !== KEY) o[k] = st.getItem(k); } return o; };
window.__fakeClerk = {
  get signedIn() { return state.signedIn; }, get signOutCalls() { return state.signOutCalls; }, get signedOutAt() { return state.signedOutAt; }, get atSignOut() { return state.atSignOut; },
  expire() { goOut(); }, // phiên hết hạn / thu hồi từ nơi khác: đăng xuất không qua nút, không qua signOut, không báo tab khác
  signIn(id) { state.signedIn = true; state.userId = id; emit(); },
};
// Ba kiểu signOut:
//  spa     : đổi trạng thái tại chỗ (phát "chưa đăng nhập"), promise kết thúc.
//  reload  : phát "chưa đăng nhập" rồi tải lại trang sau 40ms, promise không kết thúc.
//  clerk5  : đúng Clerk 5 (clerk-js 5.128.3): xoá phiên, trạng thái ĐANG TẢI (isLoaded=false, SignedIn/SignedOut đều null), điều hướng cứng, KHÔNG BAO GIỜ phát "chưa đăng nhập" ở trang này; trang mới khởi động ở trạng thái chưa đăng nhập.
const snap = () => (state.loading ? 'loading' : state.signedIn ? 'in:' + state.userId : 'out');
const sub = (f) => { listeners.add(f); return () => listeners.delete(f); };
const useS = () => R.useSyncExternalStore(sub, snap);
export function ClerkProvider({ children }) { return R.createElement(R.Fragment, null, children); }
export function SignedIn({ children }) { return useS().startsWith('in:') ? R.createElement(R.Fragment, null, children) : null; }
export function SignedOut({ children }) { return useS() === 'out' ? R.createElement(R.Fragment, null, children) : null; }
export function SignUp() { return R.createElement('div', { 'data-testid': 'fake-signup' }, 'Hộp đăng ký (giả)'); }
export function SignIn() { return R.createElement('div', { 'data-testid': 'fake-signin' }, 'Hộp đăng nhập (giả)'); }
export function useAuth() { const s = useS(); return { isLoaded: s !== 'loading', isSignedIn: s.startsWith('in:'), getToken: async () => (state.signedIn ? 'clerk_' + state.userId : null) }; }
export function useUser() { const s = useS(); return { isLoaded: s !== 'loading', isSignedIn: s.startsWith('in:'), user: s.startsWith('in:') ? userObj(state.userId) : null }; }
export function useClerk() {
  return { signOut: async () => {
    state.signOutCalls++; state.atSignOut = { ls: dump(localStorage), ss: dump(sessionStorage), at: Date.now() }; save();
    if (state.failOnce) { state.failOnce = false; save(); throw new Error('clerk signOut failed'); }
    if (cfg.mode === 'clerk5') {
      state.signedIn = false; state.userId = null; state.signedOutAt = Date.now(); state.loading = true; emit();
      bc.postMessage('signout'); setTimeout(() => location.assign(location.pathname + location.search), 40); return new Promise(() => {});
    }
    goOut(); bc.postMessage('signout');
    if (cfg.mode === 'reload') { setTimeout(() => location.reload(), 40); return new Promise(() => {}); }
  } };
}
export default {};
`;
module.exports = FAKE_CLERK;
