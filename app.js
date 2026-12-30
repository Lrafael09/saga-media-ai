const input = document.querySelector('#media-input');
const dropzone = document.querySelector('#dropzone');
const assetList = document.querySelector('#asset-list');
const prompt = document.querySelector('#creative-prompt');
const promptFeedback = document.querySelector('#prompt-feedback');
const budgetLock = document.querySelector('#budget-lock');
const systemStatus = document.querySelector('#system-status');
const storagePercent = document.querySelector('#storage-percent');
const storageBar = document.querySelector('#storage-bar');
const storageCaption = document.querySelector('#storage-caption');
const guardState = document.querySelector('#guard-agent-state');
const classAUsage = document.querySelector('#class-a-usage');
const classBUsage = document.querySelector('#class-b-usage');
const requestUsage = document.querySelector('#request-usage');
const uploadUsage = document.querySelector('#upload-usage');
const startRecordingButton = document.querySelector('#start-recording');
const stopRecordingButton = document.querySelector('#stop-recording');
const saveVoiceButton = document.querySelector('#save-voice');
const voiceStatus = document.querySelector('#voice-status');
const voicePreview = document.querySelector('#voice-preview');

const INTERNAL_STORAGE_LIMIT = 1_000_000_000;
let protection = { verified: false, enabled: false };
let recorder = null;
let recordingChunks = [];
let voiceBlob = null;
let voiceStream = null;

function setLocked(message, { keepMeter = false } = {}) {
  protection = { verified: false, enabled: false };
  input.disabled = true;
  dropzone.classList.add('locked');
  dropzone.setAttribute('aria-disabled', 'true');
  budgetLock.textContent = message;
  budgetLock.classList.add('is-locked');
  systemStatus.innerHTML = '<i></i> Sistema pausado';
  if (!keepMeter) {
    storagePercent.textContent = '—';
    storageCaption.textContent = 'Consumo não verificado';
  }
  guardState.textContent = 'Bloqueando operações';
}
function renderUsage(data) {
  if (!data?.usage || !data?.limits) return false;
  const used = Math.max(0, Number(data.usage.storage_bytes || 0));
  const percent = Math.min(100, used / INTERNAL_STORAGE_LIMIT * 100);
  storagePercent.textContent = percent.toFixed(1) + '%';
  storageBar.style.width = percent + '%';
  storageCaption.textContent = formatBytes(used) + ' de 1 GB';
  classAUsage.textContent = data.usage.class_a_ops + ' / ' + data.limits.classA;
  classBUsage.textContent = data.usage.class_b_ops + ' / ' + data.limits.classB;
  requestUsage.textContent = data.usage.api_requests + ' / ' + data.limits.requests;
  uploadUsage.textContent = data.usage.uploads + ' / ' + data.limits.uploads;
  return true;
}
function formatBytes(bytes) {
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(0) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}
async function refreshProtection() {
  try {
    const response = await fetch('/api/health', { cache: 'no-store' });
    const data = await response.json();
    const meterAvailable = renderUsage(data);
    if (!response.ok || !data.protectionVerified || !data.uploadsEnabled) {
      setLocked(data.message || 'Proteção de orçamento não confirmada. Operações pausadas.', {
        keepMeter: Boolean(data.protectionVerified && meterAvailable)
      });
      return;
    }
    protection = { verified: true, enabled: true };
    budgetLock.textContent = 'Armazenamento temporário ativo: arquivos de mídia expiram após 24 horas. Limite ativo: 1 GB.';
    budgetLock.classList.remove('is-locked');
    systemStatus.innerHTML = '<i></i> Limites monitorados';
    guardState.textContent = 'Monitorando os limites';
    input.disabled = false;
    dropzone.classList.remove('locked');
    dropzone.setAttribute('aria-disabled', 'false');
    if (voiceBlob) saveVoiceButton.disabled = false;
  } catch {
    setLocked('Não foi possível consultar o medidor. Uploads e tarefas que consomem recursos estão bloqueados.');
  }
}
async function uploadFile(file, customName) {
  if (!protection.verified || !protection.enabled) {
    setLocked('Upload pausado: não foi possível confirmar os limites do sistema.');
    return null;
  }
  if (file.size > 250 * 1024 * 1024) {
    budgetLock.textContent = 'Arquivo recusado: o limite individual é 250 MiB.';
    return null;
  }
  const row = document.createElement('div');
  row.className = 'asset-item';
  row.textContent = (customName || file.name) + ' — enviando…';
  assetList.prepend(row);
  try {
    const response = await fetch('/api/upload', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
        'X-File-Name': encodeURIComponent(customName || file.name),
        'X-File-Size': String(file.size),
        'X-Media-Type': file.type || 'application/octet-stream'
      },
      body: file
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Upload recusado.');
    row.textContent = (customName || file.name) + ' — guardado temporariamente por até 24 horas (' + formatBytes(file.size) + ')';
    row.dataset.storageKey = data.key || '';
    await refreshProtection();
    return data;
  } catch (error) {
    row.remove();
    budgetLock.textContent = error.message + ' Nenhum novo trabalho será iniciado.';
    if (/bloquead|limite|medidor/i.test(error.message)) setLocked(error.message);
    return null;
  }
}
input.addEventListener('change', async event => {
  for (const file of Array.from(event.target.files || [])) await uploadFile(file);
  input.value = '';
});
['dragenter', 'dragover'].forEach(type => dropzone.addEventListener(type, event => {
  event.preventDefault();
  if (!input.disabled) dropzone.classList.add('dragging');
}));
['dragleave', 'drop'].forEach(type => dropzone.addEventListener(type, event => { event.preventDefault(); dropzone.classList.remove('dragging'); }));
dropzone.addEventListener('drop', async event => {
  if (input.disabled) return;
  for (const file of Array.from(event.dataTransfer.files || [])) await uploadFile(file);
});

