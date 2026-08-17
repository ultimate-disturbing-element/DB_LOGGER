import { renderExplorerSidebar } from './ExplorerSidebar.js';
import { renderStageCanvas } from './StageCanvas.js';
import { renderRightDock } from './RightDock.js';

export function renderStudioView() {
  return `
    <section id="viewSchema" class="studio-view active">
      ${renderExplorerSidebar()}
      ${renderStageCanvas()}
      ${renderRightDock()}
    </section>
  `;
}
