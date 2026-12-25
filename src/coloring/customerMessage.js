import { gifts } from '../gift/offers.js';
import { PICTURES } from './catalog.js';
import { buildVipMagicLink } from './paidPacks.js';

const day = value => new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

// What the owner copies to a customer. English for everyone; `my` adds Burmese below it.
export function buildCustomerReplyMessage({ code, isClubMode, packLabel, renewsAt, renews = false, people = 0, my = false }) {
  if (isClubMode) {
    const link = buildVipMagicLink(code);
    return [
      'Welcome to Trendy Club VIP.',
      ...(renewsAt ? [`It ${renews ? 'renews on' : 'works until'} ${day(renewsAt)}.`] : []),
      ...(people ? [`One code for your whole organization, on up to ${people} phones or computers. Please share it only with your own people.`] : []),
      '',
      `Open your VIP: ${link}`,
      `Your code: ${code}`,
      '',
      'VIP opens:',
      `• All ${PICTURES.length} pictures to paint`,
      `• All ${gifts.length} storybooks`,
      '• All birthday themes and music',
      '',
      'On the iPhone or Android app, tap VIP, then Enter Code.',
      'Keep this message. You may need the code again.',
      ...(my ? ['', 'မင်္ဂလာပါ — အောက်ပါ Link ကို နှိပ်ရုံဖြင့် ဝန်ဆောင်မှုအားလုံးနှင့် ဆေးခြယ်ပုံအားလုံး အလိုအလျောက် ဖွင့်ပေးပါမည် (Browser ဖျက်မိပါက ဤစာကို Pin လုပ်ထားပြီး ပြန်နှိပ်နိုင်ပါသည်):', link] : []),
    ].join('\n');
  }
  return [
    'Your Trendy printable pack is ready.',
    `Pack: ${packLabel}`,
    `Your code: ${code}`,
    '',
    'Open https://trendyshop.app/coloring/#packs, choose Enter Code, then save your PDF.',
    ...(my ? ['', `မင်္ဂလာပါ — ကုဒ် (${code}) ကို https://trendyshop.app/coloring/#packs တွင် ထည့်ပြီး PDF ဒေါင်းလုဒ်ဆွဲနိုင်ပါပြီ။`] : []),
  ].join('\n');
}
