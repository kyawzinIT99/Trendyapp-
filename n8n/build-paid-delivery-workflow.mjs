// Builds the paid-code email and owner alert workflow. Usage: node n8n/build-paid-delivery-workflow.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const prepare = readFileSync(new URL('./paid-delivery-messages.js', import.meta.url), 'utf8');
const markSent = `const { key } = $('Prepare messages').first().json;
const data = $getWorkflowStaticData('global');
const old = Date.now() - 30 * 86400000;
data.sent = Object.fromEntries(Object.entries(data.sent || {}).filter(([, at]) => at > old));
data.sent[key] = Date.now();
return [{ json: { key } }];`;
const node = (name, type, typeVersion, x, y, parameters, extra = {}) =>
  ({ id: name.toLowerCase().replace(/\W+/g, '-'), name, type: 'n8n-nodes-base.' + type, typeVersion, position: [x, y], parameters, ...extra });
const yes = (name, x, field) => node(name, 'if', 2.2, x, 0, { conditions: { combinator: 'and',
  options: { caseSensitive: true, leftValue: '', typeValidation: 'strict', version: 2 },
  conditions: [{ id: field, leftValue: `={{ $('Prepare messages').first().json.${field} }}`, rightValue: true,
    operator: { type: 'boolean', operation: 'true', singleValue: true } }] }, options: {} });
const respond = (name, x, y, responseCode, responseBody) =>
  node(name, 'respondToWebhook', 1.5, x, y, { respondWith: 'json', responseBody, options: { responseCode } });
const accepted = "={{ JSON.stringify({ accepted: true, idempotencyKey: $('Prepare messages').first().json.key }) }}";
const to = (name, index = 0) => ({ node: name, type: 'main', index });
export const workflow = {
  name: 'Trendy — Paid code email and owner alert',
  // Codes and customer details must not be kept in execution history.
  settings: { executionOrder: 'v1', saveDataSuccessExecution: 'none', saveDataErrorExecution: 'none', saveManualExecutions: false, saveExecutionProgress: false },
  nodes: [
    node('Paid by Stripe', 'webhook', 2.1, 0, 0, { httpMethod: 'POST', path: 'trendy-paid-delivery', authentication: 'headerAuth', responseMode: 'responseNode', options: {} }),
    node('Prepare messages', 'code', 2, 220, 0, { jsCode: prepare }),
    yes('Is valid?', 440, 'valid'),
    yes('Already sent?', 660, 'duplicate'),
    node('Email code to customer', 'emailSend', 2.1, 880, 100, { fromEmail: 'Trendy Studio <hello@trendyshop.app>', toEmail: "={{ $('Prepare messages').first().json.email }}",
      subject: "={{ $('Prepare messages').first().json.subject }}", emailFormat: 'html', html: "={{ $('Prepare messages').first().json.html }}",
      options: { appendAttribution: false } }, { onError: 'continueErrorOutput' }),
    node('Remember it was sent', 'code', 2, 1100, 0, { jsCode: markSent }),
    respond('Respond accepted', 1320, 0, 200, accepted),
    node('Tell owner on Telegram', 'telegram', 1.2, 1540, 0, { chatId: 'SET_IN_N8N', text: "={{ $('Prepare messages').first().json.telegram }}",
      additionalFields: { appendAttribution: false, disable_web_page_preview: true, parse_mode: 'HTML' } },
      { onError: 'continueRegularOutput', retryOnFail: true, maxTries: 3, waitBetweenTries: 2000 }),
    respond('Respond already sent', 880, -140, 200, accepted),
    respond('Respond email failed', 1100, 220, 502, '{"accepted":false,"error":"email_failed"}'),
    respond('Respond invalid', 660, 220, 400, '{"accepted":false,"error":"invalid"}'),
  ],
  connections: {
    'Paid by Stripe': { main: [[to('Prepare messages')]] },
    'Prepare messages': { main: [[to('Is valid?')]] },
    'Is valid?': { main: [[to('Already sent?')], [to('Respond invalid')]] },
    'Already sent?': { main: [[to('Respond already sent')], [to('Email code to customer')]] },
    'Email code to customer': { main: [[to('Remember it was sent')], [to('Respond email failed')]] },
    'Remember it was sent': { main: [[to('Respond accepted')]] },
    'Respond accepted': { main: [[to('Tell owner on Telegram')]] },
  },
};
if (process.argv[1]?.endsWith('build-paid-delivery-workflow.mjs')) {
  writeFileSync(new URL('./trendy-paid-delivery.json', import.meta.url), JSON.stringify(workflow, null, 2) + '\n');
}
