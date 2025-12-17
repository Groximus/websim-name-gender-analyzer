const dataInput = document.getElementById('dataInput');
const loadBtn = document.getElementById('loadBtn');
const analyzeBtn = document.getElementById('analyzeBtn');
const resumeBtn = document.getElementById('resumeBtn');
const copyBtn = document.getElementById('copyBtn');
const clearBtn = document.getElementById('clearBtn');
const tableBody = document.getElementById('tableBody');
const status = document.getElementById('status');
const resumeModal = document.getElementById('resumeModal');
const closeModal = document.getElementById('closeModal');
const modalBody = document.getElementById('modalBody');

let namesData = [];

function showStatus(message, type = 'loading') {
    status.textContent = message;
    status.className = `show ${type}`;
}

function hideStatus() {
    status.className = '';
}

function parseExcelData(text) {
    const lines = text.trim().split('\n');
    const names = [];
    
    for (let i = 0; i < Math.min(lines.length, 300); i++) {
        const line = lines[i].trim();
        if (!line) continue;
        
        // Split by tab (Excel copy) or comma
        const columns = line.split('\t').length > 1 ? line.split('\t') : line.split(',');
        const name = columns[0].trim();
        
        if (name) {
            names.push({ name, gender: '' });
        }
    }
    
    return names;
}

function renderTable() {
    tableBody.innerHTML = '';
    
    namesData.forEach((item, index) => {
        const row = document.createElement('tr');
        row.dataset.index = index;
        
        const nameCell = document.createElement('td');
        nameCell.textContent = item.name;
        
        const genderCell = document.createElement('td');
        if (item.gender) {
            const badge = document.createElement('span');
            badge.className = `gender-badge gender-${item.gender.toLowerCase()}`;
            badge.textContent = item.gender;
            genderCell.appendChild(badge);
        }
        
        row.appendChild(nameCell);
        row.appendChild(genderCell);
        tableBody.appendChild(row);
    });
}

loadBtn.addEventListener('click', () => {
    const text = dataInput.value;
    if (!text.trim()) {
        showStatus('Please paste some data first', 'error');
        setTimeout(hideStatus, 3000);
        return;
    }
    
    namesData = parseExcelData(text);
    
    if (namesData.length === 0) {
        showStatus('No valid names found', 'error');
        setTimeout(hideStatus, 3000);
        return;
    }
    
    renderTable();
    analyzeBtn.disabled = false;
    copyBtn.disabled = false;
    showStatus(`Loaded ${namesData.length} names`, 'success');
    setTimeout(hideStatus, 3000);
});

analyzeBtn.addEventListener('click', async () => {
    if (namesData.length === 0) return;
    
    analyzeBtn.disabled = true;
    loadBtn.disabled = true;
    showStatus('Analyzing genders... This may take a moment', 'loading');
    
    try {
        // Process in batches of 20 to avoid overwhelming the API
        const batchSize = 20;
        for (let i = 0; i < namesData.length; i += batchSize) {
            const batch = namesData.slice(i, Math.min(i + batchSize, namesData.length));
            const namesList = batch.map(item => item.name).join(', ');
            
            showStatus(`Analyzing ${i + 1}-${Math.min(i + batchSize, namesData.length)} of ${namesData.length}...`, 'loading');
            
            const completion = await websim.chat.completions.create({
                messages: [
                    {
                        role: 'system',
                        content: `You are a name gender classifier. Analyze the given names and determine the most likely gender for each.
Respond with JSON array following this schema:
[{ name: string, gender: "Male" | "Female" | "Neutral" }]

Use "Neutral" for ambiguous or gender-neutral names.`
                    },
                    {
                        role: 'user',
                        content: `Classify these names: ${namesList}`
                    }
                ],
                json: true
            });
            
            const results = JSON.parse(completion.content);
            
            // Update the data
            results.forEach((result, idx) => {
                const dataIndex = i + idx;
                if (dataIndex < namesData.length) {
                    namesData[dataIndex].gender = result.gender;
                }
            });
            
            // Re-render table
            renderTable();
        }
        
        showStatus('Analysis complete!', 'success');
        resumeBtn.disabled = false;
        copyBtn.disabled = false;
        setTimeout(hideStatus, 3000);
    } catch (error) {
        showStatus('Error analyzing names: ' + error.message, 'error');
        setTimeout(hideStatus, 5000);
    } finally {
        analyzeBtn.disabled = false;
        loadBtn.disabled = false;
    }
});

resumeBtn.addEventListener('click', () => {
    const totalNames = namesData.length;
    const analyzed = namesData.filter(item => item.gender).length;
    const maleCount = namesData.filter(item => item.gender === 'Male').length;
    const femaleCount = namesData.filter(item => item.gender === 'Female').length;
    const neutralCount = namesData.filter(item => item.gender === 'Neutral').length;
    
    modalBody.innerHTML = `
        <div class="resume-stat">
            <span class="resume-stat-label">Total Names:</span>
            <span class="resume-stat-value">${totalNames}</span>
        </div>
        <div class="resume-stat">
            <span class="resume-stat-label">Analyzed:</span>
            <span class="resume-stat-value">${analyzed}</span>
        </div>
        <div class="resume-stat">
            <span class="resume-stat-label">Male:</span>
            <span class="resume-stat-value">${maleCount}</span>
        </div>
        <div class="resume-stat">
            <span class="resume-stat-label">Female:</span>
            <span class="resume-stat-value">${femaleCount}</span>
        </div>
        <div class="resume-stat">
            <span class="resume-stat-label">Neutral:</span>
            <span class="resume-stat-value">${neutralCount}</span>
        </div>
    `;
    
    resumeModal.classList.add('show');
});

closeModal.addEventListener('click', () => {
    resumeModal.classList.remove('show');
});

resumeModal.addEventListener('click', (e) => {
    if (e.target === resumeModal) {
        resumeModal.classList.remove('show');
    }
});

copyBtn.addEventListener('click', async () => {
    if (namesData.length === 0) return;

    // Build header
    const header = ['Name', 'Gender'].join(';');

    // Build rows
    const rows = namesData.map(item => {
        const gender = item.gender || '';
        return [item.name, gender].join(';');
    });

    const output = [header, ...rows].join('\n');

    try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(output);
        } else {
            const tempArea = document.createElement('textarea');
            tempArea.value = output;
            document.body.appendChild(tempArea);
            tempArea.select();
            document.execCommand('copy');
            document.body.removeChild(tempArea);
        }
        showStatus('Table copied to clipboard', 'success');
    } catch (err) {
        showStatus('Failed to copy table: ' + err.message, 'error');
    } finally {
        setTimeout(hideStatus, 3000);
    }
});

clearBtn.addEventListener('click', () => {
    dataInput.value = '';
    namesData = [];
    tableBody.innerHTML = '';
    analyzeBtn.disabled = true;
    resumeBtn.disabled = true;
    copyBtn.disabled = true;
    hideStatus();
});

