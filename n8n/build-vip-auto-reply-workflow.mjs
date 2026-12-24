// Builds n8n/trendy-vip-auto-reply.json. Logins and the reply-to address are set inside n8n and never stored here.
// It runs only when "Receive Trendy VIP Registration Request" calls it, just before alerting the owner, so the alert can say whether the email was sent.
import { readFileSync, writeFileSync } from 'node:fs';

const code = readFileSync(new URL('./vip-auto-reply.js', import.meta.url), 'utf8');
export const workflow = {
  name: 'Trendy — VIP request auto reply',
  settings: { executionOrder: 'v1', saveDataSuccessExecution: 'none', saveDataErrorExecution: 'none', saveManualExecutions: false, saveExecutionProgress: false },
  nodes: [
    { id: 'vip-request', name: 'VIP request', type: 'n8n-nodes-base.executeWorkflowTrigger', typeVersion: 1.1, position: [0, 0], parameters: { inputSource: 'passthrough' } },
    { id: 'check-limits', name: 'Check limits', type: 'n8n-nodes-base.code', typeVersion: 2, position: [220, 0], parameters: { jsCode: code } },
    { id: 'send-now', name: 'Send now?', type: 'n8n-nodes-base.if', typeVersion: 2.2, position: [440, 0],
      parameters: { options: {}, conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'strict', version: 2 }, combinator: 'and',
        conditions: [{ id: 'has-email', leftValue: '={{ !!$json.email && !$json.skipped }}', rightValue: '', operator: { type: 'boolean', operation: 'true', singleValue: true } }] } } },
    { id: 'no-email', name: 'No new email', type: 'n8n-nodes-base.noOp', typeVersion: 1, position: [660, 100], parameters: {} },
    { id: 'send-reply', name: 'Send reply', type: 'n8n-nodes-base.emailSend', typeVersion: 2.1, position: [660, -100], onError: 'continueRegularOutput',
      parameters: { fromEmail: 'Trendy Studio <hello@trendyshop.app>', toEmail: '={{ $json.email }}', subject: '={{ $json.subject }}', emailFormat: 'html', html: '={{ $json.html }}', options: { appendAttribution: false } } },
  ],
  connections: {
    'VIP request': { main: [[{ node: 'Check limits', type: 'main', index: 0 }]] },
    'Check limits': { main: [[{ node: 'Send now?', type: 'main', index: 0 }]] },
    'Send now?': { main: [[{ node: 'Send reply', type: 'main', index: 0 }], [{ node: 'No new email', type: 'main', index: 0 }]] },
  },
};
if (process.argv[1]?.endsWith('build-vip-auto-reply-workflow.mjs')) {
  writeFileSync(new URL('./trendy-vip-auto-reply.json', import.meta.url), JSON.stringify(workflow, null, 2) + '\n');
}
