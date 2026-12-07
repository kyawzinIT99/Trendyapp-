import { task } from "@trigger.dev/sdk";

const DEFAULT_BOT_USERNAME = "trendyApp_bot";

function formatOrderMessage(payload = {}) {
  const lines = [
    payload.title || "Trendy Order Update",
    payload.orderId ? `Order: ${payload.orderId}` : "",
    payload.country ? `Location: ${[payload.regionState, payload.country].filter(Boolean).join(", ")}` : "",
    payload.courierName ? `Courier: ${payload.courierName}` : "",
    payload.status ? `Status: ${payload.status}` : "",
    payload.trackingNumber ? `Tracking: ${payload.trackingNumber}` : "",
    payload.note ? `Note: ${payload.note}` : "",
  ].filter(Boolean);

  return lines.join("\n");
}

// Server-side Telegram notification task for @trendyApp_bot.
// Configure TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in Trigger.dev environment variables
// (never expose bot tokens in VITE_* client variables).
export const trendyTelegramNotify = task({
  id: "trendy-telegram-notify",
  run: async (payload = {}) => {
    const botUsername = process.env.TELEGRAM_BOT_USERNAME || DEFAULT_BOT_USERNAME;
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = payload.chatId || process.env.TELEGRAM_CHAT_ID;

    if (!botToken || !chatId) {
      return {
        app: "Trendy",
        bot: `@${botUsername}`,
        sent: false,
        pendingAccess: true,
        reason: "Waiting for TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in server environment.",
      };
    }

    const text = payload.text || formatOrderMessage(payload);
    const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        disable_web_page_preview: true,
      }),
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.ok) {
      throw new Error(result.description || `Telegram API returned HTTP ${response.status}`);
    }

    return {
      app: "Trendy",
      bot: `@${botUsername}`,
      sent: true,
      messageId: result.result?.message_id ?? null,
    };
  },
});
