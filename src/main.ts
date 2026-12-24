import { app, BrowserWindow, Menu, net, session } from 'electron';
import electronUnhandled from 'electron-unhandled';
import { readFileSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import { getDeviceUid, getDeviceType } from './deviceManager.js';
import { initDebugMode } from './debugHelper.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const appConfigPath = join(__dirname, '..', 'app-config.json');
const appConfig = JSON.parse(readFileSync(appConfigPath, 'utf8'));
const CUSTOM_USER_AGENT = 'Testpress Desktop Application';

electronUnhandled({
  showDialog: true,
  logger: (err: Error) => {
    console.error('Unhandled error:', err);
  },
});
app.commandLine.appendSwitch('enable-widevine-cdm');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
let mainWindow: BrowserWindow;

const allowDevTools = true;

initDebugMode(appConfig);

const windowOptions = {
  title: appConfig.productName,
  width: 1200,
  height: 800,
  webPreferences: {
    nodeIntegration: false,
    sandbox: true,
    contextIsolation: true,
    webSecurity: true,
    plugins: true,
    devTools: allowDevTools,
  },
};

function setCustomUserAgent(webContents: Electron.WebContents) {
  const baseUA = webContents.getUserAgent();
  if (!baseUA.includes(CUSTOM_USER_AGENT)) {
    webContents.setUserAgent(`${baseUA} ${CUSTOM_USER_AGENT}`);
  }
}

function setupDeviceHeaders(webContents: Electron.WebContents) {
  const deviceUid = getDeviceUid();
  const deviceType = getDeviceType();
  const allowedOrigin = new URL(appConfig.homepageURL).origin;

  webContents.session.webRequest.onBeforeSendHeaders((details, callback) => {
    try {
      const requestUrl = new URL(details.url);

      if (requestUrl.origin === allowedOrigin) {
        details.requestHeaders['X-Device-UID'] = deviceUid;
        details.requestHeaders['X-Device-Type'] = deviceType;

        const uaKey = Object.keys(details.requestHeaders).find(key => key.toLowerCase() === 'user-agent') || 'User-Agent';
        const userAgent = details.requestHeaders[uaKey];
        if (userAgent && !userAgent.includes(CUSTOM_USER_AGENT)) {
          details.requestHeaders[uaKey] = `${userAgent} ${CUSTOM_USER_AGENT}`;
        }
      }
    }
    catch (error) {
      console.error(`[HeaderManager] Failed to parse request URL: ${details.url}`, error);
    }

    callback({ requestHeaders: details.requestHeaders });
  });
}

const GOOGLE_LOGIN_URL_PREFIX = 'https://accounts.google.com/';
function createWindow() {
  mainWindow = new BrowserWindow(windowOptions);
  mainWindow.setContentProtection(true);

  let lastAttemptedUrl = appConfig.homepageURL;

  const isHttpUrl = (targetUrl: string) =>
    targetUrl.startsWith('https://') || targetUrl.startsWith('http://');

  mainWindow.webContents.on('did-start-navigation', (_event, navigationUrl, _isInPlace, isMainFrame) => {
    if (isMainFrame && isHttpUrl(navigationUrl)) {
      lastAttemptedUrl = navigationUrl;
    }
  });

  mainWindow.webContents.on('did-fail-load', (_event, errorCode, _errorDescription, validatedURL, isMainFrame) => {
    if (!isMainFrame || errorCode === -3 || validatedURL.startsWith('file://')) {
      return;
    }
    if (isHttpUrl(validatedURL)) {
      lastAttemptedUrl = validatedURL;
    }
    const isOnline = net.isOnline();
    const targetPage = isOnline ? 'error.html' : 'offline.html';
    const query: Record<string, string> = isOnline
      ? { retryUrl: lastAttemptedUrl, homepageUrl: appConfig.homepageURL }
      : { retryUrl: lastAttemptedUrl };
    mainWindow.loadFile(join(__dirname, '..', 'public', targetPage), { query });
  });

  setCustomUserAgent(mainWindow.webContents);
  setupDeviceHeaders(mainWindow.webContents);

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith(GOOGLE_LOGIN_URL_PREFIX)) {
      return { action: 'allow', overrideBrowserWindowOptions: { webPreferences: { ...windowOptions.webPreferences } } };
    }

    return {
      action: 'allow',
      overrideBrowserWindowOptions: {
        ...windowOptions,
        parent: mainWindow,
        modal: false,
        show: true,
      },
    };
  });

  mainWindow.webContents.on('did-create-window', (childWindow, details) => {
      childWindow.setContentProtection(true);
      if (!details.url.startsWith(GOOGLE_LOGIN_URL_PREFIX)) {
        setCustomUserAgent(childWindow.webContents);
      }
  });

  mainWindow.loadURL(appConfig.homepageURL);
}

function disableDevToolsMenu() {
  const menu = Menu.getApplicationMenu();
  if (!menu) return;
  for (const item of menu.items) {
    for (const sub of item.submenu?.items ?? []) {
      if (String(sub.role).toLowerCase() === 'toggledevtools') { sub.enabled = false; }
    }
  }
  Menu.setApplicationMenu(menu);
}

if (!allowDevTools) {
  app.on('web-contents-created', (_e, c) => {
    c.on('devtools-opened', () => c.closeDevTools());
  });
}

app.whenReady().then(() => {
  if (!allowDevTools) {
    disableDevToolsMenu();
  }
  app.userAgentFallback = `${session.defaultSession.getUserAgent()} ${CUSTOM_USER_AGENT}`;
  createWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
