import { state } from './state.js';

let stageViewport = null;
let geminiResultWrap = null;
let stageQueryResultWrap = null;
let stageTabDdl = null;
let stageTabIndexes = null;
let stageTabDiagram = null;
let stageTabAi = null;
let stageTabQuery = null;
let copyStageBtn = null;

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
  if (!stageViewport) stageViewport = document.getElementById('geminiResultContent');
  if (!stageViewport) return;
  stageViewport.className = 'gemini-result-content';
  if (isPlaceholder) stageViewport.classList.add('placeholder');
  if (isDiagram) stageViewport.classList.add('diagram-container');
  stageViewport.innerHTML = content;
}

export function setStageText(text) {
  if (!stageViewport) stageViewport = document.getElementById('geminiResultContent');
  if (!stageViewport) return;
  stageViewport.className = 'gemini-result-content';
  stageViewport.textContent = text;
}

export function getStageViewport() {
  if (!stageViewport) stageViewport = document.getElementById('geminiResultContent');
  return stageViewport;
}

export function initStage() {
  stageViewport = document.getElementById('geminiResultContent');
  geminiResultWrap = document.getElementById('geminiResult');
  stageQueryResultWrap = document.getElementById('stageQueryResultWrap');
  stageTabDdl = document.getElementById('stageTabDdl');
  stageTabIndexes = document.getElementById('showIndexesBtn');
  stageTabDiagram = document.getElementById('showDiagramBtn');
  stageTabAi = document.getElementById('stageTabAi');
  stageTabQuery = document.getElementById('stageTabQuery');
  copyStageBtn = document.getElementById('copyStageContentBtn');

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
