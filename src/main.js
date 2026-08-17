// ================= APPLICATION ENTRY POINT =================
import { renderHeader } from './components/Header.js';
import { renderStudioView } from './components/StudioView.js';
import { renderCompareView } from './components/CompareView.js';
import { renderAiSettingsModal } from './components/AiSettingsModal.js';

import { initNavigation } from './modules/navigation.js';
import { initStage } from './modules/stage.js';
import { initAiSettings } from './modules/ai-settings.js';
import { initExplorer } from './modules/explorer.js';
import { initAiAssistant } from './modules/ai-assistant.js';
import { initQueryConsole } from './modules/query-console.js';
import { initCompare } from './modules/compare.js';

// Mount modular components into the DOM
function mountApp() {
  const app = document.getElementById('app');
  if (!app) return;

  app.innerHTML = `
    ${renderHeader()}
    <div class="studio-body">
      ${renderStudioView()}
      ${renderCompareView()}
    </div>
    ${renderAiSettingsModal()}
  `;
}

// 1. Mount components
mountApp();

// 2. Initialize feature controllers & event listeners
initNavigation();
initStage();
initAiSettings();
initExplorer();
initAiAssistant();
initQueryConsole();
initCompare();
