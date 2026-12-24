import { app, BrowserWindow, Menu, MenuItem, session, shell } from 'electron';
import { appendFileSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';

let logFilePath: string | null = null;

function getLogFilePath(): string {
  if (!logFilePath) {
    logFilePath = join(app.getPath('userData'), 'debug.log');
    try {
      mkdirSync(dirname(logFilePath), { recursive: true });
    } catch {
      // Ignore directory creation errors
    }
  }
  return logFilePath;
}

export function writeDebugLog(level: string, ...args: unknown[]): void {
  const timestamp = new Date().toISOString();
  const formatted = args
    .map((arg) => {
      if (arg instanceof Error) {
        return arg.stack || `${arg.name}: ${arg.message}`;
      }
      if (typeof arg === 'object' && arg !== null) {
        try {
          return JSON.stringify(arg);
        } catch {
          return String(arg);
        }
      }
      return String(arg);
    })
    .join(' ');

  try {
    appendFileSync(getLogFilePath(), `[${timestamp}] [${level}] ${formatted}\n`, 'utf8');
  } catch {
    // Avoid throwing from logger
  }
}

function hookConsole(): void {
  const origLog = console.log.bind(console);
  const origWarn = console.warn.bind(console);
  const origError = console.error.bind(console);

  console.log = (...args: unknown[]) => {
    origLog(...args);
    writeDebugLog('INFO', ...args);
  };
  console.warn = (...args: unknown[]) => {
    origWarn(...args);
    writeDebugLog('WARN', ...args);
  };
  console.error = (...args: unknown[]) => {
    origError(...args);
    writeDebugLog('ERROR', ...args);
  };
}

function attachWebContentsDebugging(contents: Electron.WebContents): void {
  contents.on('before-input-event', (event, input) => {
    const isF12 = input.key === 'F12';
    const isDevToolsShortcut =
      (input.control || input.meta) && input.shift && input.key.toLowerCase() === 'i';

    if (input.type === 'keyDown' && (isF12 || isDevToolsShortcut)) {
      event.preventDefault();
      if (contents.isDevToolsOpened()) {
        contents.closeDevTools();
      } else {
        contents.openDevTools();
      }
    }
  });

  contents.on('context-menu', (_event, params) => {
    const menu = Menu.buildFromTemplate([
      {
        label: 'Inspect Element',
        click: () => {
          contents.inspectElement(params.x, params.y);
          if (!contents.isDevToolsOpened()) {
            contents.openDevTools();
          }
        },
      },
      {
        label: 'Toggle DevTools',
        click: () => {
          if (contents.isDevToolsOpened()) {
            contents.closeDevTools();
          } else {
            contents.openDevTools();
          }
        },
      },
      { type: 'separator' },
      {
        label: 'Reload',
        click: () => contents.reload(),
      },
      { type: 'separator' },
      {
        label: 'Open Debug Log File',
        click: () => {
          void shell.openPath(getLogFilePath());
        },
      },
      {
        label: 'Show Debug Log in Folder',
        click: () => {
          shell.showItemInFolder(getLogFilePath());
        },
      },
    ]);
    menu.popup();
  });

  contents.on('did-start-navigation', (_event, url, isInPlace, isMainFrame) => {
    writeDebugLog('NAV', `did-start-navigation mainFrame=${isMainFrame} inPlace=${isInPlace} url=${url}`);
  });

  contents.on('did-finish-load', () => {
    writeDebugLog('NAV', `did-finish-load url=${contents.getURL()}`);
  });

  contents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
    writeDebugLog(
      'ERROR',
      `did-fail-load mainFrame=${isMainFrame} code=${errorCode} desc="${errorDescription}" url=${validatedURL}`
    );
  });

  contents.on('render-process-gone', (_event, details) => {
    writeDebugLog('ERROR', `render-process-gone reason=${details.reason} exitCode=${details.exitCode}`);
  });

  contents.on('console-message', (event) => {
    const levelMap: Record<string, string> = {
      info: 'INFO',
      warning: 'WARN',
      error: 'ERROR',
      debug: 'DEBUG',
    };
    const level = levelMap[event.level] || String(event.level).toUpperCase();
    writeDebugLog(`RENDERER:${level}`, `${event.message} (${event.sourceId}:${event.lineNumber})`);
  });
}

export function addDebugMenu(): void {
  const existingMenu = Menu.getApplicationMenu();
  const debugSubmenu = Menu.buildFromTemplate([
    {
      label: 'Toggle Developer Tools',
      accelerator: process.platform === 'darwin' ? 'Alt+Command+I' : 'Ctrl+Shift+I',
      click: (_item, focusedWindow) => {
        const win = focusedWindow instanceof BrowserWindow ? focusedWindow : BrowserWindow.getFocusedWindow();
        if (win) {
          win.webContents.toggleDevTools();
        }
      },
    },
    {
      label: 'Reload',
      accelerator: 'CmdOrCtrl+R',
      click: (_item, focusedWindow) => {
        const win = focusedWindow instanceof BrowserWindow ? focusedWindow : BrowserWindow.getFocusedWindow();
        if (win) {
          win.webContents.reload();
        }
      },
    },
    { type: 'separator' },
    {
      label: 'Open Debug Log File',
      click: () => {
        void shell.openPath(getLogFilePath());
      },
    },
    {
      label: 'Show Debug Log in Folder',
      click: () => {
        shell.showItemInFolder(getLogFilePath());
      },
    },
  ]);

  if (existingMenu) {
    existingMenu.append(new MenuItem({ label: 'Debug', submenu: debugSubmenu }));
    Menu.setApplicationMenu(existingMenu);
  } else {
    const menu = Menu.buildFromTemplate([{ label: 'Debug', submenu: debugSubmenu }]);
    Menu.setApplicationMenu(menu);
  }
}

export function initDebugMode(appConfig: { productName?: string; homepageURL?: string }): void {
  hookConsole();

  writeDebugLog('INFO', '=== Debug Session Started ===');
  writeDebugLog('INFO', {
    productName: appConfig.productName,
    homepageURL: appConfig.homepageURL,
    appVersion: app.getVersion(),
    isPackaged: app.isPackaged,
    platform: process.platform,
    arch: process.arch,
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node,
    logFile: getLogFilePath(),
  });

  process.on('uncaughtException', (err) => {
    writeDebugLog('FATAL', 'uncaughtException', err);
  });

  process.on('unhandledRejection', (reason) => {
    writeDebugLog('FATAL', 'unhandledRejection', reason);
  });

  app.on('child-process-gone', (_event, details) => {
    writeDebugLog(
      'ERROR',
      `child-process-gone type=${details.type} reason=${details.reason} exitCode=${details.exitCode} name=${details.name ?? ''}`
    );
  });

  app.on('browser-window-created', (_event, win) => {
    win.on('unresponsive', () => {
      writeDebugLog('WARN', `Window became unresponsive: title="${win.getTitle()}"`);
    });
    win.on('responsive', () => {
      writeDebugLog('INFO', `Window became responsive again: title="${win.getTitle()}"`);
    });
  });

  app.on('web-contents-created', (_event, contents) => {
    attachWebContentsDebugging(contents);
  });

  void app.whenReady().then(() => {
    session.defaultSession.webRequest.onErrorOccurred((details) => {
      if (details.error !== 'net::ERR_ABORTED') {
        writeDebugLog('NET_ERROR', `${details.resourceType} ${details.error} url=${details.url}`);
      }
    });
    addDebugMenu();
  });
}
