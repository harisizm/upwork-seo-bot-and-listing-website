import { app, BrowserWindow, ipcMain } from 'electron';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { campaignManager } from '../services/campaignManager.js';
import { indexerCampaignManager } from '../services/indexerCampaignManager.js';
import { upworkCampaignManager } from '../services/upworkCampaignManager.js';
import { initializeDefaultGPTAccount } from '../services/initializeGPTAccounts.js';
import './ipcHandlers.js'; // This registers all IPC handlers
import { testChatGPTScraper, testCookieLoading, quickTest, mockTest } from '../services/testScript.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow;

// Function to run tests (moved from top level)
async function runTests() {
  console.log('\n🔧 ===== RUNNING TESTS =====');

  try {
    // First, fix the cookies.json file if needed
    await fixCookiesFile();

    // Create test-results directory if it doesn't exist
    const testResultsDir = path.join(process.cwd(), 'test-results');
    if (!fs.existsSync(testResultsDir)) {
      fs.mkdirSync(testResultsDir, { recursive: true });
      console.log('✅ Created test-results directory');
    }

    // Run tests based on command line argument
    const testType = process.argv[2] || 'none';

    switch (testType) {
      case 'test-full':
        console.log('Running full test suite...');
        await testChatGPTScraper();
        break;
      case 'test-cookie':
        console.log('Testing cookie loading...');
        await testCookieLoading();
        break;
      case 'test-quick':
        console.log('Running quick test...');
        await quickTest();
        break;
      case 'test-mock':
        console.log('Running mock test...');
        await mockTest();
        break;
      case 'test-all':
        console.log('Running all tests...');
        await testChatGPTScraper();
        await testCookieLoading();
        await quickTest();
        await mockTest();
        break;
      default:
        console.log('No tests requested. Use command line args: test-full, test-cookie, test-quick, test-mock, or test-all');
        break;
    }
  } catch (error) {
    console.error('❌ Test execution failed:', error);
  }
}