startRecordingButton?.addEventListener('click', async () => {
  try {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      voiceStatus.textContent = 'Este navegador não oferece gravação de áudio compatível.';
      return;
    }
    voiceStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    recordingChunks = [];
    const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : '';
    recorder = new MediaRecorder(voiceStream, mime ? { mimeType: mime } : undefined);
    recorder.addEventListener('dataavailable', event => {
      if (event.data.size) recordingChunks.push(event.data);
    });
    recorder.addEventListener('stop', () => {
      voiceBlob = new Blob(recordingChunks, { type: recorder.mimeType || 'audio/webm' });
      voicePreview.src = URL.createObjectURL(voiceBlob);
      voicePreview.hidden = false;
      saveVoiceButton.disabled = !protection.verified;
      voiceStatus.textContent = 'Gravação pronta: ' + formatBytes(voiceBlob.size) + '. Ouça antes de salvar.';
      voiceStream?.getTracks().forEach(track => track.stop());
      voiceStream = null;
    }, { once: true });
    recorder.start();
    startRecordingButton.disabled = true;
    stopRecordingButton.disabled = false;
    saveVoiceButton.disabled = true;
    voiceStatus.textContent = 'Gravando… fale naturalmente, sem música ao fundo.';
  } catch {
    voiceStatus.textContent = 'Não foi possível acessar o microfone. Autorize o navegador e tente novamente.';
  }
});
stopRecordingButton?.addEventListener('click', () => {
  if (recorder && recorder.state !== 'inactive') recorder.stop();
  startRecordingButton.disabled = false;
  stopRecordingButton.disabled = true;
});
saveVoiceButton?.addEventListener('click', async () => {
  if (!voiceBlob) return;
  const extension = voiceBlob.type.includes('mp4') ? 'm4a' : 'webm';
  const file = new File([voiceBlob], 'saga-voice-reference-' + Date.now() + '.' + extension, { type: voiceBlob.type || 'audio/webm' });
  saveVoiceButton.disabled = true;
  voiceStatus.textContent = 'Enviando sua referência de voz para a biblioteca…';
  const result = await uploadFile(file, 'Referência da minha voz');
  if (result) {
    voiceStatus.textContent = 'Referência de voz guardada temporariamente por até 24 horas. O motor de voz ainda será escolhido por você.';
  } else {
    saveVoiceButton.disabled = false;
    voiceStatus.textContent = 'Não foi possível salvar a referência. Verifique o medidor e tente novamente.';
  }
});

document.querySelector('#save-prompt').addEventListener('click', () => {
  const value = prompt.value.trim();
  promptFeedback.textContent = value ? 'Orientação registrada nesta sessão. A execução será ativada quando os motores forem conectados.' : 'Escreva uma orientação antes de salvar.';
});
refreshProtection();
