// Phone apps only. Children use the apps, so the email form and every link that leaves the app
// ask a question for grown-ups first. Colouring, stories and games never ask.
import { readStudioLang } from '../services/studioLocale.js';

const TEXT = {
  en: ['Ask a grown-up', 'This part is for parents. Please answer to go on.', 'Your answer', 'Go on', 'Go back', 'Not quite. Try this one.'],
  my: ['လူကြီးကို ခေါ်ပေးပါ', 'ဤအပိုင်းသည် မိဘများအတွက် ဖြစ်သည်။ ရှေ့ဆက်ရန် ဖြေပေးပါ။', 'အဖြေ', 'ရှေ့ဆက်မည်', 'နောက်သို့', 'မမှန်သေးပါ။ ဒီတစ်ခု ဖြေကြည့်ပါ။'],
  zh: ['请找大人帮忙', '这部分是给家长的。请回答后继续。', '答案', '继续', '返回', '不对，请试试这一题。'],
  th: ['ขอให้ผู้ใหญ่ช่วย', 'ส่วนนี้สำหรับผู้ปกครอง โปรดตอบเพื่อไปต่อ', 'คำตอบ', 'ไปต่อ', 'กลับ', 'ยังไม่ถูก ลองข้อนี้'],
  ko: ['어른에게 부탁하세요', '부모님을 위한 부분입니다. 답을 입력하면 계속됩니다.', '답', '계속', '돌아가기', '틀렸어요. 이 문제를 풀어 보세요.'],
  ja: ['おとなの人をよんでね', 'ここは保護者向けです。答えると進めます。', '答え', '進む', 'もどる', 'ちがいます。次の問題をどうぞ。'],
};
const TRIES = 3;

export function newQuestion(random = Math.random) {
  const pick = (from, count) => from + Math.floor(random() * count);
  const a = pick(6, 4), b = pick(11, 5);
  return { text: `${a} × ${b}`, answer: a * b };
}

// Burmese and Thai keyboards can type their own digits.
export const isRight = (question, typed) => String(typed).trim()
  .replace(/[၀-၉]/g, (d) => d.charCodeAt(0) - 0x1040)
  .replace(/[๐-๙]/g, (d) => d.charCodeAt(0) - 0x0e50) === String(question.answer);

export const leavesTheApp = (href, origin) => {
  try {
    const url = new URL(href, origin);
    return ['mailto:', 'tel:', 'sms:'].includes(url.protocol) || (/^https?:$/.test(url.protocol) && url.origin !== new URL(origin).origin);
  } catch { return false; }
};

let waiting = null;
export function askGrownUp() {
  if (waiting) return waiting;
  const [title, note, label, ok, back, wrong] = TEXT[readStudioLang()] || TEXT.en;
  waiting = new Promise((resolve) => {
    const box = document.createElement('dialog');
    box.className = 'grown-up';
    box.setAttribute('aria-labelledby', 'grown-up-title');
    box.innerHTML = '<form><h2 id="grown-up-title"></h2><p class="grown-up-note"></p><label><strong></strong><input type="text" inputmode="numeric" autocomplete="off" maxlength="4" required></label><p class="grown-up-wrong" role="alert"></p><div><button type="button"></button><button type="submit"></button></div></form>';
    const get = (selector) => box.querySelector(selector);
    const input = get('input'), sum = get('strong'), form = get('form');
    const [backButton, okButton] = box.querySelectorAll('button');
    get('h2').textContent = title;
    get('.grown-up-note').textContent = note;
    input.setAttribute('aria-label', label);
    backButton.textContent = back;
    okButton.textContent = ok;
    let question, tries = 0;
    const next = () => { question = newQuestion(); sum.textContent = question.text + ' = ?'; input.value = ''; };
    const finish = (passed) => { waiting = null; box.remove(); resolve(passed); };
    next();
    backButton.onclick = () => finish(false);
    box.addEventListener('cancel', (event) => { event.preventDefault(); finish(false); });
    form.onsubmit = (event) => {
      event.preventDefault();
      if (isRight(question, input.value)) return finish(true);
      if (++tries >= TRIES) return finish(false);
      next();
      get('.grown-up-wrong').textContent = wrong;
      input.focus();
    };
    document.body.append(box);
    box.showModal();
  });
  return waiting;
}

export function guardOutsideLinks() {
  let passed = null;
  document.addEventListener('click', (event) => {
    const link = event.target.closest?.('a[href]');
    // A member's PDF is saved inside the app, so it does not ask.
    if (!link || link.hasAttribute('download') || !leavesTheApp(link.href, location.href)) return;
    if (passed === link) { passed = null; return; }
    event.preventDefault();
    event.stopImmediatePropagation();
    void askGrownUp().then((ok) => { if (ok) { passed = link; link.click(); passed = null; } });
  }, true);
}