// Function to fix cookies.json file structure
async function fixCookiesFile() {
  try {
    const userDataPath = app.getPath('userData');
    const cookiesPath = path.join(userDataPath, 'cookies.json');
    const altCookiesPath = path.join(process.cwd(), 'cookies.json');

    // Check which path has the file
    let targetPath = null;
    if (fs.existsSync(cookiesPath)) {
      targetPath = cookiesPath;
    } else if (fs.existsSync(altCookiesPath)) {
      targetPath = altCookiesPath;
    }

    if (!targetPath) {
      console.log('⚠️ No cookies.json file found. Creating template...');

      // Create a template cookies.json file
      const template = {
        "sessionToken": "PASTE_YOUR_CHATGPT_SESSION_TOKEN_HERE",
        "__Secure-next-auth.session-token": "eyJhbGciOiJkaXIiLCJlbmMiOiJBMjU2R0NNIn0..jVdcO6cVzKzb06b4._LOwCAQtVIIt_6xklU6tL8Iy_tDGGgwO8j4yGtYSj7Bl-ZM3L_7Eq9_iEMi0JSzoGfqey2NpKML-hk4U6q_2UP8-PDjXKTljiZcM6ygrGN-JJNnRJjs8WBrXYLWN3B7IBrGDvQxy7nMR-XJu_nW94PM2tCTwrbxE3SOnDfRiY2PEsnSDldYPzAEveW9dMIvCp-6FrmWlZt0OvtuFGs3y2EWXfeG-SUMyIXytAzZwfpcwsIF30DF1KBRdtOz4BFofqSOQUfi5GSQXnLM_eUspwQEAq79p4aeVHfgLeh0DoNmEAG9Hgf1DtmfAZ0H_l3SJbi4su_DO73cdjZbYbbe60E9EejGLYPdsvOb9-F8fAB2cPskP-NT01sVXYSdrhkl_-bmf8FhMHQ9C8UvzTPlFOZSH83Fu6ErMRnoRp245Qju1ZKxY9zOMg04sSGGNnTT_AahQ4dAaG3MtuFF2679LKW_jKslVXxbfSxegbbHvByRYeXr9ETnxFuJa_SJxxYg6vQsvZ_7AWv-zpQ28t9q7-XFPN3QbRDbpH7sdAsU0654m0RYmpHHbFLc7kwiCZSvNGR_Wc-fU-dyYnKMpE3XUTA1WXxqfPLrr22RE-hKh1gmg9GSmceILpBKvkhCb8HrRrftkq9v2e5lszjjzbfrIqrMhrCWbjGUhFKzxo23YRnnwNyX81cw1PKP_6VUd8M1bIKH5dUAX57IQhxbcagrFm3R2R9EIFwleadlUtxySC_cqe6dcQraMWC9XZk_cVvYYYxveeKpQe45uGYGG-0dH90L7x-u_iAmY1TDxCNjIJ6S7A4vBpfbfL4hIoNi1ksRj96E6tRbBD2HeIxg1z-VDXwr1bjXoOyBAMiEmC0MvkSY4jfgiIAnCBzV4_Sh-lFW12H0G5fldV_e4ISV_wTxa-PGHfKzFjnxJqRGe3KnCaKLi8UrftqkjswHMqWHL88IqlR_TKqtxNNd-Bzc868HGjAiO6cVITbO_FqEkcQAndXzcXoqVOeaHzVdTIfXxUEotuLRrhjiPlVuZx93iaO_Ye-nsRksElRI1TjAmOHRh43oWPagy44V11sB6tSMM53wbhnc1fsrVRtYCs9A98YaN5x_e5BnhQrCWd5ny3BYq1QxVTnCgTRhnvoJ9LSSzU0o-O1nvSlrgFgTal7Wd_E1Pv33unOWm-5rq3ZQMpCc7B0eVHL9QFdDhGB9L05SRfbeiAjECW81cewMGJK7oJQ2Pt9ZKncuNdAw06Mi89h0BrPexeAuxlnF_NJNHQ22EHrDGJKib6yIF-YDrApAT9Ey7T6vKcQK3HGVcTdeKIG0yZPcSRWF0l1jmkPI6a7ewQMafaddpsTK0Mrgo17Vpc2Wke20XlaXlVQAwKmRuvY_eykJR3EIc8fnnf1yFhdDBARaE_YicV8j2bwIfY0Y4kyb1gjsrrHvgrs_5U9ATqbU3CD4UbgfDa7x1oRnC77QppzpSYCN4vjkoYw-8KETkW5_sPt7hDn9a7vk2AtksBkOnDmpiVHKecl6FmYDsZpHbaYuefz_yzZL7Y08xwvJObWUA27n9B9w8d_jG6p9NbiJtB18yQS7Vn1udcsi6l9mLzsmy1H1RUNgRgqaCs4jTFhyKyS-mQGYypIPxXWQZn5z9DGjjhlkIL6V75eyWFsGeSZzOK_G9NU7vVQ9Vvysk8pLg-_sPB8AY7oYhoVtNTP1UMbdQrn_nOa_BPIVdfZSqnDixN5Kxt3iqun9XapRhPuXTZmIF_nT9LJRK7YrHYlL24IrhKiNTyPHgTM01a84esTQUWNz95V-tOSZ2Z3PyHr1zQ4DHghum3JxRJmgGkl-5UFBqu16vL81JIymxIsRnXOcgmcThacm1guwc0_tBERb9ckFEngB15nnfs9pQ7nqVJB7K3HT0UQewoXDyJ-i-bwmOuxQXFN4vSdoMoQZgKLzJCwvmCMMG84EgurC77IRrzIx82r2Pq9z2kXY4PjKicLD5V-bzxzirQimCng0q5TkhV-3LXaDR4Vb6fIBeskpsIgdv2kur_LYWVZLscgq6XGimpNMbI1b84Jx9c7vJnbaHGezQzWSCikE4jyb1BhHqiLnBBm7PJyC58FxES24o42bfLxCYYpvq-iQvF2m7PwtLuQg04xlphAajZ2EGvOvXDholdpuDsSksCAKsN_TpMiGxKHepu08x4gk_Yn37AZkk9krtgTj-huRLNuGFcPnH5QJrBtsn2Sjlr6iRiBHz7_d-n2HmBroJ9_uMRqbrjF3qSvhofNaUe3lW1UalglN6zH5u_X9yqsvVGx8vvBx0d3jNC3kvELFQRiByJrdN7jXj8X_iRd7O-8F_TGQOGIMVG2I3QYpCpfQNxFStksvplix8HQoYhhJ2OepKiKJEkJhxyVfyhvqZr1ZQlc3-xKtgPd8TAaq1jZSK49ddW2EH5QeYf9pkFJz8XcDiefxojW8g3sT87KxdjOCljYDd_8RlsWV2gWOsH6YLpHx-dRsRn5Nb8XEhhDPGjdYkogqJQwOklO23uXE5ApCdsxEEX4KP-FT_uU3bUi2TOL_DdXKGrfAqX84i-25-JYnIskn--O9V3WsfQRReuJd0S5LTlgQ102AAR7SByNVkAU0LpG18n0BKbgv0isxBbP43ypAq7WCiJHTf-HZlJt_kcacLmQrp1DlFqt-xNfporqKzMoCGoP_f3m7NgQinTR3hA3EZAfXjBozUpZ1Rrbi2D9TlbVQqrPmsaPXoZs999HjBdthk80nZV1mL8l2IzGdNph_Rk6WSwhvGd911McpC7Vb_1WUZX0C5ESqG1h1OseH_jAoMztWpPUl3Z5Utxg00v8F4m8HzemyXvpMWwsh9ctrVqC0KOeXxKkeQ7IUAXaBVvdS7PAGxbpyhj_UR83CmxFpSGGlPOChvLUXxMA5i8ByPhNArnFLuBOf0zmSb0pLg4wNdEMcHRWJcTh8PdcrFXVQX5vMmZaturbxRffdvEcLYyIUWetzA536zxpJkHwGmBl9MT_9pipquQJCZNtFFRbVyecVqnDWBV07KCthSZussgfTX_FY_pkzQ-jGgeBBZ8h-2vVRNKXgZ4Y1WUvtPGWhvVgYSgdTe5GSmL_kZXxcI2BYpr-KSlSFtnNzsspqC4QcEFP69oZJ9n7xhl2Vpo8sFON3RYY_kI5eRfCstc2_fb-Xso3ch6deP0UsGkvePQXTg7f8Zl6Gwodmh25av8y7rN3px2tqjr8mPWKDTtKDGwxSmy2DkwHa8WMaAuWCP2FXZTywvI2SwkbWCAtLNVwOUDxMT7SpLVfgekAfOwYN3QymVjOYlVZsDVfba1MTEjQ605RFYBYRx_fjOJapRQPgn9Gi3lINXeR4ZXvEHbBVgrGhAcY_OShDUdiffRVZgFjPwZ0KtJ9U3Ox581MeeOhlkMVOAmLTXgeXU1YMQ4alvzLnIQUGe3Eyx2bQB8JJjRDjsgzf9nfDLTX-vv8lkXhW_BGxweqDesbnAddfZSumIWK4MNNpbFV14HQ8A1_Te9Ge_0dQwSEHHEX83gP8rlHAofHAcA4NA1WIu8O6_3qwDgXW1Q3OmwKpsy1JvYtq-2nz7sFXkddWIV7jytOJy9qozN1i-mbZ4iTUJfl9drXdlhz9r_C_vxU7wjeK3koX5zw8urTTZ8oHDf6JtMu6WQ32Wyz97hvBbWpg8qgRl_64Ln3aHN5PeyhVOofUgGIHgSxeoU3vlgROwex0zmjW5YqVi1t-VkXpnSjQVlQqBvoRRyDuAuZPpBGV8PYg8iTYexTLoBkRB3uyC1kQAdgAwhBOU9nGA61R0PWfsjgOCqu5nz30X4p5guESMnMTVIk2Lnxz9hqHiWUGo_OqvkPWPqkJ9q6pWwUaFYG0JMjwRicC"
      };

      // Save to current directory
      fs.writeFileSync(altCookiesPath, JSON.stringify(template, null, 2));
      console.log(`📝 Created template cookies.json at: ${altCookiesPath}`);
      console.log('⚠️ Please edit the file and add your ChatGPT session token!');
      console.log('\nTo get your session token:');
      console.log('1. Open ChatGPT in your browser');
      console.log('2. Open Developer Tools (F12)');
      console.log('3. Go to Application tab > Cookies > https://chatgpt.com');
      console.log('4. Find "__Secure-next-auth.session-token" and copy its value');
      console.log('5. Paste it in the cookies.json file\n');
      return false;
    }

    // Read and check the structure
    const data = fs.readFileSync(targetPath, 'utf-8');
    let cookies;

    try {
      cookies = JSON.parse(data);
    } catch (e) {
      console.error('❌ Invalid JSON in cookies.json');
      return false;
    }

    // Check if it's an array (wrong structure)
    if (Array.isArray(cookies)) {
      console.log('⚠️ cookies.json has wrong structure (array). Fixing...');

      // Check if it might be browser cookies export
      let sessionToken = null;

      // Try to find session token in array of cookies
      for (const cookie of cookies) {
        if (cookie.name === '__Secure-next-auth.session-token' ||
          cookie.name === 'sessionToken') {
          sessionToken = cookie.value;
          break;
        }
      }

      if (sessionToken) {
        // Found token, create proper structure
        const fixedCookies = {
          "sessionToken": sessionToken,
          "__Secure-next-auth.session-token": sessionToken
        };

        // Backup old file
        const backupPath = targetPath + '.backup';
        fs.copyFileSync(targetPath, backupPath);
        console.log(`📦 Backed up old cookies.json to: ${backupPath}`);

        // Write fixed structure
        fs.writeFileSync(targetPath, JSON.stringify(fixedCookies, null, 2));
        console.log('✅ Fixed cookies.json structure');
        return true;
      } else {
        console.error('❌ Could not find session token in cookies array');
        console.log('Creating template file...');

        const template = {
          "sessionToken": "PASTE_YOUR_CHATGPT_SESSION_TOKEN_HERE",
          "__Secure-next-auth.session-token": "PASTE_YOUR_CHATGPT_SESSION_TOKEN_HERE"
        };

        // Backup old file
        const backupPath = targetPath + '.backup';
        fs.copyFileSync(targetPath, backupPath);
        console.log(`📦 Backed up old cookies.json to: ${backupPath}`);

        fs.writeFileSync(targetPath, JSON.stringify(template, null, 2));
        console.log('⚠️ Please edit cookies.json and add your ChatGPT session token!');
        return false;
      }
    }

    // Check if it has the required fields
    if (!cookies.sessionToken && !cookies['__Secure-next-auth.session-token']) {
      console.log('⚠️ cookies.json missing required fields. Adding template...');

      // Add the required fields
      cookies.sessionToken = cookies.sessionToken || "PASTE_YOUR_CHATGPT_SESSION_TOKEN_HERE";
      cookies['__Secure-next-auth.session-token'] = cookies['__Secure-next-auth.session-token'] || "PASTE_YOUR_CHATGPT_SESSION_TOKEN_HERE";

      fs.writeFileSync(targetPath, JSON.stringify(cookies, null, 2));
      console.log('⚠️ Please edit cookies.json and add your ChatGPT session token!');
      return false;
    }

    console.log('✅ cookies.json structure is correct');
    return true;

  } catch (error) {
    console.error('❌ Error fixing cookies file:', error);
    return false;
  }
}

