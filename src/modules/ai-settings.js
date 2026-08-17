// ================= AI SETTINGS & MODAL =================

let aiModal = null;
let openAiBtn = null;
let closeAiBtn = null;
let saveAiBtn = null;
let geminiApiKeyInput = null;
let geminiModelInput = null;
let geminiUseEnv = null;
let toggleApiKeyBtn = null;
let headerAiLabel = null;
let headerAiModelTag = null;

const GEMINI_MASK = '***';
let savedGeminiKey = null;

export function loadGeminiSettings() {
  if (!geminiApiKeyInput) geminiApiKeyInput = document.getElementById('geminiApiKey');
  if (!geminiModelInput) geminiModelInput = document.getElementById('geminiModel');
  if (!geminiUseEnv) geminiUseEnv = document.getElementById('geminiUseEnv');

  const savedKey = localStorage.getItem('gemini_custom_api_key') || '';
  const savedModel = localStorage.getItem('gemini_custom_model') || '';
  const savedUseEnv = localStorage.getItem('gemini_use_env') === 'true';

  if (geminiApiKeyInput) geminiApiKeyInput.value = savedKey;
  if (geminiModelInput) geminiModelInput.value = savedModel;
  if (geminiUseEnv) geminiUseEnv.checked = savedUseEnv;

  updateGeminiSettingsUi();
}

export function updateGeminiSettingsUi() {
  if (!geminiApiKeyInput) geminiApiKeyInput = document.getElementById('geminiApiKey');
  if (!geminiModelInput) geminiModelInput = document.getElementById('geminiModel');
  if (!geminiUseEnv) geminiUseEnv = document.getElementById('geminiUseEnv');
  if (!headerAiLabel) headerAiLabel = document.getElementById('headerAiLabel');
  if (!headerAiModelTag) headerAiModelTag = document.getElementById('headerAiModelTag');
  if (!openAiBtn) openAiBtn = document.getElementById('openAiSettingsBtn');

  const useEnv = geminiUseEnv?.checked;
  if (useEnv) {
    if (geminiApiKeyInput && geminiApiKeyInput.value !== GEMINI_MASK) {
      savedGeminiKey = geminiApiKeyInput.value;
    }
    if (geminiApiKeyInput) {
      geminiApiKeyInput.disabled = true;
      geminiApiKeyInput.value = GEMINI_MASK;
      geminiApiKeyInput.type = 'text';
    }
    if (geminiModelInput) {
      geminiModelInput.disabled = true;
    }
    if (headerAiLabel) headerAiLabel.textContent = 'Gemini AI';
    if (headerAiModelTag) {
      headerAiModelTag.textContent = '.env model';
      headerAiModelTag.style.display = '';
    }
    if (openAiBtn) {
      openAiBtn.classList.remove('needs-key');
    }
  } else {
    if (geminiApiKeyInput) {
      geminiApiKeyInput.disabled = false;
      geminiApiKeyInput.type = 'password';
      if (savedGeminiKey !== null) {
        geminiApiKeyInput.value = savedGeminiKey;
        savedGeminiKey = null;
      }
    }
    if (geminiModelInput) {
      geminiModelInput.disabled = false;
    }

    const currentKey = geminiApiKeyInput ? geminiApiKeyInput.value.trim() : '';
    const hasKey = currentKey.length > 0 && currentKey !== GEMINI_MASK;

    if (!hasKey) {
      if (headerAiLabel) headerAiLabel.textContent = 'Set Gemini Key';
      if (headerAiModelTag) {
        headerAiModelTag.textContent = '';
        headerAiModelTag.style.display = 'none';
      }
      if (openAiBtn) {
        openAiBtn.classList.add('needs-key');
      }
    } else {
      if (headerAiLabel) headerAiLabel.textContent = 'Gemini AI';
      const model = (geminiModelInput?.value || '').trim() || 'gemini-2.5-flash';
      if (headerAiModelTag) {
        headerAiModelTag.textContent = model.replace('gemini-', '').replace('models/', '');
        headerAiModelTag.style.display = '';
      }
      if (openAiBtn) {
        openAiBtn.classList.remove('needs-key');
      }
    }
  }
}

export function saveGeminiSettings() {
  if (!geminiApiKeyInput) geminiApiKeyInput = document.getElementById('geminiApiKey');
  if (!geminiModelInput) geminiModelInput = document.getElementById('geminiModel');
  if (!geminiUseEnv) geminiUseEnv = document.getElementById('geminiUseEnv');

  const useEnv = geminiUseEnv?.checked || false;
  localStorage.setItem('gemini_use_env', String(useEnv));
  if (!useEnv) {
    if (geminiApiKeyInput && geminiApiKeyInput.value !== GEMINI_MASK) {
      localStorage.setItem('gemini_custom_api_key', geminiApiKeyInput.value.trim());
    }
    if (geminiModelInput) {
      localStorage.setItem('gemini_custom_model', geminiModelInput.value.trim());
    }
  }
  updateGeminiSettingsUi();
}

function closeAiModal() {
  if (!aiModal) aiModal = document.getElementById('aiSettingsModal');
  if (aiModal) {
    aiModal.hidden = true;
    aiModal.setAttribute('hidden', '');
  }
  saveGeminiSettings();
}

export function initAiSettings() {
  aiModal = document.getElementById('aiSettingsModal');
  openAiBtn = document.getElementById('openAiSettingsBtn');
  closeAiBtn = document.getElementById('closeAiModalBtn');
  saveAiBtn = document.getElementById('saveAiModalBtn');
  geminiApiKeyInput = document.getElementById('geminiApiKey');
  geminiModelInput = document.getElementById('geminiModel');
  geminiUseEnv = document.getElementById('geminiUseEnv');
  toggleApiKeyBtn = document.getElementById('toggleApiKeyBtn');
  headerAiLabel = document.getElementById('headerAiLabel');
  headerAiModelTag = document.getElementById('headerAiModelTag');

  if (openAiBtn && aiModal) {
    openAiBtn.addEventListener('click', () => {
      aiModal.hidden = false;
      aiModal.removeAttribute('hidden');
    });
  }

  if (closeAiBtn) closeAiBtn.addEventListener('click', closeAiModal);
  if (saveAiBtn) saveAiBtn.addEventListener('click', closeAiModal);
  if (aiModal) {
    aiModal.addEventListener('click', (e) => {
      if (e.target === aiModal) closeAiModal();
    });
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && aiModal && !aiModal.hasAttribute('hidden')) {
      closeAiModal();
    }
  });

  if (geminiUseEnv) {
    geminiUseEnv.addEventListener('change', () => {
      saveGeminiSettings();
    });
  }

  if (toggleApiKeyBtn && geminiApiKeyInput) {
    toggleApiKeyBtn.addEventListener('click', () => {
      if (geminiUseEnv?.checked) return;
      geminiApiKeyInput.type = geminiApiKeyInput.type === 'password' ? 'text' : 'password';
    });
  }

  loadGeminiSettings();
}
