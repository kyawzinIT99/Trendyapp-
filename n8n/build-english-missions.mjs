// Adds English Missions to the Trendy Telegram bot workflow without touching the shop's own steps.
import { readFileSync } from 'node:fs';
const CODE = readFileSync(new URL('./english-missions.js', import.meta.url), 'utf8');
const DAY = "const day = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);\n";
const TRIGGER = 'Receive Telegram Message', NEXT = 'Parse Incoming Message', WELCOME = 'Send Welcome & Shop Menu';
export const ADDED = ['English Missions', 'Is It English?', 'English Menu?', 'Send English Menu', 'Send English Message', 'Count Bot Use', 'Every Day 5 PM', 'Daily Missions', 'Send Daily Mission', 'Count Daily Missions'];

export function addEnglish(flow, ownerChat) {
  const w = structuredClone(flow), cred = w.nodes.find(n => n.name === TRIGGER).credentials;
  w.nodes = w.nodes.filter(n => !ADDED.includes(n.name)); for (const name of ADDED) delete w.connections[name];
  const node = (name, type, typeVersion, position, parameters, more = {}) => w.nodes.push({ id: 'english-' + ADDED.indexOf(name), name, type: 'n8n-nodes-base.' + type, typeVersion, position, parameters, ...more });
  const yes = (name, test, position) => node(name, 'if', 2.2, position, { conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'loose', version: 2 }, combinator: 'and', conditions: [{ id: name, leftValue: test, rightValue: true, operator: { type: 'boolean', operation: 'true', singleValue: true } }] }, options: {} });
  const send = (name, position, rows) => node(name, 'telegram', 1.2, position, { resource: 'message', operation: 'sendMessage', chatId: '={{ $json.english.chatId }}', text: '={{ $json.english.text }}', additionalFields: { appendAttribution: false, disable_web_page_preview: true }, replyMarkup: 'inlineKeyboard', inlineKeyboard: { rows } }, { credentials: cred, onError: 'continueRegularOutput' });
  const button = (text, url) => ({ row: { buttons: [{ text, additionalFields: { url } }] } });
  const count = (name, action, position, more) => node(name, 'httpRequest', 4.2, position, { method: 'POST', url: 'https://ieromrzmwnnhvxufjyqq.supabase.co/functions/v1/trendy-report', sendHeaders: true, headerParameters: { parameters: [{ name: 'Origin', value: 'https://trendyshop.app' }] }, sendBody: true, contentType: 'raw', rawContentType: 'text/plain', body: action, options: { timeout: 8000 } }, { onError: 'continueRegularOutput', ...more });
  const one = 'https://trendyshop.app/english/?from=telegram&age=';

  // If anything goes wrong here, the message still reaches the shop.
  node('English Missions', 'code', 2, [120, -420], { jsCode: CODE + '\nconst input = $input.first().json;\ntry {\n  ' + DAY + "  const answer = answerEnglish({ ...input, day }, $getWorkflowStaticData('global'));\n  if (answer) return [{ json: { ...answer, count: answer.english.chatId !== '" + ownerChat + "' } }];\n} catch (error) { /* The shop answers instead. */ }\nreturn $input.all();" });
  yes('Is It English?', '={{ Boolean($json.english) }}', [340, -420]);
  yes('English Menu?', "={{ $json.english.kind === 'menu' }}", [560, -520]);
  send('Send English Menu', [780, -600], [button('Ages 5 to 7', one + 'a5'), button('Ages 8 to 10', one + 'a8'), button('Ages 11 to 13', one + 'a11'), button('Ages 14 to 18', one + 'a14')]);
  send('Send English Message', [780, -440], [button('={{ $json.english.button }}', '={{ $json.english.url }}')]);
  count('Count Bot Use', "={{ $json.count ? 'english.bot' : 'not-counted' }}", [560, -340]);
  node('Every Day 5 PM', 'scheduleTrigger', 1.2, [120, -760], { rule: { interval: [{ field: 'cronExpression', expression: '0 17 * * *' }] } });
  node('Daily Missions', 'code', 2, [340, -760], { jsCode: CODE + '\n' + DAY + "return dailyEnglish($getWorkflowStaticData('global'), day).map(json => ({ json }));" });
  send('Send Daily Mission', [560, -820], [button('={{ $json.english.button }}', '={{ $json.english.url }}')]);
  count('Count Daily Missions', 'english.daily', [560, -680]);

  const to = (...lists) => ({ main: lists.map(l => l.map(name => ({ node: name, type: 'main', index: 0 }))) });
  w.connections[TRIGGER] = to(['English Missions']);
  w.connections['English Missions'] = to(['Is It English?']);
  w.connections['Is It English?'] = to(['English Menu?', 'Count Bot Use'], [NEXT]);
  w.connections['English Menu?'] = to(['Send English Menu'], ['Send English Message']);
  w.connections['Every Day 5 PM'] = to(['Daily Missions']);
  w.connections['Daily Missions'] = to(['Send Daily Mission', 'Count Daily Missions']);

  const rows = w.nodes.find(n => n.name === WELCOME).parameters.inlineKeyboard.rows;
  if (!JSON.stringify(rows).includes('/english/')) rows.push(button('🐥 English Missions, ages 5 to 18', 'https://trendyshop.app/english/?from=telegram'));
  const agent = w.nodes.find(n => n.name === 'Trendy Sales & Feedback Agent').parameters.options;
  if (!agent.systemMessage.includes('ENGLISH MISSIONS')) agent.systemMessage += '\n\nENGLISH MISSIONS: Trendy also has free English missions for ages 5 to 18 at https://trendyshop.app/english/ . No sign-up, and they work offline after the first visit. If someone asks about learning English, tell them this and that sending /english here shows the choices. Do not teach lessons in this chat.';
  w.settings = { ...w.settings, timezone: 'Asia/Bangkok' };
  return { name: w.name, nodes: w.nodes, connections: w.connections, settings: w.settings };
}
