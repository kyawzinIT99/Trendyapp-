import React from 'react';
import { Settings } from 'lucide-react';
import { isTelegramMiniApp } from '../services/telegramMiniApp';

export function DeviceFrame({
  onOpenAdminPanel,
  canOpenAdmin = false,
  children,
}) {
  const inTelegram = isTelegramMiniApp();

  if (inTelegram) {
    return (
      <div className="telegram-miniapp-shell">
        {canOpenAdmin && (
          <button
            type="button"
            className="owner-floating-admin-btn"
            onClick={onOpenAdminPanel}
            title="Open Admin Panel"
          >
            <Settings size={14} />
            <span>Admin</span>
          </button>
        )}
        {children}
      </div>
    );
  }

  return (
    <div className="trendy-web-stage">
      {canOpenAdmin && (
        <button
          type="button"
          className="owner-floating-admin-btn"
          onClick={onOpenAdminPanel}
          title="Open Admin Panel"
        >
          <Settings size={14} />
          <span>Admin Panel</span>
          <span className="pulse-dot" />
        </button>
      )}
      <main className="trendy-app-surface">
        {children}
      </main>
    </div>
  );
}
