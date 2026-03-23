const chatContainer = document.getElementById('chatContainer');
const userInput = document.getElementById('userInput');
const sendBtn = document.getElementById('sendBtn');
const modelSelect = document.getElementById('modelSelect');
const themeToggle = document.getElementById('themeToggle');
const settingsBtn = document.getElementById('settingsBtn');
const settingsModal = document.getElementById('settingsModal');
const apiKeyInput = document.getElementById('apiKeyInput');
const saveSettings = document.getElementById('saveSettings');
const historyList = document.getElementById('historyList');
const clearAllHistory = document.getElementById('clearAllHistory');

let chatHistory = JSON.parse(localStorage.getItem('techno_history')) || [];
let currentSessionId = Date.now(); 

// --- Initialization ---
window.onload = () => {
    const savedKey = localStorage.getItem('openrouter_api_key');
    if (savedKey) apiKeyInput.value = savedKey;
    updateHistoryUI();
    applyTheme(); 
    userInput.focus();
};

// --- Theme Logic ---
function applyTheme() {
    const isDark = localStorage.getItem('theme') !== 'light';
    document.documentElement.classList.toggle('dark', isDark);
    const container = document.getElementById('themeIconContainer');
    if (container) {
        container.innerHTML = isDark ? '<i data-lucide="sun" class="text-yellow-400"></i>' : '<i data-lucide="moon" class="text-slate-600"></i>';
        lucide.createIcons();
    }
}

themeToggle.addEventListener('click', () => {
    const isCurrentlyDark = document.documentElement.classList.contains('dark');
    localStorage.setItem('theme', isCurrentlyDark ? 'light' : 'dark');
    applyTheme();
});

// --- History Logic ---
function updateHistoryUI() {
    historyList.innerHTML = '';
    chatHistory.forEach((item, index) => {
        const div = document.createElement('div');
        const isActive = item.id === currentSessionId;
        div.className = `group flex items-center justify-between p-3 rounded-lg cursor-pointer transition-all border ${isActive ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800' : 'hover:bg-slate-100 dark:hover:bg-slate-800 border-transparent'}`;
        
        div.innerHTML = `
            <div class="flex items-center gap-2 overflow-hidden w-full" onclick="loadChat(${index})">
                <i data-lucide="message-square" class="w-4 h-4 opacity-50 flex-shrink-0"></i>
                <span class="text-sm truncate w-full ${isActive ? 'font-bold text-blue-600' : ''}">${item.title}</span>
            </div>
            <button onclick="event.stopPropagation(); deleteHistoryItem(${index})" class="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-red-500">
                <i data-lucide="x" class="w-3 h-3"></i>
            </button>
        `;
        historyList.appendChild(div);
    });
    lucide.createIcons();
}

function saveToHistory(text, role) {
    let session = chatHistory.find(h => h.id === currentSessionId);

    if (!session) {
        session = {
            id: currentSessionId,
            title: text.substring(0, 30) + (text.length > 30 ? '...' : ''),
            messages: []
        };
        chatHistory.unshift(session);
    }

    session.messages.push({ role: role, content: text });
    localStorage.setItem('techno_history', JSON.stringify(chatHistory));
    updateHistoryUI();
}

window.loadChat = (index) => {
    const session = chatHistory[index];
    if (!session) return;
    
    currentSessionId = session.id;
    chatContainer.innerHTML = '';
    
    // Crucial: Load old messages without re-triggering the 'save' logic
    session.messages.forEach(msg => {
        addMessage(msg.content, msg.role === 'user', false); 
    });
    
    updateHistoryUI();
};

window.deleteHistoryItem = (index) => {
    chatHistory.splice(index, 1);
    localStorage.setItem('techno_history', JSON.stringify(chatHistory));
    updateHistoryUI();
};

clearAllHistory.addEventListener('click', () => {
    if(confirm("Clear all history?")) {
        chatHistory = [];
        localStorage.removeItem('techno_history');
        updateHistoryUI();
        location.reload(); // Refresh to clean state
    }
});

