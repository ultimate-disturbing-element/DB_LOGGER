// ================= APPLICATION ENTRY POINT =================
import { initNavigation } from './modules/navigation.js';
import { initStage } from './modules/stage.js';
import { initAiSettings } from './modules/ai-settings.js';
import { initExplorer } from './modules/explorer.js';
import { initAiAssistant } from './modules/ai-assistant.js';
import { initQueryConsole } from './modules/query-console.js';
import { initCompare } from './modules/compare.js';

// Initialize all features
initNavigation();
initStage();
initAiSettings();
initExplorer();
initAiAssistant();
initQueryConsole();
initCompare();
