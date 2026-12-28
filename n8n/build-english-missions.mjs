// Adds English Missions to the Trendy Telegram bot workflow without touching the shop's own steps.
import { readFileSync } from 'node:fs';
const CODE = readFileSync(new URL('./english-missions.js', import.meta.url), 'utf8');
const KNOWS = readFileSync(new URL('./english-missions-knowledge.txt', import.meta.url), 'utf8').trim();
const TRIGGER = 'Receive Telegram Message', NEXT = 'Parse Incoming Message', WELCOME = 'Send Welcome & Shop Menu';
export const ADDED = ['English Missions', 'Is It English?', 'Send English Menu', 'Count Bot Use'];
const OLD = ['English Menu?', 'Send English Message', 'Every Day 5 PM', 'Daily Missions', 'Send Daily Mission', 'Count Daily Missions'];

export function addEnglish(flow, ownerChat) {
  const w = structuredClone(flow), cred = w.nodes.find(n => n.name === TRIGGER).credentials;
  w.nodes = w.nodes.filter(n => ![...ADDED, ...OLD].includes(n.name)); for (const name of [...ADDED, ...OLD]) delete w.connections[name];
  const node = (name, type, typeVersion, position, parameters, more = {}) => w.nodes.push({ id: 'english-' + ADDED.indexOf(name), name, type: 'n8n-nodes-base.' + type, typeVersion, position, parameters, ...more });
  const yes = (name, test, position) => node(name, 'if', 2.2, position, { conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'loose', version: 2 }, combinator: 'and', conditions: [{ id: name, leftValue: test, rightValue: true, operator: { type: 'boolean', operation: 'true', singleValue: true } }] }, options: {} });
  const send = (name, position, rows) => node(name, 'telegram', 1.2, position, { resource: 'message', operation: 'sendMessage', chatId: '={{ $json.english.chatId }}', text: '={{ $json.english.text }}', additionalFields: { appendAttribution: false, disable_web_page_preview: true }, replyMarkup: 'inlineKeyboard', inlineKeyboard: { rows } }, { credentials: cred, onError: 'continueRegularOutput' });
  const button = (text, url) => ({ row: { buttons: [{ text, additionalFields: { url } }] } });
  const count = (name, action, position, more) => node(name, 'httpRequest', 4.2, position, { method: 'POST', url: 'https://ieromrzmwnnhvxufjyqq.supabase.co/functions/v1/trendy-report', sendHeaders: true, headerParameters: { parameters: [{ name: 'Origin', value: 'https://trendyshop.app' }] }, sendBody: true, contentType: 'raw', rawContentType: 'text/plain', body: action, options: { timeout: 8000 } }, { onError: 'continueRegularOutput', ...more });
  const one = 'https://trendyshop.app/english/?from=telegram&age=';

  // If anything goes wrong here, the message still reaches the shop.
  node('English Missions', 'code', 2, [120, -420], { jsCode: CODE + '\nconst input = $input.first().json;\ntry {\n  ' + "const answer = answerEnglish(input);\n  if (answer) return [{ json: { ...answer, count: answer.english.chatId !== '" + ownerChat + "' } }];\n} catch (error) { /* The shop answers instead. */ }\nreturn $input.all();" });
  yes('Is It English?', '={{ Boolean($json.english) }}', [340, -420]);
  send('Send English Menu', [560, -520], [button('Ages 5 to 7', one + 'a5'), button('Ages 8 to 10', one + 'a8'), button('Ages 11 to 13', one + 'a11'), button('Ages 14 to 18', one + 'a14')]);
  count('Count Bot Use', "={{ $json.count ? 'english.bot' : 'not-counted' }}", [560, -340]);

  const to = (...lists) => ({ main: lists.map(l => l.map(name => ({ node: name, type: 'main', index: 0 }))) });
  w.connections[TRIGGER] = to(['English Missions']);
  w.connections['English Missions'] = to(['Is It English?']);
  w.connections['Is It English?'] = to(['Send English Menu', 'Count Bot Use'], [NEXT]);

  const rows = w.nodes.find(n => n.name === WELCOME).parameters.inlineKeyboard.rows;
  if (!JSON.stringify(rows).includes('/english/')) rows.push(button('🐥 English Missions, ages 5 to 18', 'https://trendyshop.app/english/?from=telegram'));
  const agent = w.nodes.find(n => n.name === 'Trendy Sales & Feedback Agent').parameters.options;
  // Short answers are the rule in the shop. English learning gets a full answer, like the list of books.
  const list = '(see rule 9: the full list of titles always comes first)', more = ', or asks about learning English (see ENGLISH MISSIONS: always name the exact activities that fit the child, then a small plan)';
  if (!agent.systemMessage.includes(list)) throw new Error('The rule about short answers has changed');
  if (!agent.systemMessage.includes(list + more)) agent.systemMessage = agent.systemMessage.replace(list, () => list + more);
  agent.systemMessage = agent.systemMessage.split('\n\nENGLISH MISSIONS')[0] + '\n\n' + KNOWS;
  return { name: w.name, nodes: w.nodes, connections: w.connections, settings: w.settings };
}
