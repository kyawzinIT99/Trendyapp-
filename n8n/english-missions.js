// English Missions inside the Trendy Telegram bot. Runs in an n8n Code node before the shop's own steps.
// It answers only its own commands; everything else goes on to the shop untouched. It keeps a chat number, an age group
// and a day number for people who ask for the 7-day plan, and forgets them when the plan ends or they send /stopdaily.
const SITE = 'https://trendyshop.app/english/';
const GROUPS = {
  5: { age: 'a5', ages: '5 to 7', plan: [['m', 'red-boat', 'The Red Boat'], ['t', 'Put three toys on the bed. Say “Good night” to each one and say its colour.'], ['m', 'three-balloons', 'Three Balloons'], ['t', 'Play “Where is…?” Hide a spoon. Ask “Where is the spoon?” until your child finds it.'], ['m', 'sleepy-moon', 'The Sleepy Moon'], ['r'], ['t', 'Draw a boat, a star and a dog together. Say each word as you draw.']] },
  8: { age: 'a8', ages: '8 to 10', plan: [['m', 'missing-cupcake', 'The Missing Cupcake'], ['t', 'Be a detective at dinner. Ask everyone, “What were you doing at four o’clock?”'], ['m', 'garden-door', 'The Locked Garden Door'], ['t', 'Hide something small and write three clues with “over”, “behind” and “next to”.'], ['m', 'bottle-letter', 'The Letter in the Bottle'], ['r'], ['t', 'Explain how to brush your teeth. Use “first”, “then” and “last”. Can someone follow it exactly?']] },
  11: { age: 'a11', ages: '11 to 13', plan: [['m', 'last-lantern', 'The Last Lantern'], ['t', 'Describe a family member without saying who it is. Can the others guess?'], ['m', 'deep-signal', 'The Signal Under the Sea'], ['t', 'Listen for one minute with your eyes closed. What might each sound be? What can’t it be?'], ['m', 'skate-park', 'New at the Skate Park'], ['r'], ['t', 'Pick a film you like and one you don’t. Give two reasons for each, out loud.']] },
  14: { age: 'a14', ages: '14 to 18', plan: [['m', 'order-food', 'Ordering With an Allergy'], ['t', 'Change your phone to English for one hour. Write down three useful words.'], ['m', 'missed-train', 'The Missed Connection'], ['t', 'Record a 20-second voice note for yourself about today. Listen once, then say it again better.'], ['m', 'first-interview', 'Your First Interview'], ['r'], ['t', 'Write a polite three-line message to a teacher or a manager. Read it out loud before you send it, or keep it.']] },
};
const link = (group, id) => SITE + '?from=telegram&' + (id ? 'm=' + id : 'age=' + group.age);
const card = (chatId, text, button, url) => ({ english: { kind: 'message', chatId, text, button, url } });
const PLANS = Object.keys(GROUPS).map(n => '/daily' + n + '  ages ' + GROUPS[n].ages).join('\n');
const menu = chatId => ({ english: { kind: 'menu', chatId, text: '🐥 English Missions with Trendy Pip\n\nShort missions for ages 5 to 18: find it, paint it, solve a mystery, choose the story. Free, no sign-up, and they work offline after the first visit.\n\nFor the grown-up who holds this phone: choose an age below and play the first one together.\n\nWant something every day for 7 days? Tap one:\n' + PLANS } });

function today(chatId, plan) {
  const group = GROUPS[plan.g], step = group.plan[plan.d], day = '🐥 Day ' + (plan.d + 1) + ' of 7, ages ' + group.ages + '\n\n';
  const foot = plan.d === 6 ? '\n\nThat was the last day. Well done, both of you! Send /daily' + plan.g + ' to play the week again.' : '\n\nTo stop: /stopdaily';
  if (step[0] === 'm') return card(chatId, day + 'Today’s mission: ' + step[2] + '\nIt takes about five minutes.' + foot, 'Start the mission', link(group, step[1]));
  if (step[0] === 'r') return card(chatId, day + 'Remember day! Open the page and tap “Remember”. The words you have met come back in a quick round.' + foot, 'Open the page', link(group));
  return card(chatId, day + 'Today’s real-life challenge:\n' + step[1] + foot, 'More missions', link(group));
}

// One message in: its answer, or null when it belongs to the shop.
function answerEnglish(input, data) {
  const msg = input && input.message, chatId = msg && msg.chat && msg.chat.id;
  if (!chatId || msg.chat.type !== 'private' || (msg.from && msg.from.is_bot) || msg.reply_to_message) return null;
  const text = String(msg.text || '').trim().toLowerCase().replace(/^(\/[a-z0-9]+)@\w+/, '$1'), id = String(chatId);
  if (/^(\/english|\/start\s+english|english|english missions?|learn english)$/.test(text)) return menu(id);
  const daily = /^\/daily(\d{0,2})$/.exec(text), plans = data.english || (data.english = {});
  if (daily && !Object.hasOwn(GROUPS, daily[1])) return menu(id);
  if (daily) {
    // The first day is sent at once, the next ones by the clock.
    const plan = { g: Number(daily[1]), d: 0 }, first = today(id, plan);
    plans[id] = { ...plan, d: 1, on: input.day }; return first;
  }
  if (text === '/stopdaily') { const had = Object.hasOwn(plans, id); delete plans[id]; return card(id, had ? 'Stopped. No more daily missions, and I have forgotten your plan. You can always play on the page.' : 'You have no daily plan at the moment.', 'English Missions', SITE + '?from=telegram'); }
  return null;
}
// Once a day: the next day of every plan that did not already get one today.
function dailyEnglish(data, day) {
  const plans = data.english || {}, out = [];
  for (const id of Object.keys(plans)) {
    const plan = plans[id];
    if (!Object.hasOwn(GROUPS, plan.g) || !(plan.d < 7)) { delete plans[id]; continue; }
    if (plan.on === day) continue;
    out.push(today(id, plan)); plan.d += 1; plan.on = day;
    if (plan.d > 6) delete plans[id];
  }
  return out;
}
