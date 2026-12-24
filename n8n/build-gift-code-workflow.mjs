// Builds the gift VIP code email workflow. Usage: node n8n/build-gift-code-workflow.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const prepare = readFileSync(new URL('./gift-code-messages.js', import.meta.url), 'utf8');
const node = (name, type, typeVersion, x, y, parameters, extra = {}) =>
  ({ id: name.toLowerCase().replace(/\W+/g, '-'), name, type: 'n8n-nodes-base.' + type, typeVersion, position: [x, y], parameters, ...extra });
const respond = (name, x, y, responseCode, responseBody) =>
  node(name, 'respondToWebhook', 1.5, x, y, { respondWith: 'json', responseBody, options: { responseCode } });
const from = field => `={{ $('Prepare gift email').first().json.${field} }}`;
const to = name => ({ node: name, type: 'main', index: 0 });
export const workflow = {
  name: 'Trendy — Gift VIP code email',
  // Codes and customer details must not be kept in execution history.
  settings: { executionOrder: 'v1', saveDataSuccessExecution: 'none', saveDataErrorExecution: 'none', saveManualExecutions: false, saveExecutionProgress: false },
  nodes: [
    node('Gift code from admin page', 'webhook', 2.1, 0, 0, { httpMethod: 'POST', path: 'trendy-gift-code', authentication: 'headerAuth', responseMode: 'responseNode', options: {} }),
    node('Prepare gift email', 'code', 2, 220, 0, { jsCode: prepare }),
    node('Is valid?', 'if', 2.2, 440, 0, { conditions: { combinator: 'and',
      options: { caseSensitive: true, leftValue: '', typeValidation: 'strict', version: 2 },
      conditions: [{ id: 'valid', leftValue: from('valid'), rightValue: true,
        operator: { type: 'boolean', operation: 'true', singleValue: true } }] }, options: {} }),
    node('Email gift code', 'emailSend', 2.1, 660, 0, { fromEmail: 'Trendy Studio <hello@trendyshop.app>', toEmail: from('email'),
      subject: from('subject'), emailFormat: 'html', html: from('html'),
      // hello@ cannot receive mail, so replies go to the owner's mailbox. Same value as the paid workflow.
      options: { appendAttribution: false, replyTo: 'SET_IN_N8N' } }, { onError: 'continueErrorOutput' }),
    respond('Respond accepted', 880, 0, 200, "={{ JSON.stringify({ accepted: true, idempotencyKey: $('Prepare gift email').first().json.key }) }}"),
    respond('Respond email failed', 880, 200, 502, '{"accepted":false,"error":"email_failed"}'),
    respond('Respond invalid', 660, 200, 400, '{"accepted":false,"error":"invalid"}'),
  ],
  connections: {
    'Gift code from admin page': { main: [[to('Prepare gift email')]] },
    'Prepare gift email': { main: [[to('Is valid?')]] },
    'Is valid?': { main: [[to('Email gift code')], [to('Respond invalid')]] },
    'Email gift code': { main: [[to('Respond accepted')], [to('Respond email failed')]] },
  },
};
if (process.argv[1]?.endsWith('build-gift-code-workflow.mjs')) {
  writeFileSync(new URL('./trendy-gift-code.json', import.meta.url), JSON.stringify(workflow, null, 2) + '\n');
}
