import { state } from './state.js';

const stageViewport = document.getElementById('geminiResultContent');
const geminiResultWrap = document.getElementById('geminiResult');
const stageQueryResultWrap = document.getElementById('stageQueryResultWrap');
const stageTabDdl = document.getElementById('stageTabDdl');
const stageTabIndexes = document.getElementById('showIndexesBtn');
const stageTabDiagram = document.getElementById('showDiagramBtn');
const stageTabAi = document.getElementById('stageTabAi');
const stageTabQuery = document.getElementById('stageTabQuery');
const copyStageBtn = document.getElementById('copyStageContentBtn');

export function setStageMode(stage) {
  state.activeStage = stage;
  const tabs = [stageTabDdl, stageTabIndexes, stageTabDiagram, stageTabAi, stageTabQuery];
  tabs.forEach((tab) => {
    if (tab) tab.classList.toggle('active', tab.dataset.stage === stage);
  });

  const isQuery = stage === 'query';
  if (stageQueryResultWrap) stageQueryResultWrap.hidden = !isQuery;
  if (geminiResultWrap) geminiResultWrap.hidden = isQuery;
}

export function renderStageContent(content, isPlaceholder = false, isDiagram = false) {
  if (!stageViewport) return;
  stageViewport.className = 'gemini-result-content';
  if (isPlaceholder) stageViewport.classList.add('placeholder');
  if (isDiagram) stageViewport.classList.add('diagram-container');
  stageViewport.innerHTML = content;
}

export function setStageText(text) {
  if (!stageViewport) return;
  stageViewport.className = 'gemini-result-content';
  stageViewport.textContent = text;
}

export function getStageViewport() {
  return stageViewport;
}

export function initStage() {
  if (copyStageBtn) {
    copyStageBtn.addEventListener('click', async () => {
      let textToCopy = '';
      if (state.activeStage === 'query') {
        const table = document.querySelector('.query-result-table');
        textToCopy = table ? table.innerText : '';
      } else {
        textToCopy = stageViewport?.textContent || '';
      }
      if (!textToCopy.trim()) return;
      try {
        await navigator.clipboard.writeText(textToCopy);
        const originalHtml = copyStageBtn.innerHTML;
        copyStageBtn.textContent = '✓ Copied!';
        setTimeout(() => {
          copyStageBtn.innerHTML = originalHtml;
        }, 2000);
      } catch (e) {
        console.error('Failed to copy', e);
      }
    });
  }

  if (stageTabAi) {
    stageTabAi.addEventListener('click', () => {
      setStageMode('ai');
      if (state.lastAiResponse) {
        setStageText(state.lastAiResponse);
      } else {
        renderStageContent(
          'No AI analysis generated yet. Use Ask Gemini on the right to analyze schema.',
          true
        );
      }
    });
  }

  if (stageTabQuery) {
    stageTabQuery.addEventListener('click', () => {
      setStageMode('query');
    });
  }
}
