// ============================================
// 视频数据提取器 - Popup Script（支持贴吧、抖音、小红书、视频号和快手）
// ============================================

// 监听来自 background/content-script 的消息
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action !== 'extractionProgress') {
        return false;
    }
    console.log('[Popup] Received message:', message);

    if (message.action === 'extractionProgress') {
        const totalCountEl = document.getElementById('totalCount');
        const extractionStatusEl = document.getElementById('extractionStatus');
        const startAutoBtn = document.getElementById('startAutoBtn');
        const exportCsvBtn = document.getElementById('exportCsvBtn');
        const messageBox = document.getElementById('messageBox');
        
        // 更新 UI 状态（totalItems 可能为 0，需明确判断）
        if (totalCountEl) totalCountEl.textContent = message.totalItems !== undefined ? message.totalItems : (message.total || '0');
        
        if (extractionStatusEl) {
            extractionStatusEl.textContent = message.isRunning ? '抓取中...' : '空闲';
            extractionStatusEl.className = `status-badge ${message.isRunning ? 'running' : 'idle'}`;
        }
        
        if (startAutoBtn) startAutoBtn.disabled = message.isRunning;
        if (exportCsvBtn) exportCsvBtn.disabled = message.isRunning;
        
        // 显示消息
        if (messageBox) {
            if (!message.isRunning && message.success) {
                messageBox.textContent = `✅ 抓取完成！共提取 ${message.totalItems || 0} 条数据`;
                messageBox.className = 'message-box success';
                setTimeout(() => {
                    if (messageBox) {
                        messageBox.textContent = '';
                        messageBox.className = 'message-box';
                    }
                }, 3000);
            } else if (!message.isRunning && !message.success) {
                messageBox.textContent = '❌ ' + (message.error || '抓取失败');
                messageBox.className = 'message-box error';
                setTimeout(() => {
                    if (messageBox) {
                        messageBox.textContent = '';
                        messageBox.className = 'message-box';
                    }
                }, 3000);
            }
        }
    }
    
    sendResponse({ success: true });
    return true;
});

