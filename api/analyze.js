<div style="padding: 1.5rem 0;">
  <h2 class="sr-only">Vinted batch photo uploader</h2>
  
  <div id="upload-area" style="border: 2px dashed var(--color-border-secondary); border-radius: var(--border-radius-lg); padding: 2rem; text-align: center; margin-bottom: 1.5rem; cursor: pointer; background: var(--color-background-secondary);" ondrop="handleDrop(event)" ondragover="event.preventDefault()" ondragleave="event.preventDefault()">
    <i class="ti ti-cloud-upload" style="font-size: 32px; color: var(--color-text-secondary); margin-bottom: 12px; display: block;"></i>
    <p style="font-size: 15px; color: var(--color-text-primary); margin: 0 0 8px;">Drag photos here or <label style="color: var(--color-text-info); cursor: pointer; text-decoration: underline;">click to upload</label></p>
    <p style="font-size: 13px; color: var(--color-text-secondary); margin: 0;">PNG, JPG, WebP — multiple files OK</p>
    <input type="file" id="file-input" multiple accept="image/*" style="display: none;" onchange="handleFiles(event)">
  </div>

  <div id="progress-area" style="margin-bottom: 1.5rem;">
    <div id="status" style="font-size: 14px; color: var(--color-text-secondary); margin-bottom: 8px;"></div>
  </div>

  <div id="results-area" style="display: none;">
    <div style="display: flex; gap: 12px; margin-bottom: 1rem;">
      <button onclick="exportCSV()" style="padding: 8px 16px; font-size: 14px; border: 0.5px solid var(--color-border-secondary); border-radius: var(--border-radius-md); background: var(--color-background-primary); cursor: pointer; display: flex; align-items: center; gap: 6px;">
        <i class="ti ti-download" style="font-size: 16px;"></i> Export CSV
      </button>
      <button onclick="clearResults()" style="padding: 8px 16px; font-size: 14px; border: 0.5px solid var(--color-border-secondary); border-radius: var(--border-radius-md); background: var(--color-background-primary); cursor: pointer; display: flex; align-items: center; gap: 6px;">
        <i class="ti ti-trash" style="font-size: 16px;"></i> Clear
      </button>
    </div>

    <div style="overflow-x: auto;">
      <table style="width: 100%; font-size: 13px; border-collapse: collapse;">
        <thead>
          <tr style="border-bottom: 0.5px solid var(--color-border-tertiary);">
            <th style="text-align: left; padding: 12px 8px; font-weight: 500; color: var(--color-text-primary);">Title</th>
            <th style="text-align: left; padding: 12px 8px; font-weight: 500; color: var(--color-text-primary);">Price</th>
            <th style="text-align: left; padding: 12px 8px; font-weight: 500; color: var(--color-text-primary);">Condition</th>
            <th style="text-align: left; padding: 12px 8px; font-weight: 500; color: var(--color-text-primary);">Color</th>
            <th style="text-align: left; padding: 12px 8px; font-weight: 500; color: var(--color-text-primary);">Ship Cost</th>
          </tr>
        </thead>
        <tbody id="results-table">
        </tbody>
      </table>
    </div>
  </div>

  <div id="error-area" style="display: none; padding: 12px; background: var(--color-background-danger); border-radius: var(--border-radius-md); color: var(--color-text-danger); font-size: 13px; margin-bottom: 1rem;"></div>
</div>

<script>
let results = [];

function handleDrop(e) {
  e.preventDefault();
  e.stopPropagation();
  const files = e.dataTransfer.files;
  processFiles(Array.from(files));
}

function handleFiles(e) {
  const files = e.target.files;
  processFiles(Array.from(files));
}

async function processFiles(files) {
  if (files.length === 0) return;
  
  results = [];
  document.getElementById('results-table').innerHTML = '';
  document.getElementById('results-area').style.display = 'none';
  document.getElementById('error-area').style.display = 'none';
  document.getElementById('status').textContent = `Processing ${files.length} file(s)...`;
  
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    document.getElementById('status').textContent = `Processing ${i + 1} of ${files.length}...`;
    
    try {
      const reader = new FileReader();
      reader.onload = async (evt) => {
        const base64 = evt.target.result.split(',')[1];
        try {
          const res = await fetch('/api/analyze', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ image: base64 })
          });
          const data = await res.json();
          
          if (data.error) {
            showError(`File ${i + 1}: ${data.error}`);
          } else {
            results.push(data);
            addRowToTable(data);
          }
          
          if (results.length > 0) {
            document.getElementById('results-area').style.display = 'block';
          }
          
          if (i === files.length - 1 || results.length === files.length) {
            document.getElementById('status').textContent = `Done. ${results.length} listing(s) ready.`;
          }
        } catch (e) {
          showError(`File ${i + 1}: ${e.message}`);
        }
      };
      reader.readAsDataURL(file);
    } catch (e) {
      showError(`File ${i + 1}: ${e.message}`);
    }
  }
}

function addRowToTable(listing) {
  const row = document.createElement('tr');
  row.style.borderBottom = '0.5px solid var(--color-border-tertiary)';
  row.innerHTML = `
    <td style="padding: 12px 8px; color: var(--color-text-primary);">${escapeHtml(listing.title)}</td>
    <td style="padding: 12px 8px; color: var(--color-text-primary);">€${listing.price}</td>
    <td style="padding: 12px 8px; color: var(--color-text-secondary); font-size: 12px;">${escapeHtml(listing.description.split('.')[0])}</td>
    <td style="padding: 12px 8px; color: var(--color-text-secondary); font-size: 12px;">${escapeHtml(listing.shipping.recommendation)}</td>
    <td style="padding: 12px 8px; color: var(--color-text-secondary);">€${listing.shipping.costEUR}</td>
  `;
  document.getElementById('results-table').appendChild(row);
}

function exportCSV() {
  if (results.length === 0) return;
  
  const headers = ['Title', 'Description', 'Price', 'Shipping Cost', 'Shipping Rec'];
  const rows = results.map(r => [
    `"${r.title.replace(/"/g, '""')}"`,
    `"${r.description.replace(/"/g, '""')}"`,
    r.price,
    r.shipping.costEUR,
    r.shipping.recommendation
  ]);
  
  const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `vinted-listings-${Date.now()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function clearResults() {
  results = [];
  document.getElementById('results-table').innerHTML = '';
  document.getElementById('results-area').style.display = 'none';
  document.getElementById('status').textContent = '';
  document.getElementById('file-input').value = '';
}

function showError(msg) {
  const area = document.getElementById('error-area');
  area.style.display = 'block';
  area.textContent += (area.textContent ? '\n' : '') + msg;
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

document.getElementById('upload-area').addEventListener('click', () => {
  document.getElementById('file-input').click();
});
</script>