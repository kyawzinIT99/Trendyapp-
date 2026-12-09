import { readFile, writeFile } from 'node:fs/promises';
import { marketplaceUrl, normalizePromotion, promotionSchema } from '../src/campaign/promotion.js';

const code = normalizePromotion.toString() + '\n\n' + [
  'try {',
  '  const campaign = normalizePromotion(query);',
  '  const url = ' + JSON.stringify(marketplaceUrl + '?promotions=') + ' + campaign.style;',
  '  const previewUrl = campaign.endsAt ? url + "&ends=" + encodeURIComponent(campaign.endsAt) : url;',
  '  return JSON.stringify({ success: true, previewUrl, style: campaign.style, endsAt: campaign.endsAt, catalog: "published storefront", status: "preview" });',
  '} catch (error) {',
  '  return JSON.stringify({ success: false, message: error.message });',
  '}',
].join('\n');

const trigger = 'Campaign MCP';
const tool = 'build_trendyapp_campaign';
const workflow = {
  name: 'Trendyapp Campaign Studio',
  active: false,
  nodes: [
    {
      parameters: { authentication: 'bearerAuth', path: 'trendyapp-campaign-studio' },
      id: 'a718d08c-781c-42a7-8643-c909425815c4',
      name: trigger,
      type: '@n8n/n8n-nodes-langchain.mcpTrigger',
      typeVersion: 2,
      position: [0, 0],
      webhookId: '24541ee0-907d-4c60-9f1c-c80fdc02d968',
    },
    {
      parameters: {
        name: tool,
        description: 'Create one Trendyapp campaign preview for the whole marketplace. The storefront automatically renders promotion cards from eligible seller-published listings and their recorded prices and stock. The tool accepts only campaign style and an optional confirmed deadline. Use catalog for regular promotions. For flash, ask for the approved end time and time zone. Do not invent merchandise, discounts, stock or dates.',
        language: 'javaScript',
        jsCode: code,
        specifyInputSchema: true,
        schemaType: 'manual',
        inputSchema: JSON.stringify(promotionSchema),
      },
      id: '93c5fffa-8ddb-4303-88d6-2fd81df40955',
      name: tool,
      type: '@n8n/n8n-nodes-langchain.toolCode',
      typeVersion: 1.1,
      position: [0, 215],
    },
  ],
  connections: { [tool]: { ai_tool: [[{ node: trigger, type: 'ai_tool', index: 0 }]] } },
  settings: { executionOrder: 'v1', saveDataSuccessExecution: 'none', saveDataErrorExecution: 'none', saveManualExecutions: false },
};

const output = JSON.stringify(workflow, null, 2) + '\n';
const destination = new URL('./trendy-campaign-studio.json', import.meta.url);
if (process.argv.includes('--check')) {
  if (await readFile(destination, 'utf8') !== output) throw new Error('Regenerate the n8n workflow after changing the campaign tool.');
} else {
  await writeFile(destination, output);
}
