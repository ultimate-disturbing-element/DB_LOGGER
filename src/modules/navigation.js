// ================= TOP NAVIGATION & DOCK TABS =================

export function initNavigation() {
  // Top Tabs: Studio Schema vs Compare & Diff
  const navTabSchema = document.getElementById('navTabSchema');
  const navTabCompare = document.getElementById('navTabCompare');
  const viewSchema = document.getElementById('viewSchema');
  const viewCompare = document.getElementById('viewCompare');

  function switchMainView(viewName) {
    if (navTabSchema) navTabSchema.classList.toggle('active', viewName === 'schema');
    if (navTabCompare) navTabCompare.classList.toggle('active', viewName === 'compare');

    if (viewSchema) {
      viewSchema.classList.toggle('active', viewName === 'schema');
      if (viewName === 'schema') viewSchema.removeAttribute('hidden');
      else viewSchema.setAttribute('hidden', '');
    }
    if (viewCompare) {
      viewCompare.classList.toggle('active', viewName === 'compare');
      if (viewName === 'compare') viewCompare.removeAttribute('hidden');
      else viewCompare.setAttribute('hidden', '');
    }
  }

  if (navTabSchema) navTabSchema.addEventListener('click', () => switchMainView('schema'));
  if (navTabCompare) navTabCompare.addEventListener('click', () => switchMainView('compare'));

  // Right Dock Tabs: Ask Gemini vs Query Console
  const dockTabAi = document.getElementById('dockTabAi');
  const dockTabQuery = document.getElementById('dockTabQuery');
  const dockPaneAi = document.getElementById('dockPaneAi');
  const dockPaneQuery = document.getElementById('dockPaneQuery');

  function switchDockTab(tabName) {
    if (dockTabAi) dockTabAi.classList.toggle('active', tabName === 'ai');
    if (dockTabQuery) dockTabQuery.classList.toggle('active', tabName === 'query');

    if (dockPaneAi) {
      dockPaneAi.classList.toggle('active', tabName === 'ai');
      if (tabName === 'ai') dockPaneAi.removeAttribute('hidden');
      else dockPaneAi.setAttribute('hidden', '');
    }
    if (dockPaneQuery) {
      dockPaneQuery.classList.toggle('active', tabName === 'query');
      if (tabName === 'query') dockPaneQuery.removeAttribute('hidden');
      else dockPaneQuery.setAttribute('hidden', '');
    }
  }

  if (dockTabAi) dockTabAi.addEventListener('click', () => switchDockTab('ai'));
  if (dockTabQuery) dockTabQuery.addEventListener('click', () => switchDockTab('query'));
}