document.addEventListener('DOMContentLoaded', async () => {
    // DOM 元素引用
    const totalCountEl = document.getElementById('totalCount');
    const extractionStatusEl = document.getElementById('extractionStatus');
    
    const startAutoBtn = document.getElementById('startAutoBtn');
    const exportCsvBtn = document.getElementById('exportCsvBtn');
    const clearDataBtn = document.getElementById('clearDataBtn');
    const settingsBtn = document.getElementById('settingsBtn');
    
    const pageTitle = document.getElementById('pageTitle');
    
    const messageBox = document.getElementById('messageBox');
    
    // 当前平台类型
    let currentPlatform = 'tieba'; // 'tieba', 'douyin', 'xiaohongshu', 'shipinhao', 'kuaishou', 'bilibili', 'baijiahao' 或 'taobaoguanghe'
    
    // 设置模态框元素
    let settingsModal = null;
    let cutoffDateInput = null;
    let maxPagesInput = null;
    let autoPageDelayInput = null;
    let waitForPageLoadTimeoutInput = null;
    let enableNotificationsCheckbox = null;
    let filterBlockedCheckbox = null;
    let exportFormatSelect = null;
    let saveSettingsBtn = null;
    let resetSettingsBtn = null;
    let closeSettingsBtn = null;
    let csvFieldsContainer = null;

    // 显示消息
    function showMessage(message, type = 'info') {
        if (!messageBox) return;
        messageBox.textContent = message;
        messageBox.className = `message-box ${type}`;
        
        setTimeout(() => {
            if (messageBox) {
                messageBox.textContent = '';
                messageBox.className = 'message-box';
            }
        }, 3000);
    }
    
    // 检查是否是抖音页面
    function isDouyinPage() {
        return window.location.href.includes('creator.douyin.com/creator-micro/content/manage');
    }
    
    // 检查是否是贴吧页面
    function isTiebaPage() {
        return window.location.href.startsWith('https://tieba.baidu.com/home/creative/work');
    }
    
    // 检查是否是小红书页面
    function isXiaohongshuPage() {
        return window.location.href.includes('creator.xiaohongshu.com');
    }

    // 检查是否是视频号页面
    function isShipinhaoPage() {
        return window.location.href.startsWith('https://channels.weixin.qq.com/micro/content/post/list') ||
               window.location.href.startsWith('https://channels.weixin.qq.com/platform/post/list');
    }

    // 检查是否是快手页面
    function isKuaishouPage() {
        return window.location.href.startsWith('https://cp.kuaishou.com/article/manage/video');
    }

    // 检查是否是 B 站页面
    function isBilibiliPage() {
        return window.location.href.startsWith('https://member.bilibili.com/');
    }

    // 检查是否是 B 站视频页面
    function isBilibiliVideoPage() {
        return /^https?:\/\/www\.bilibili\.com\/video\//.test(window.location.href);
    }

    // 检查是否是百家号页面
    function isBaijiahaoPage() {
        return window.location.href.startsWith('https://baijiahao.baidu.com/builder/rc/content');
    }

    // 检查是否是淘宝逛逛页面
    function isTaobaoGuanghePage() {
        return window.location.href.startsWith('https://creator.guanghe.taobao.com/');
    }
    
    // 获取当前活动标签页
    async function getActiveTab() {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        return tab;
    }
    
    // 注入 content script 到当前标签页（按依赖顺序注入所有文件）
    async function injectContentScript(tabId) {
        return new Promise((resolve, reject) => {
            chrome.scripting.executeScript({
                target: { tabId },
                files: [
                    'extractors/base-extractor.js',
                    'extractors/tieba-extractor.js',
                    'extractors/douyin-extractor.js',
                    'extractors/kuaishou-extractor.js',
                    'extractors/xiaohongshu-extractor.js',
                    'extractors/shipinhao-extractor.js',
                    'extractors/bilibili-extractor.js',
                    'extractors/bilibili-audience-extractor.js',
                    'extractors/baijiahao-extractor.js',
                    'extractors/taobao-guanghe-extractor.js',
                    'extractors/extractor-factory.js',
                    'content-script.js'
                ]
            }, () => {
                if (chrome.runtime.lastError) {
                    reject(new Error(chrome.runtime.lastError.message));
                } else {
                    resolve();
                }
            });
        });
    }

    // 发送消息到 content script（带注入回退）
    async function sendMessageToContent(action, data = {}, options = {}) {
        const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tabs || tabs.length === 0) {
            throw new Error('No active tab found');
        }
        
        const tab = tabs[0];
        if (!tab.id) {
            throw new Error('Tab has no ID');
        }
        
        const timeout = options.timeout || 10000;
        
        // 尝试发送消息，如果失败则注入 content script 后重试一次
        for (let attempt = 0; attempt < 2; attempt++) {
            try {
                const response = await new Promise((resolve, reject) => {
                    chrome.tabs.sendMessage(tab.id, { action, ...data }, (response) => {
                        if (chrome.runtime.lastError) {
                            reject(new Error(chrome.runtime.lastError.message));
                        } else {
                            resolve(response || { success: true });
                        }
                    });
                    
                    // 设置超时（仅对非长时间运行的操作）
                    let timeoutId = null;
                    if (action !== 'startAutoExtraction') {
                        timeoutId = setTimeout(() => reject(new Error('Request timeout')), timeout);
                    }
                });
                return response; // 成功则返回
            } catch (error) {
                const msg = error.message || '';
                // 如果是因为 content script 不存在，注入后重试一次
                if (attempt === 0 && msg.includes('Receiving end does not exist')) {
                    console.log('[Popup] Content script not found, injecting...');
                    await injectContentScript(tab.id);
                    // 等待 content script 初始化
                    await new Promise(r => setTimeout(r, 500));
                    continue; // 重试
                }
                throw error; // 其他错误直接抛出
            }
        }
    }
    
    // 更新 UI 状态
    function updateUI(isRunning, currentPage, total) {
        if (totalCountEl) totalCountEl.textContent = total || '0';
        
        if (extractionStatusEl) {
            extractionStatusEl.textContent = isRunning ? '抓取中...' : '空闲';
            extractionStatusEl.className = `status-badge ${isRunning ? 'running' : 'idle'}`;
        }
        
        if (startAutoBtn) startAutoBtn.disabled = isRunning;
        if (exportCsvBtn) exportCsvBtn.disabled = isRunning || (total <= 0);
    }
    
    // ====================
    // 设置相关功能
    // ====================
    
    // 打开设置模态框
    async function openSettings() {
        if (!settingsModal) return;
        
        settingsModal.classList.remove('hidden');
        
        // 从 storage 加载当前配置
        const config = await ConfigManager.get();
        
        // 填充表单
        if (cutoffDateInput) {
            if (config.cutoffDate) {
                const cutoffDate = new Date(config.cutoffDate);
                cutoffDateInput.value = cutoffDate.toISOString().split('T')[0];
            } else {
                cutoffDateInput.value = '';
            }
        }
        
        if (maxPagesInput) maxPagesInput.value = config.maxPages;
        if (autoPageDelayInput) autoPageDelayInput.value = config.autoPageDelay;
        if (waitForPageLoadTimeoutInput) waitForPageLoadTimeoutInput.value = config.waitForPageLoadTimeout;
        if (enableNotificationsCheckbox) enableNotificationsCheckbox.checked = config.enableNotifications;
        if (filterBlockedCheckbox) filterBlockedCheckbox.checked = config.filterBlocked || false;
        if (exportFormatSelect) exportFormatSelect.value = config.exportFormat;
        
        // 渲染 CSV 字段列表（深拷贝以免修改默认值）
        const csvFields = (config.csvFields || []).map(f => ({ ...f }));
        renderCsvFields(csvFields);
    }
    
    // 关闭设置模态框
    function closeSettings() {
        if (settingsModal) {
            settingsModal.classList.add('hidden');
        }
    }
    
    // 渲染 CSV 字段列表
    function renderCsvFields(fields) {
        if (!csvFieldsContainer) return;
        csvFieldsContainer.innerHTML = '';
        fields.forEach((field, index) => {
            const item = document.createElement('div');
            item.className = 'csv-field-item';
            item.dataset.index = index;
            item.dataset.fieldId = field.id;
            item.innerHTML = `
                <span class="csv-field-drag">⠿</span>
                <label class="csv-field-label">
                    <input type="checkbox" class="csv-field-checkbox" ${field.enabled ? 'checked' : ''}>
                    <span>${field.label}</span>
                </label>
                <div class="csv-field-actions">
                    <button class="csv-field-btn csv-field-up" ${index === 0 ? 'disabled' : ''} title="上移">▲</button>
                    <button class="csv-field-btn csv-field-down" ${index === fields.length - 1 ? 'disabled' : ''} title="下移">▼</button>
                </div>
            `;
            const checkbox = item.querySelector('.csv-field-checkbox');
            checkbox.addEventListener('change', () => {
                field.enabled = checkbox.checked;
            });
            const upBtn = item.querySelector('.csv-field-up');
            const downBtn = item.querySelector('.csv-field-down');
            upBtn.addEventListener('click', () => {
                const i = parseInt(item.dataset.index, 10);
                if (i > 0) {
                    [fields[i - 1], fields[i]] = [fields[i], fields[i - 1]];
                    renderCsvFields(fields);
                }
            });
            downBtn.addEventListener('click', () => {
                const i = parseInt(item.dataset.index, 10);
                if (i < fields.length - 1) {
                    [fields[i], fields[i + 1]] = [fields[i + 1], fields[i]];
                    renderCsvFields(fields);
                }
            });
            csvFieldsContainer.appendChild(item);
        });
    }

    // 保存设置
    async function saveSettings() {
        try {
            const cutoffDateStr = cutoffDateInput?.value;
            let cutoffDate = null;
            if (cutoffDateStr) {
                const cutoffDateObj = new Date(cutoffDateStr);
                cutoffDateObj.setHours(23, 59, 59, 999);
                cutoffDate = cutoffDateObj.toISOString();
            }
            // 从界面获取 CSV 字段配置
            const csvFields = [];
            const items = csvFieldsContainer?.querySelectorAll('.csv-field-item');
            if (items) {
                items.forEach((item) => {
                    const labelEl = item.querySelector('.csv-field-label span');
                    const checkbox = item.querySelector('.csv-field-checkbox');
                    const id = item.dataset.fieldId;
                    csvFields.push({
                        id: id || '',
                        label: labelEl?.textContent || '',
                        enabled: checkbox?.checked || false
                    });
                });
            }
            const config = {
                cutoffDate,
                maxPages: parseInt(maxPagesInput?.value, 10),
                autoPageDelay: parseInt(autoPageDelayInput?.value, 10),
                waitForPageLoadTimeout: parseInt(waitForPageLoadTimeoutInput?.value, 10),
                enableNotifications: enableNotificationsCheckbox?.checked ?? true,
                filterBlocked: filterBlockedCheckbox?.checked ?? false,
                exportFormat: exportFormatSelect?.value || 'csv',
                csvFields: csvFields.length > 0 ? csvFields : undefined
            };
            
            // 验证配置
            const validation = ConfigManager.validate(config);
            if (!validation.valid) {
                showMessage('⚠️ ' + validation.errors.join(', '), 'warning');
                return;
            }
            
            // 保存配置
            await ConfigManager.save(config);
            
            closeSettings();
            showMessage('✅ 设置已保存', 'success');
        } catch (error) {
            console.error('Save settings error:', error);
            showMessage('❌ 保存失败：' + error.message, 'error');
        }
    }
    
    // 重置设置为默认值
    async function resetSettings() {
        if (!confirm('确定要重置为默认设置吗？')) {
            return;
        }
        
        try {
            await ConfigManager.resetToDefault();
            
            // 刷新表单
            await openSettings();
            
            showMessage('✅ 已重置为默认设置', 'success');
        } catch (error) {
            console.error('Reset settings error:', error);
            showMessage('❌ 重置失败：' + error.message, 'error');
        }
    }
    
    // 初始化设置功能
    function initSettings() {
        settingsModal = document.getElementById('settingsModal');
        cutoffDateInput = document.getElementById('cutoffDate');
        maxPagesInput = document.getElementById('maxPages');
        autoPageDelayInput = document.getElementById('autoPageDelay');
        waitForPageLoadTimeoutInput = document.getElementById('waitForPageLoadTimeout');
        enableNotificationsCheckbox = document.getElementById('enableNotifications');
        filterBlockedCheckbox = document.getElementById('filterBlocked');
        exportFormatSelect = document.getElementById('exportFormat');
        csvFieldsContainer = document.getElementById('csvFieldsContainer');
        saveSettingsBtn = document.getElementById('saveSettingsBtn');
        resetSettingsBtn = document.getElementById('resetSettingsBtn');
        closeSettingsBtn = document.getElementById('closeSettingsBtn');
        
        // 绑定事件
        if (settingsBtn) {
            settingsBtn.addEventListener('click', openSettings);
        }
        if (closeSettingsBtn) {
            closeSettingsBtn.addEventListener('click', closeSettings);
        }
        if (saveSettingsBtn) {
            saveSettingsBtn.addEventListener('click', saveSettings);
        }
        if (resetSettingsBtn) {
            resetSettingsBtn.addEventListener('click', resetSettings);
        }
        
        // 点击模态框外部关闭
        if (settingsModal) {
            settingsModal.addEventListener('click', (e) => {
                if (e.target === settingsModal) {
                    closeSettings();
                }
            });
        }
        
        // ESC 键关闭
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !settingsModal.classList.contains('hidden')) {
                closeSettings();
            }
        });
    }
    
    // 从 storage 恢复提取状态
    async function restoreExtractionState() {
        try {
            const result = await new Promise((resolve) => {
                chrome.storage.local.get(['extractionState'], (result) => {
                    resolve(result);
                });
            });
            
            if (result.extractionState && result.extractionState.isRunning) {
                const state = result.extractionState;
                updateUI(true, state.currentPage, state.totalItems);
                showMessage(`⏳ 检测到正在进行的抓取任务 (${state.platform})`, 'info');
                
                // 如果 10 分钟后状态未更新，自动清除
                if (state.lastUpdate) {
                    const lastUpdate = new Date(state.lastUpdate);
                    const now = new Date();
                    const diffMinutes = (now - lastUpdate) / 60000;
                    
                    if (diffMinutes > 10) {
                        chrome.storage.local.remove(['extractionState']);
                        updateUI(false, 0, 0);
                    }
                }
                return true; // 有正在运行的任务
            }
        } catch (error) {
            console.error('[Popup] 恢复状态失败:', error);
        }
        return false;
    }
    
    // 初始化页面标题和检查是否在正确的页面
    async function init() {
        const tab = await getActiveTab();
        const url = tab?.url || '';
        
        // 设置页面标题
        if (url.includes('creator.douyin.com')) {
            currentPlatform = 'douyin';
            if (pageTitle) {
                pageTitle.textContent = '📊 抖音视频数据提取器';
            }
            
            if (!url.includes('creator.douyin.com/creator-micro/content/manage')) {
                showMessage('❌ 请在抖音创作者服务中心工作列表页面使用此功能', 'error');
                if (startAutoBtn) startAutoBtn.style.display = 'none';
                if (exportCsvBtn) exportCsvBtn.style.display = 'none';
                return;
            }
        } else if (url.startsWith('https://tieba.baidu.com/home/creative/work')) {
            currentPlatform = 'tieba';
            if (pageTitle) {
                pageTitle.textContent = '📊 百度贴吧数据提取器';
            }
        } else if (url.includes('creator.xiaohongshu.com')) {
            currentPlatform = 'xiaohongshu';
            if (pageTitle) {
                pageTitle.textContent = '📊 小红书笔记数据提取器';
            }
        } else if (url.startsWith('https://channels.weixin.qq.com/micro/content/post/list') || url.startsWith('https://channels.weixin.qq.com/platform/post/list')) {
            currentPlatform = 'shipinhao';
            if (pageTitle) {
                pageTitle.textContent = '📊 视频号数据提取器';
            }
        } else if (url.startsWith('https://cp.kuaishou.com/article/manage/video')) {
            currentPlatform = 'kuaishou';
            if (pageTitle) {
                pageTitle.textContent = '📊 快手视频数据提取器';
            }
        } else if (url.startsWith('https://member.bilibili.com/')) {
            currentPlatform = 'bilibili';
            if (pageTitle) {
                pageTitle.textContent = '📊 哔哩哔哩视频数据提取器';
            }
        } else if (/^https?:\/\/www\.bilibili\.com\/video\//.test(url)) {
            currentPlatform = 'bilibilivideo';
            if (pageTitle) {
                pageTitle.textContent = '📊 哔哩哔哩视频评论用户提取器';
            }
        } else if (url.startsWith('https://baijiahao.baidu.com/builder/rc/content')) {
            currentPlatform = 'baijiahao';
            if (pageTitle) {
                pageTitle.textContent = '📊 百家号数据提取器';
            }
        } else if (url.startsWith('https://creator.guanghe.taobao.com/')) {
            currentPlatform = 'taobaoguanghe';
            if (pageTitle) {
                pageTitle.textContent = '📊 淘宝逛逛数据提取器';
            }
        } else {
            // 不在任何支持的页面
            showMessage(`⚠️ 请打开抖音创作者服务平台、百度贴吧创作页面、小红书创作者服务平台、视频号页面、快手作品管理页面、B站创作页面/视频页面、百家号内容管理页面或淘宝逛逛创作者平台`, 'warning');
            if (startAutoBtn) startAutoBtn.style.display = 'none';
            if (exportCsvBtn) exportCsvBtn.style.display = 'none';
            return;
        }
        
        // 更新按钮文本
        if (currentPlatform === 'douyin') {
            if (startAutoBtn) startAutoBtn.innerHTML = '🚀 开始自动抓取<br><small>(抖音视频数据)</small>';
            if (exportCsvBtn) exportCsvBtn.innerHTML = '📁 导出抖音视频 CSV';
        } else if (currentPlatform === 'xiaohongshu') {
            if (startAutoBtn) startAutoBtn.innerHTML = '🚀 开始自动抓取<br><small>(小红书笔记数据)</small>';
            if (exportCsvBtn) exportCsvBtn.innerHTML = '📁 导出小红书笔记 CSV';
        } else if (currentPlatform === 'shipinhao') {
            if (startAutoBtn) startAutoBtn.innerHTML = '🚀 开始自动抓取<br><small>(视频号数据)</small>';
            if (exportCsvBtn) exportCsvBtn.innerHTML = '📁 导出视频号数据 CSV';
        } else if (currentPlatform === 'kuaishou') {
            if (startAutoBtn) startAutoBtn.innerHTML = '🚀 开始自动抓取<br><small>(快手视频数据)</small>';
            if (exportCsvBtn) exportCsvBtn.innerHTML = '📁 导出快手视频 CSV';
        } else if (currentPlatform === 'bilibili') {
            if (startAutoBtn) startAutoBtn.innerHTML = '🚀 开始自动抓取<br><small>(哔哩哔哩视频数据)</small>';
            if (exportCsvBtn) exportCsvBtn.innerHTML = '📁 导出哔哩哔哩视频 CSV';
        } else if (currentPlatform === 'bilibilivideo') {
            if (startAutoBtn) startAutoBtn.innerHTML = '🚀 抓取评论区用户<br><small>(用户UID + 昵称)</small>';
            if (exportCsvBtn) exportCsvBtn.innerHTML = '📁 导出评论用户 CSV';
        } else if (currentPlatform === 'baijiahao') {
            if (startAutoBtn) startAutoBtn.innerHTML = '🚀 开始自动抓取<br><small>(百家号数据)</small>';
            if (exportCsvBtn) exportCsvBtn.innerHTML = '📁 导出百家号 CSV';
        } else if (currentPlatform === 'taobaoguanghe') {
            if (startAutoBtn) startAutoBtn.innerHTML = '🚀 开始自动抓取<br><small>(淘宝逛逛数据)</small>';
            if (exportCsvBtn) exportCsvBtn.innerHTML = '📁 导出淘宝逛逛 CSV';
        } else {
            if (startAutoBtn) startAutoBtn.innerHTML = '🚀 开始自动抓取<br><small>(百度贴吧数据)</small>';
            if (exportCsvBtn) exportCsvBtn.innerHTML = '📁 导出贴吧数据 CSV';
        }
        
        // 先恢复提取状态，如果有正在运行的任务则不重置计数
        const hasRunning = await restoreExtractionState();
        if (!hasRunning) {
            updateUI(false, null, 0);
        }
    }
    
    // 提取当前页
    async function extractCurrentPage() {
        try {
            const response = await sendMessageToContent('extractNow');
            if (response && response.success) {
                updateUI(
                    response.isRunning,
                    response.currentPage,
                    response.total
                );
                showMessage(`✅ 已提取 ${response.count} 条数据，累计 ${response.total} 条`, 'success');
            } else {
                showMessage('❌ 提取失败，请确认页面是否正确', 'error');
            }
        } catch (error) {
            console.error('Extract error:', error);
            showMessage('❌ 错误：' + error.message, 'error');
        }
    }
    
    // 开始自动抓取
    async function startAutoExtraction() {
        try {
            // 从全局配置获取配置（包括截止日期）
            const config = await ConfigManager.get();
            const pages = config.maxPages || 42;
            
            // 先确保 content script 已注入
            const tab = await getActiveTab();
            if (!tab?.id) throw new Error('No active tab');
            try {
                await chrome.tabs.sendMessage(tab.id, { action: 'ping' });
            } catch {
                await injectContentScript(tab.id);
                await new Promise(r => setTimeout(r, 500));
            }
            
            // 发送开始指令（不要等待响应，提取结果通过 extractionProgress 消息广播通知）
            chrome.tabs.sendMessage(tab.id, { action: 'startAutoExtraction', pages, cutoffDate: config.cutoffDate || null })
                .catch(err => console.error('[Popup] startAutoExtraction send failed:', err));
            
            updateUI(true, 0, 0);
            showMessage(`✅ 自动抓取已开始`, 'success');
        } catch (error) {
            console.error('Start auto error:', error);
            showMessage('❌ 错误：' + error.message, 'error');
        }
    }
    
    // 停止抓取
    async function stopExtraction() {
        try {
            const response = await sendMessageToContent('stopExtraction');
            if (response && response.success) {
                updateUI(false, 0, 0);
                showMessage('⏹️ 抓取已停止', 'info');
            }
        } catch (error) {
            console.error('Stop error:', error);
            showMessage('❌ 错误：' + error.message, 'error');
        }
    }
    
    // 导出 CSV
    async function exportCSV() {
        try {
            const response = await sendMessageToContent('exportToCSV');
            if (response && response.success) {
                showMessage(`✅ 已导出 ${response.count} 条数据`, 'success');
            } else {
                showMessage(response?.message || '❌ 导出失败', 'error');
            }
        } catch (error) {
            console.error('Export error:', error);
            showMessage('❌ 错误：' + error.message, 'error');
        }
    }
    
    // 清空数据
    async function clearData() {
        if (!confirm('确定要清空所有数据吗？')) {
            return;
        }
        
        try {
            await sendMessageToContent('clearData');
            updateUI(false, 0, 0);
            showMessage('🗑️ 数据已清空', 'info');
            
            // 也通知 background 脚本
            chrome.runtime.sendMessage({ action: 'clearData' });
        } catch (error) {
            console.error('Clear error:', error);
            showMessage('❌ 错误：' + error.message, 'error');
        }
    }
    
    // 绑定事件
    if (startAutoBtn) startAutoBtn.addEventListener('click', startAutoExtraction);
    if (exportCsvBtn) exportCsvBtn.addEventListener('click', exportCSV);
    if (clearDataBtn) clearDataBtn.addEventListener('click', clearData);
    
    // 初始化设置功能
    initSettings();
    
    // 初始化
    init();
});