// English Missions in the Trendy Telegram bot. It only points to the web page, where the missions and the three-month plan are.
// It answers its own words; everything else goes on to the shop untouched. It keeps nothing about anyone.
function answerEnglish(input) {
  const msg = input && input.message, chatId = msg && msg.chat && msg.chat.id;
  if (!chatId || msg.chat.type !== 'private' || (msg.from && msg.from.is_bot) || msg.reply_to_message) return null;
  const text = String(msg.text || '').trim().toLowerCase().replace(/^(\/[a-z0-9]+)@\w+/, '$1');
  if (!/^(\/english|\/start\s+english|\/daily\d{0,2}|\/stopdaily|english|english missions?|learn english)$/.test(text)) return null;
  return { english: { chatId: String(chatId), text: '🐥 English Missions with Trendy Pip\n\nFor ages 5 to 18: find it, paint it, solve a mystery, choose the story. There is a three-month plan too: one short activity a day.\n\nEverything is on the web page. Free, no sign-up, and it works offline after the first visit. Choose an age to open it.' } };
}