// --- Chat Core Logic ---
async function handleSend() {
    const prompt = userInput.value.trim();
    const apiKey = localStorage.getItem('openrouter_api_key');

    if (!prompt) return;
    if (!apiKey) {
        showToast("⚠️ API Key required!");
        settingsModal.classList.remove('hidden');
        return;
    }

    addMessage(prompt, true); // This saves the message to history automatically
    userInput.value = '';
    userInput.style.height = 'auto';
    setLoading(true);

    try {
        const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${apiKey}`,
                "Content-Type": "application/json",
                "HTTP-Referer": window.location.origin,
                "X-Title": "Techno AI Assistant"
            },
            body: JSON.stringify({
                "model": modelSelect.value,
                "messages": [{ "role": "user", "content": prompt }]
            })
        });

        const data = await response.json();
        if (data.error) throw new Error(data.error.message);
        
        if (data.choices && data.choices[0]) {
            const aiContent = data.choices[0].message.content;
            addMessage(aiContent, false); // This saves AI reply to history automatically
        }
    } catch (error) {
        addMessage(`⚠️ Error: ${error.message}`, false, false); // Don't save errors to history
    } finally {
        setLoading(false);
    }
}

function addMessage(content, isUser, shouldSave = true) {
    const welcome = document.getElementById('welcomeScreen');
    if (welcome) welcome.remove();

    const div = document.createElement('div');
    div.className = `flex ${isUser ? 'justify-end' : 'justify-start'} mb-6 message-fade`;
    
    div.innerHTML = `
        <div class="${isUser ? 'bg-blue-600 text-white rounded-tr-none shadow-blue-500/10' : 'bg-slate-100 dark:bg-slate-800 rounded-tl-none border border-slate-200 dark:border-slate-700'} p-4 rounded-2xl max-w-[85%] shadow-md">
            ${isUser ? content : formatResponse(content)}
        </div>
    `;
    chatContainer.appendChild(div);
    chatContainer.scrollTo({ top: chatContainer.scrollHeight, behavior: 'smooth' });
    lucide.createIcons();

    if (shouldSave) {
        saveToHistory(content, isUser ? 'user' : 'assistant');
    }
}

// --- Typing Loader ---
function setLoading(isLoading) {
    sendBtn.disabled = isLoading;
    if (isLoading) {
        const loader = document.createElement('div');
        loader.id = 'chatLoader';
        loader.className = 'flex justify-start mb-4';
        loader.innerHTML = `<div class="bg-slate-100 dark:bg-slate-800 p-4 rounded-2xl flex gap-1"><span class="w-2 h-2 bg-blue-500 rounded-full animate-bounce"></span><span class="w-2 h-2 bg-blue-500 rounded-full animate-bounce [animation-delay:0.2s]"></span><span class="w-2 h-2 bg-blue-500 rounded-full animate-bounce [animation-delay:0.4s]"></span></div>`;
        chatContainer.appendChild(loader);
    } else {
        const loader = document.getElementById('chatLoader');
        if (loader) loader.remove();
    }
}

// --- Formatting & Clipboard ---
function formatResponse(text) {
    let formatted = text.replace(/```([\s\S]*?)```/g, (match, code) => {
        const id = 'code-' + Math.random().toString(36).substr(2, 9);
        return `<div class="relative group my-4"><div class="absolute right-2 top-2 opacity-0 group-hover:opacity-100 transition-opacity z-10"><button onclick="copyToClipboard('${id}', this)" class="bg-slate-700 text-white text-xs px-2 py-1 rounded border border-slate-500 hover:bg-slate-600 flex items-center gap-1"><i data-lucide="copy" class="w-3 h-3"></i>Copy</button></div><pre id="${id}" class="bg-slate-950 p-4 rounded-lg overflow-x-auto text-sm text-blue-100 border border-slate-800">${code.trim()}</pre></div>`;
    });
    formatted = formatted.replace(/`([^`]+)`/g, '<code class="bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 px-1 rounded">$1</code>');
    return formatted.replace(/\n/g, '<br>');
}

window.copyToClipboard = (id, btn) => {
    const code = document.getElementById(id).innerText;
    const toast = document.getElementById('toast');
    
    const success = () => {
        toast.classList.remove('opacity-0', 'translate-y-4');
        toast.classList.add('opacity-100', 'translate-y-0');
        const old = btn.innerHTML;
        btn.innerHTML = `<i data-lucide="check" class="w-3 h-3"></i>Copied!`;
        btn.classList.replace('bg-slate-700', 'bg-green-600');
        setTimeout(() => {
            toast.classList.add('opacity-0', 'translate-y-4');
            toast.classList.remove('opacity-100', 'translate-y-0');
            btn.innerHTML = old;
            btn.classList.replace('bg-green-600', 'bg-slate-700');
            lucide.createIcons();
        }, 2000);
        lucide.createIcons();
    };

    if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(code).then(success).catch(() => fallbackCopy(code, success));
    } else {
        fallbackCopy(code, success);
    }
};

function fallbackCopy(text, cb) {
    const el = document.createElement('textarea');
    el.value = text;
    document.body.appendChild(el);
    el.select();
    document.execCommand('copy');
    document.body.removeChild(el);
    cb();
}

function showToast(msg) {
    const toast = document.getElementById('toast');
    toast.querySelector('span').innerText = msg;
    toast.classList.remove('opacity-0');
    toast.classList.add('opacity-100');
    setTimeout(() => {
        toast.classList.remove('opacity-100');
        toast.classList.add('opacity-0');
    }, 2500);
}

// --- Event Listeners ---
sendBtn.addEventListener('click', handleSend);
userInput.addEventListener('keydown', e => { if(e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } });
settingsBtn.addEventListener('click', () => settingsModal.classList.remove('hidden'));
document.getElementById('closeSettings').addEventListener('click', () => settingsModal.classList.add('hidden'));

saveSettings.addEventListener('click', () => {
    localStorage.setItem('openrouter_api_key', apiKeyInput.value);
    settingsModal.classList.add('hidden');
    showToast("Settings Saved!");
});

document.getElementById('clearChat').addEventListener('click', () => {
    currentSessionId = Date.now(); 
    chatContainer.innerHTML = `
        <div class="flex flex-col items-center justify-center h-full text-center space-y-4 opacity-40" id="welcomeScreen">
            <i data-lucide="bot" class="w-16 h-16"></i>
            <div>
                <h2 class="text-2xl font-semibold">New Session</h2>
                <p class="text-sm">Type something to start a new chat.</p>
            </div>
        </div>
    `;
    lucide.createIcons();
    updateHistoryUI();
});