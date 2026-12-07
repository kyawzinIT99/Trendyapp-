import { task } from "@trigger.dev/sdk";

export const trendyN8nGoogleSheets = task({
  id: "trendy-n8n-google-sheets",
  run: async () => {
    const webhookUrl = process.env.N8N_WEBHOOK_URL;
    const spreadsheetId = process.env.GOOGLE_SHEET_ID;
    const telegramToken = process.env.TELEGRAM_BOT_TOKEN;
    const telegramChatId = process.env.TELEGRAM_CHAT_ID;
    const telegramBot = process.env.TELEGRAM_BOT_USERNAME || "trendyApp_bot";

    return {
      app: "Trendy",
      n8n: {
        configured: Boolean(webhookUrl),
        workflow: "Trendy App — Order & Event Automation",
        webhookPath: "trendy-backend-events",
      },
      googleSheets: {
        configured: Boolean(spreadsheetId),
        workbook: "Trendy Orders",
        tabs: ["Orders", "CourierOrders", "CartEvents", "Users"],
      },
      telegram: {
        bot: `@${telegramBot}`,
        configured: Boolean(telegramToken && telegramChatId),
        taskId: "trendy-telegram-notify",
      },
    };
  },
});