function resolvePreloadPath() {
  // Prefer the CommonJS-bundled preload generated by Vite
  const builtPreload = path.join(__dirname, '../preload/preload.js');
  if (fs.existsSync(builtPreload)) {
    return builtPreload;
  }

  // Fallback to a local preload next to main (may be ESM)
  const localPreload = path.join(__dirname, 'preload.js');
  if (fs.existsSync(localPreload)) {
    return localPreload;
  }

  // Last resort: try project root preload (packaged builds sometimes include it)
  return path.resolve(__dirname, '../../preload.js');
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1200,
    minHeight: 700,
    backgroundColor: '#000000',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: resolvePreloadPath()
    },
    frame: true,
    show: false
  });

  // Load the app
  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
    setupDevTools();
  } else if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:5173');
    setupDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  }

  // Setup DevTools with error suppression
  function setupDevTools() {
    // Open DevTools
    // mainWindow.webContents.openDevTools();

    // Suppress autofill errors in console
    mainWindow.webContents.on('console-message', (event, level, message, line, sourceId) => {
      // Filter out Autofill errors
      if (message.includes('Autofill.enable') ||
        message.includes('Autofill.setAddresses') ||
        message.includes("wasn't found")) {
        event.preventDefault();
        return;
      }

      // Log other console messages normally (optional)
      if (level === 2) { // Error level
        console.error(`Console Error: ${message}`);
      }
    });
  }

  // Show window when ready
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  // Initialize default GPT account
  await initializeDefaultGPTAccount();

  // Run tests if requested
  // await runTests();

  // Create window
  createWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// Events forwarding to renderer
