const input = document.querySelector('#media-input');
const dropzone = document.querySelector('#dropzone');
const assetList = document.querySelector('#asset-list');
const assetCount = document.querySelector('#asset-count');
const prompt = document.querySelector('#creative-prompt');
const promptFeedback = document.querySelector('#prompt-feedback');

function showFiles(files) {
  const selected = Array.from(files || []);
  if (!selected.length) return;
  assetList.querySelector('.empty-state')?.remove();
  selected.forEach(file => {
    const row = document.createElement('div');
    row.className = 'asset-item';
    const icon = file.type.startsWith('video/') ? '▣' : file.type.startsWith('image/') ? '▧' : '♫';
    const name = document.createElement('span');
    name.textContent = file.name;
    const size = document.createElement('small');
    size.textContent = (file.size / (1024 * 1024)).toFixed(1) + ' MB';
    const symbol = document.createElement('span');
    symbol.className = 'asset-icon';
    symbol.textContent = icon;
    row.append(symbol, name, size);
    assetList.append(row);
  });
  assetCount.textContent = String(assetList.querySelectorAll('.asset-item').length);
}
input.addEventListener('change', event => showFiles(event.target.files));
['dragenter', 'dragover'].forEach(type => dropzone.addEventListener(type, event => {
  event.preventDefault();
  dropzone.classList.add('dragging');
}));
['dragleave', 'drop'].forEach(type => dropzone.addEventListener(type, event => {
  event.preventDefault();
  dropzone.classList.remove('dragging');
}));
dropzone.addEventListener('drop', event => showFiles(event.dataTransfer.files));
document.querySelector('#save-prompt').addEventListener('click', () => {
  const value = prompt.value.trim();
  promptFeedback.textContent = value
    ? 'Orientação registrada nesta demonstração. A conexão com a IA será implementada na próxima etapa.'
    : 'Escreva uma orientação antes de salvar.';
});
