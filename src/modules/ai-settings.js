// ================= AI SETTINGS & MODAL =================

const aiModal = document.getElementById('aiSettingsModal');
const openAiBtn = document.getElementById('openAiSettingsBtn');
const closeAiBtn = document.getElementById('closeAiModalBtn');
const saveAiBtn = document.getElementById('saveAiModalBtn');
const geminiApiKeyInput = document.getElementById('geminiApiKey');
const geminiModelInput = document.getElementById('geminiModel');
const geminiUseEnv = document.getElementById('geminiUseEnv');
const toggleApiKeyBtn = document.getElementById('toggleApiKeyBtn');
const headerAiLabel = document.getElementById('headerAiLabel');
const headerAiModelTag = document.getElementById('headerAiModelTag');

const GEMINI_MASK = '***';
let savedGeminiKey = null;

export function loadGeminiSettings() {
  const savedKey = localStorage.getItem('gemini_custom_api_key') || '';
  const savedModel = localStorage.getItem('gemini_custom_model') || '';
  const savedUseEnv = localStorage.getItem('gemini_use_env') === 'true';

  if (geminiApiKeyInput) geminiApiKeyInput.value = savedKey;
  if (geminiModelInput) geminiModelInput.value = savedModel;
  if (geminiUseEnv) geminiUseEnv.checked = savedUseEnv;

  updateGeminiSettingsUi();
}

export function updateGeminiSettingsUi() {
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
  if (aiModal) {
    aiModal.hidden = true;
    aiModal.setAttribute('hidden', '');
  }
  saveGeminiSettings();
}

export function initAiSettings() {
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
