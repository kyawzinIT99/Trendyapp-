// Only retain aggregate counters. The API client reads them via the private n8n API.
export function record(data, request, day) {
  const { area, channel } = request.body || {};
  if (request.headers?.origin !== 'https://trendyshop.app') return;
  if (area === 'probe' && channel === 'probe') {
    data.probe = day;
    return;
  }
  if (!['shop', 'birthday', 'coloring', 'gift', 'stories'].includes(area)) return;
  if (!['facebook', 'telegram', 'print', 'seller', 'story', 'store', 'whatsapp', 'copy', 'share', 'other'].includes(channel)) return;
  const days = data.days ||= {};
  const row = days[day] ||= { total: 0, areas: {}, channels: {} };
  row.total++;
  row.areas[area] = (row.areas[area] || 0) + 1;
  row.channels[channel] = (row.channels[channel] || 0) + 1;
  for (const stale of Object.keys(days).sort().slice(0, -35)) delete days[stale];
}

export const workflow = {
  name: 'Trendy - Daily active browsers (UTC)',
  nodes: [
    {
      name: 'First interaction', id: 'a76bb8d2-4d81-427b-891a-d0ccff28de62',
      type: 'n8n-nodes-base.webhook', typeVersion: 2, position: [0, 0],
      webhookId: '55760320-238e-4c55-8bcb-20b129829051',
      parameters: { httpMethod: 'POST', path: 'trendy-active-day', responseMode: 'onReceived',
        options: { allowedOrigins: 'https://trendyshop.app' } },
    },
    {
      name: 'Update totals', id: '050c6459-3e2c-4cd6-81ae-a5913e52c723',
      type: 'n8n-nodes-base.code', typeVersion: 2, position: [240, 0],
      parameters: { jsCode: record.toString() + '\nrecord($getWorkflowStaticData("global"), $input.first().json, new Date().toISOString().slice(0, 10));\nreturn [{json:{ok:true}}];' },
    },
  ],
  connections: { 'First interaction': { main: [[{ node: 'Update totals', type: 'main', index: 0 }]] } },
  settings: { executionOrder: 'v1', saveDataSuccessExecution: 'none', saveDataErrorExecution: 'none', saveManualExecutions: false },
};
