// T-326 thư viện cho eval đối kháng: nạp harness eval/T-315/check.cjs (không chạy phần main), xuất helper để adv-* dùng lại.
const fs = require('fs'), path = require('path'), Module = require('module');
const file = path.join(__dirname, '../T-315/check.cjs');
let src = fs.readFileSync(file, 'utf8');
const cut = src.indexOf('\n(async () => {\n  const n = arg(\'--only\'');
if (cut < 0) throw new Error('lib-adv: không tìm thấy main của check.cjs');
src = src.slice(0, cut) + `\nmodule.exports = { open, wait, paywall, closeBtn, openChat, closeChat, openConv, newConv, goHash, chatShown, reBtn, doubleTap, stored, expectGone, holdTwo, uiLogout, dismiss, send, startOld, thread, expectUnanswered, must, Fail, pw, REPO, HTML, JSX, AUTH_HTML, AUTH_JSX, Q, Q2, QN, OLD, OTHER, UN, RE, startViteDev };\n`;
const m = new Module(file, module); m.filename = file; m.paths = Module._nodeModulePaths(path.dirname(file));
m._compile(src, file);
const L = m.exports;
// Chạy một ca: dựng vite + chromium, gọi fn(nh), in PASS/FAIL.
L.run = async (name, fn) => {
  const dev = await L.startViteDev({ repo: L.REPO, files: { '__t315.html': L.HTML, '__t315.jsx': L.JSX, '__t315a.html': L.AUTH_HTML, '__t315a.jsx': L.AUTH_JSX } }).catch((e) => { console.log('FAIL không dựng được vite: ' + e.message); process.exit(2); });
  const browser = await L.pw().chromium.launch();
  let rc = 0;
  try { await fn(async (o) => L.open(browser, dev.url, o)); console.log('PASS ' + name); }
  catch (e) { rc = 1; console.log(`FAIL ${name} ` + (e instanceof L.Fail ? e.message : 'lỗi khi thao tác: ' + String(e.message).split('\n').slice(0, 3).join(' '))); }
  finally { await browser.close(); await dev.stop(); }
  process.exit(rc);
};
module.exports = L;
