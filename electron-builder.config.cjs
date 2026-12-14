const config = require('./app-config.json');
const useGlobalSignEvSigning = process.env.TESTPRESS_GLOBALSIGN_EV_SIGNING === 'true';
const globalSignCertificateSha1 = process.env.TESTPRESS_GLOBALSIGN_EV_CERT_SHA1;

if (useGlobalSignEvSigning && !/^[0-9a-f]{40}$/i.test(globalSignCertificateSha1 || '')) {
  throw new Error('TESTPRESS_GLOBALSIGN_EV_CERT_SHA1 must be set to a valid SHA1 thumbprint for the EV signing POC.');
}

module.exports = {
  appId: config.appId,
  productName: config.productName,
  files: [
    "dist/**/*",
    "node_modules/**/*",
    "package.json",
    "assets/**/*",
    "public/**/*",
    "app-config.json"
  ],
  directories: {
    output: `release/${config.productName}`
  },
  afterPack: "scripts/evs-sign.js",
  // Keep CastLabs VMP signing before Electron Builder's Authenticode signing in the EV POC.
  ...(useGlobalSignEvSigning ? {} : { afterSign: "scripts/evs-sign.js" }),
  mac: {
    target: ["dmg"],
    category: "public.app-category.education",
    icon: "assets/icon.icns",
    hardenedRuntime: true,
    gatekeeperAssess: true,
    entitlements: "build/entitlements.mac.plist",
    entitlementsInherit: "build/entitlements.mac.inherit.plist",
    identity: config.identity,
    notarize: true
  },
  electronDownload: {
    "mirror": "https://github.com/castlabs/electron-releases/releases/download/v"
  },
  dmg: {
    sign: false
  },
  mas: {
    type: "distribution"
  },
  masDev: {
    type: "development"
  },
  win: {
    ...(useGlobalSignEvSigning ? {
      forceCodeSigning: true,
      signtoolOptions: {
        certificateSha1: globalSignCertificateSha1,
        signingHashAlgorithms: ["sha256"],
        rfc3161TimeStampServer: "http://timestamp.digicert.com"
      },
    } : {}),
    target: [
      {
        target: "nsis",
        arch: ["x64"]
      },
      {
        target: "appx",
        arch: ["x64"]
      }
    ],
    icon: "assets/icon.ico"
  },
  linux: {
    target: [
      {
        target: "deb",
        arch: ["x64"]
      },
      {
        target: "AppImage",
        arch: ["x64"]
      }
    ],
    category: "Education",
    maintainer: "Testpress <support@testpress.in>",
    icon: "assets/icon-linux.png"
  },
  deb: {
    compression: "gz"
  },
  appx: {
    identityName: config.appId,
    publisher: config.publisherId,
    publisherDisplayName: config.publisherDisplayName,
    displayName: config.productName,
  },
  nsis: {
    oneClick: true,
    createDesktopShortcut: true,
    createStartMenuShortcut: true,
    shortcutName: config.productName
  }
};
