const input = document.querySelector('#media-input');
const dropzone = document.querySelector('#dropzone');
const assetList = document.querySelector('#asset-list');
const prompt = document.querySelector('#creative-prompt');
const promptFeedback = document.querySelector('#prompt-feedback');
const budgetLock = document.querySelector('#budget-lock');
const systemStatus = document.querySelector('#system-status');
const tokenInput = document.querySelector('#upload-token');
const unlockButton = document.querySelector('#unlock-upload');
const storagePercent = document.querySelector('#storage-percent');
const storageBar = document.querySelector('#storage-bar');
const storageCaption = document.querySelector('#storage-caption');
const guardState = document.querySelector('#guard-agent-state');
const classAUsage = document.querySelector('#class-a-usage');
const classBUsage = document.querySelector('#class-b-usage');
const requestUsage = document.querySelector('#request-usage');
const uploadUsage = document.querySelector('#upload-usage');
const INTERNAL_STORAGE_LIMIT = 1_000_000_000;
let uploadToken = '';
let protection = { verified: false, enabled: false };

function setLocked(message) {
  protection = { verified: false, enabled: false };
  input.disabled = true;
  dropzone.classList.add('locked');
  dropzone.setAttribute('aria-disabled', 'true');
  budgetLock.textContent = message;
  budgetLock.classList.add('is-locked');
  systemStatus.innerHTML = '<i></i> Sistema pausado';
  storagePercent.textContent = '—';
  storageCaption.textContent = 'Consumo não verificado';
  guardState.textContent = 'Bloqueando operações';
}
function formatBytes(bytes) {
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(0) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}
async function refreshProtection() {
  try {
    const response = await fetch('/api/health', { cache: 'no-store', headers: uploadToken ? { 'Authorization': 'Bearer ' + uploadToken } : {} });
    const data = await response.json();
    if (!response.ok || !data.protectionVerified || !data.uploadsEnabled) {
      setLocked(data.message || 'Proteção não confirmada. Operações que consomem recursos bloqueadas.');
      return;
    }
    protection = { verified: true, enabled: true };
    const used = Number(data.usage?.storage_bytes || 0);
    const percent = Math.min(100, used / INTERNAL_STORAGE_LIMIT * 100);
    storagePercent.textContent = percent.toFixed(1) + '%';
    storageBar.style.width = percent + '%';
    storageCaption.textContent = formatBytes(used) + ' de 1 GB';
    classAUsage.textContent = data.usage.class_a_ops + ' / ' + data.limits.classA;
    classBUsage.textContent = data.usage.class_b_ops + ' / ' + data.limits.classB;
    requestUsage.textContent = data.usage.api_requests + ' / ' + data.limits.requests;
    uploadUsage.textContent = data.usage.uploads + ' / ' + data.limits.uploads;
    budgetLock.textContent = 'Proteção ativa. Limite total de 1 GB e limite individual de 250 MB.';
    budgetLock.classList.remove('is-locked');
    systemStatus.innerHTML = '<i></i> Proteção ativa';
    guardState.textContent = 'Monitorando os limites';
    input.disabled = !uploadToken;
    dropzone.classList.toggle('locked', !uploadToken);
    dropzone.setAttribute('aria-disabled', String(!uploadToken));
  } catch {
    setLocked('Não foi possível consultar o medidor. Uploads e tarefas que consomem recursos estão bloqueados.');
  }
}
unlockButton.addEventListener('click', async () => {
  uploadToken = tokenInput.value.trim();
  if (!uploadToken) { budgetLock.textContent = 'Informe a chave privada configurada no Cloudflare Pages.'; return; }
  await refreshProtection();
  if (protection.verified) {
    input.disabled = false;
    dropzone.classList.remove('locked');
    dropzone.setAttribute('aria-disabled', 'false');
    budgetLock.textContent = 'Sessão conectada. O limite de 1 GB continua sendo aplicado no servidor.';
  } else { uploadToken = ''; tokenInput.value = ''; }
});
async function uploadFile(file) {
  if (!protection.verified || !protection.enabled || !uploadToken) { setLocked('Upload bloqueado: proteção ou sessão não confirmada.'); return; }
  if (file.size > 250 * 1024 * 1024) { budgetLock.textContent = 'Arquivo recusado: o limite individual é 250 MB.'; return; }
  const row = document.createElement('div');
  row.className = 'asset-item';
  row.textContent = file.name + ' — enviando com proteção…';
  assetList.append(row);
  try {
    const response = await fetch('/api/upload', {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + uploadToken, 'Content-Type': 'application/octet-stream', 'X-File-Name': encodeURIComponent(file.name), 'X-File-Size': String(file.size), 'X-Media-Type': file.type || 'application/octet-stream' },
      body: file
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Upload bloqueado.');
    row.textContent = file.name + ' — armazenado (' + formatBytes(file.size) + ')';
    await refreshProtection();
  } catch (error) {
    row.remove();
    budgetLock.textContent = error.message + ' Nenhum novo trabalho será iniciado.';
    if (error.message.toLowerCase().includes('bloqueado') || error.message.toLowerCase().includes('limite')) setLocked(error.message);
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
document.querySelector('#save-prompt').addEventListener('click', () => {
  const value = prompt.value.trim();
  promptFeedback.textContent = value ? 'Orientação salva nesta sessão. A execução criativa será ativada quando os motores gratuitos e protegidos forem conectados.' : 'Escreva uma orientação antes de salvar.';
});
refreshProtection();
