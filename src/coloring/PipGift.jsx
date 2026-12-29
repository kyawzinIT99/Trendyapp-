import { useEffect, useRef, useState } from 'react';
import { gifts, storyPath } from '../gift/offers.js';
import { FREE_BIRTHDAY_SCENES, FREE_PAINT_IDS, FREE_STORY_IDS } from '../services/clubAccess.js';
import { markGiftSeen, refreshGift, unseenGift } from '../services/welcomeGift.js';
import { PICTURES } from './catalog.js';
import { pictureCard } from './painted.js';

const TEXT = {
  en: ['A gift from Pip!', 'These are open for you now. They are yours to keep.', 'Stories', 'Pictures', 'Birthday backgrounds', 'Thank you, Pip!'],
  my: ['Pip ထံမှ လက်ဆောင်!', 'ဒါတွေကို အခု ဖွင့်ပေးထားပါတယ်။ အမြဲတမ်း သုံးနိုင်ပါတယ်။', 'ပုံပြင်', 'ဆေးခြယ်ပုံ', 'မွေးနေ့ နောက်ခံပုံ', 'ကျေးဇူးပါ Pip!'],
  zh: ['Pip 送你的礼物！', '这些现在都为你打开了，永远归你使用。', '故事', '图画', '生日背景', '谢谢你，Pip！'],
  th: ['ของขวัญจาก Pip!', 'เปิดให้ใช้ได้แล้ว และใช้ได้ตลอดไป', 'นิทาน', 'ภาพระบายสี', 'พื้นหลังวันเกิด', 'ขอบคุณนะ Pip!'],
  ko: ['Pip의 선물이에요!', '지금 모두 열렸어요. 계속 사용할 수 있어요.', '이야기', '그림', '생일 배경', '고마워, Pip!'],
  ja: ['Pipからのプレゼント！', 'いますぐ使えます。ずっと使えます。', 'おはなし', 'ぬりえ', '誕生日の背景', 'ありがとう、Pip！'],
};

// Only what this version of the app has, and only what was not free before.
function newItems() {
  const unseen = unseenGift();
  return {
    stories: gifts.filter((g) => unseen.stories.includes(g.id) && !FREE_STORY_IDS.has(g.id)),
    pictures: PICTURES.filter((p) => unseen.pictures.includes(p.artId) && !FREE_PAINT_IDS.has(p.artId)),
    backgrounds: unseen.backgrounds.filter((id) => !FREE_BIRTHDAY_SCENES.has(id)),
  };
}

export default function PipGift({ lang, onChange }) {
  const [items, setItems] = useState(newItems);
  const box = useRef(null);
  const [title, note, stories, pictures, backgrounds, thanks] = TEXT[lang] || TEXT.en;
  const counts = [['📖', stories, items.stories.length], ['🎨', pictures, items.pictures.length], ['🎂', backgrounds, items.backgrounds.length]]
    .filter(([, , count]) => count);
  const show = counts.length > 0;

  useEffect(() => {
    let active = true;
    void refreshGift().then((more) => {
      if (!more || !active) return;
      setItems(newItems());
      onChange();
    });
    return () => { active = false; };
  }, [onChange]);
  useEffect(() => {
    if (!show || box.current?.open) return;
    box.current?.showModal();
    // Without this, iPhone draws a box around the first picture.
    box.current?.querySelector('h2').focus();
  }, [show]);

  if (!show) return null;
  const close = () => {
    markGiftSeen();
    box.current?.close();
    setItems({ stories: [], pictures: [], backgrounds: [] });
  };
  return (
    <dialog ref={box} className="pip-gift" aria-labelledby="pip-gift-title" onCancel={(event) => { event.preventDefault(); close(); }}>
      <img className="pip-gift-pip" src="/pip.webp" alt="" width="112" height="112" />
      <h2 id="pip-gift-title" tabIndex={-1}>{title}</h2>
      <p>{note}</p>
      <div className="pip-gift-pictures">
        {items.stories.slice(0, 3).map((g) => (
          <a key={g.id} href={storyPath(g, lang === 'my' ? 'my' : 'en') + 'index.html?via=story'} onClick={markGiftSeen} aria-label={lang === 'my' ? g.my : g.en}>
            <img src={'/story-thumbs/' + g.id + '.webp'} alt="" width="480" height="340" />
          </a>
        ))}
        {items.pictures.slice(-3).map((p) => <img key={p.artId} src={pictureCard(p.artId)} alt="" width="160" height="160" />)}
      </div>
      <ul>{counts.map(([icon, label, count]) => <li key={label}><span aria-hidden="true">{icon}</span> {label} · <b>{count}</b></li>)}</ul>
      <button type="button" onClick={close}>{thanks}</button>
    </dialog>
  );
}
