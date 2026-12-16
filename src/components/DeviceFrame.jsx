import React from 'react';
import { isTelegramMiniApp } from '../services/telegramMiniApp';

export function DeviceFrame({ children }) {
  if (isTelegramMiniApp()) {
    return <div className="telegram-miniapp-shell">{children}</div>;
  }

  return (
    <div className="trendy-web-stage">
      <main className="trendy-app-surface">{children}</main>
    </div>
  );
}
