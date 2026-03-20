const { app, BrowserWindow, ipcMain, desktopCapturer, Tray, Menu, nativeImage, shell, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const OpenAI = require('openai');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

let mainWindow;
let tray;
let openai;

function createOpenAIClient() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey === 'your-openai-api-key-here') {
    console.warn('OpenAI API key not configured. Set OPENAI_API_KEY in .env');
    return null;
  }
  return new OpenAI({ apiKey });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 440,
    height: 720,
    x: 50,
    y: 80,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    resizable: true,
    minimizable: true,
    skipTaskbar: false,
    hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  mainWindow.setAlwaysOnTop(true, 'screen-saver');

  const isDev = !app.isPackaged;
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function createTray() {
  const icon = nativeImage.createEmpty();
  tray = new Tray(icon);
  tray.setToolTip('Live Advice Layer');

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Show/Hide',
      click: () => {
        if (mainWindow) {
          mainWindow.isVisible() ? mainWindow.hide() : mainWindow.show();
        }
      },
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => {
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);
  tray.on('click', () => {
    if (mainWindow) {
      mainWindow.isVisible() ? mainWindow.hide() : mainWindow.show();
    }
  });
}

// IPC: get desktop audio sources for system audio capture
ipcMain.handle('get-desktop-sources', async () => {
  const sources = await desktopCapturer.getSources({
    types: ['screen', 'window'],
    fetchWindowIcons: false,
  });
  return sources.map((s) => ({ id: s.id, name: s.name }));
});

// IPC: transcribe audio via Whisper
ipcMain.handle('transcribe-audio', async (_event, audioBuffer) => {
  if (!openai) return { text: '', error: 'OpenAI not configured' };

  try {
    const buffer = Buffer.from(audioBuffer);
    const file = new File([buffer], 'audio.webm', { type: 'audio/webm' });

    const response = await openai.audio.transcriptions.create({
      model: 'whisper-1',
      file,
      response_format: 'text',
    });

    return { text: response };
  } catch (err) {
    console.error('Whisper error:', err.message);
    return { text: '', error: err.message };
  }
});

// IPC: get AI advice from GPT-4o-mini
ipcMain.handle('get-advice', async (_event, transcript, context) => {
  if (!openai) return { suggestions: [], error: 'OpenAI not configured' };

  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: `You are an expert real-time meeting coach. You analyze live conversation transcripts and provide the user with highly actionable, detailed advice on what to say, when to interject, and how to navigate the discussion strategically.

Your output MUST be a JSON array of 3-5 suggestion objects. Each object has these fields:
- "type": one of "interjection", "response", "question", "strategic"
  - "interjection" = something the user should jump in and say NOW because the window is closing or a critical point needs addressing
  - "response" = a natural reply to what was just said
  - "question" = a probing or clarifying question the user should ask
  - "strategic" = behind-the-scenes coaching advice (NOT something to say out loud, but a tactical note)
- "text": the exact words the user could say verbatim (for interjection/response/question) or the coaching note (for strategic). Make these detailed and natural — full sentences, not bullet fragments.
- "rationale": a short 1-sentence explanation of WHY this is a good move right now
- "timing": (optional) "now", "next pause", or "when relevant" — when to deploy this

Guidelines:
- Read the room: detect tone, tension, agreement, confusion, or topics being glossed over
- If someone is dominating the conversation, suggest ways to reclaim the floor
- If a decision is being rushed, suggest slowing it down
- If there's an opportunity to add value or show expertise, flag it
- If you detect a question directed at the user (even implicitly), prioritize answering it
- Provide at least one "strategic" type insight per response
- Be specific to the actual conversation content — never give generic filler
- Vary the types across suggestions; don't return all the same type
- Keep "text" fields conversational and professional — things a real person would actually say
${context ? `\nMeeting context provided by the user: "${context}"` : ''}

Return ONLY valid JSON. No markdown, no explanation outside the array.`,
        },
        {
          role: 'user',
          content: `Live transcript (most recent conversation):\n\n"${transcript}"\n\nAnalyze this and give me 3-5 detailed suggestions.`,
        },
      ],
      temperature: 0.7,
      max_tokens: 800,
    });

    const content = response.choices[0]?.message?.content || '[]';
    let suggestions;
    try {
      const jsonMatch = content.match(/\[[\s\S]*\]/);
      suggestions = jsonMatch ? JSON.parse(jsonMatch[0]) : [];
    } catch {
      suggestions = [{ type: 'response', text: content, rationale: '', timing: '' }];
    }

    return { suggestions };
  } catch (err) {
    console.error('GPT error:', err.message);
    return { suggestions: [], error: err.message };
  }
});

// IPC: window controls
ipcMain.on('window-minimize', () => mainWindow?.minimize());
ipcMain.on('window-close', () => mainWindow?.hide());
ipcMain.on('window-toggle-pin', (_event, pinned) => {
  mainWindow?.setAlwaysOnTop(pinned, 'screen-saver');
});

// IPC: session log file operations
function getSessionsDir() {
  const dir = path.join(app.getPath('documents'), 'Live Advice Sessions');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

ipcMain.handle('save-session-log', async (_event, filename, content) => {
  try {
    const filePath = path.join(getSessionsDir(), filename);
    fs.writeFileSync(filePath, content, 'utf-8');
    return { success: true, path: filePath };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('get-sessions-dir', async () => {
  return getSessionsDir();
});

ipcMain.handle('open-sessions-folder', async () => {
  shell.openPath(getSessionsDir());
});

ipcMain.handle('export-session', async (_event, content) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    defaultPath: path.join(
      getSessionsDir(),
      `meeting-${new Date().toISOString().slice(0, 10)}.md`
    ),
    filters: [
      { name: 'Markdown', extensions: ['md'] },
      { name: 'Text', extensions: ['txt'] },
    ],
  });

  if (result.canceled) return { success: false, canceled: true };

  try {
    fs.writeFileSync(result.filePath, content, 'utf-8');
    return { success: true, path: result.filePath };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

app.whenReady().then(() => {
  openai = createOpenAIClient();
  createWindow();
  createTray();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (!mainWindow) createWindow();
});
