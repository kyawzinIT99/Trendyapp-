import { workflow as story } from './story-actions.mjs';
import { sources } from '../src/gift/offers.js';

// This function also runs in the n8n Code node, with no access to the app.
export function recordStudio(data, request, day, channels = sources) {
  if (request.headers?.origin !== 'https://trendyshop.app') return false;
  const { action, channel } = request.body || {};
  if (action === 'probe' && channel === 'probe') {
    data.probe = day;
    return true;
  }
  if (!['paint', 'book', 'birthday', 'pdf', 'read', 'follow', 'yes', 'no', 'maybe'].includes(action)) return false;
  if (channel !== 'other' && !channels.includes(channel)) return false;
  const days = data.days ||= {};
  const row = days[day] ||= {};
  const counts = row[channel] ||= {};
  counts[action] = (counts[action] || 0) + 1;
  for (const old of Object.keys(days).sort().slice(0, -35)) delete days[old];
  return true;
}

const [hook, tally] = structuredClone(story.nodes);
export const workflow = {
  name: 'Trendy - Studio actions and parent poll (UTC)',
  nodes: [
    {
      ...hook, name: 'Studio action', id: '02e4c599-3418-4193-adc7-f04b5736fa8d',
      webhookId: '75319cbd-9501-4bb5-aa1b-442f9a49a7b1',
      parameters: { ...hook.parameters, path: 'trendy-studio-actions' },
    },
    {
      ...tally, id: '47406fc9-6a38-4357-8504-354c4044b491',
      parameters: { jsCode: `${recordStudio.toString()}
const ok = recordStudio($getWorkflowStaticData("global"), $input.first().json, new Date().toISOString().slice(0,10), ${JSON.stringify(sources)});
return [{json:{ok}}];` },
    },
  ],
  connections: { 'Studio action': { main: [[{ node: 'Tally', type: 'main', index: 0 }]] } },
  settings: { ...story.settings },
};
