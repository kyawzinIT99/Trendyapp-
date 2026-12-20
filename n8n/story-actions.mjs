import { workflow as audience } from './audience.mjs';

// Independent counters so a link click can never inflate the active-browser count.
export function recordAction(data, request, day) {
  if (request.headers?.origin !== 'https://trendyshop.app') return false;
  const { action, story } = request.body || {};
  if (action === 'probe' && story === 'probe') {
    data.probe = day;
    return true;
  }
  if (!['pdf', 'follow', 'yes', 'maybe', 'no'].includes(action)) return false;
  if (!['stars', 'sea', 'cake', 'rain', 'valley', 'cyber', 'toys', 'galaxy', 'dino', 'boba', 'reef', 'skycafe', 'festival', 'shiba', 'aurora', 'capy', 'bakery', 'dragon', 'axolotl', 'panda', 'puppy', 'picnic', 'fox', 'idol', 'mermaid', 'castle', 'ecocity', 'sneaker', 'claw', 'monorail', 'kite', 'teapot', 'firefly', 'bookshop', 'windmill'].includes(story)) return false;
  const days = data.days ||= {};
  const row = days[day] ||= {};
  const counts = row[story] ||= {};
  counts[action] = (counts[action] || 0) + 1;
  for (const old of Object.keys(days).sort().slice(0, -35)) delete days[old];
  return true;
}

export const workflow = {
  name: 'Trendy - Story actions and parent poll (UTC)',
  nodes: [
    {
      name: 'Story action', id: '4f950aa2-266a-4c90-9bc8-f19a2078510b',
      type: 'n8n-nodes-base.webhook', typeVersion: 2, position: [0, 0],
      webhookId: 'c85d8a41-9370-44cb-9333-93f9b04370ab',
      parameters: { httpMethod: 'POST', path: 'trendy-story-actions', responseMode: 'lastNode',
        responseData: 'firstEntryJson', options: { allowedOrigins: 'https://trendyshop.app' } },
    },
    {
      name: 'Tally', id: 'fac59b9e-9674-43dd-9128-ff2e7c56896a',
      type: 'n8n-nodes-base.code', typeVersion: 2, position: [240, 0],
      parameters: { jsCode: recordAction.toString() + '\nconst ok = recordAction($getWorkflowStaticData("global"), $input.first().json, new Date().toISOString().slice(0,10));\nreturn [{json:{ok}}];' },
    },
  ],
  connections: { 'Story action': { main: [[{ node: 'Tally', type: 'main', index: 0 }]] } },
  settings: { ...audience.settings },
};