campaignManager.on('log', (evt) => {
  const windows = BrowserWindow.getAllWindows();
  windows.forEach(win => {
    if (win && !win.isDestroyed()) {
      win.webContents.send('log:message', evt);
    }
  });
});

campaignManager.on('status', (evt) => {
  const windows = BrowserWindow.getAllWindows();
  windows.forEach(win => {
    if (win && !win.isDestroyed()) {
      win.webContents.send('campaign:status', evt);
    }
  });
});

campaignManager.on('progress', (evt) => {
  const windows = BrowserWindow.getAllWindows();
  windows.forEach(win => {
    if (win && !win.isDestroyed()) {
      win.webContents.send('campaign:progress', evt);
    }
  });
});

// Indexer campaign events forwarding to renderer
indexerCampaignManager.on('log', (evt) => {
  const windows = BrowserWindow.getAllWindows();
  windows.forEach(win => {
    if (win && !win.isDestroyed()) {
      win.webContents.send('log:message', evt);
    }
  });
});

indexerCampaignManager.on('status', (evt) => {
  const windows = BrowserWindow.getAllWindows();
  windows.forEach(win => {
    if (win && !win.isDestroyed()) {
      win.webContents.send('indexer-campaign:status', evt);
    }
  });
});

// Upwork campaign events forwarding to renderer
upworkCampaignManager.on('log', (evt) => {
  const windows = BrowserWindow.getAllWindows();
  windows.forEach(win => {
    if (win && !win.isDestroyed()) {
      win.webContents.send('log:message', evt);
    }
  });
});

upworkCampaignManager.on('status', (evt) => {
  const windows = BrowserWindow.getAllWindows();
  windows.forEach(win => {
    if (win && !win.isDestroyed()) {
      win.webContents.send('upwork-campaign:status', evt);
    }
  });
});

upworkCampaignManager.on('progress', (evt) => {
  const windows = BrowserWindow.getAllWindows();
  windows.forEach(win => {
    if (win && !win.isDestroyed()) {
      win.webContents.send('campaign:progress', evt);
    }
  });
});

upworkCampaignManager.on('job-viable', (evt) => {
  const windows = BrowserWindow.getAllWindows();
  windows.forEach(win => {
    if (win && !win.isDestroyed()) {
      win.webContents.send('job:viable', evt);
    }
  });
});

// Error handling
process.on('uncaughtException', (error) => {
  console.error('❌ Uncaught Exception:', error);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ Unhandled Rejection at:', promise, 'reason:', reason);
});