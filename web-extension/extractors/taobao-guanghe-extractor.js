// ============================================
// Taobao Guanghe Extractor - 淘宝逛逛数据提取器
// ============================================

class TaobaoGuangheExtractor extends BaseExtractor {
    constructor() {
        super({});
        this._reqCounter = 0;
        this._pending = {};
        this._listenerInitialized = false;
    }

    getPlatformName() {
        return 'TaobaoGuanghe';
    }

    matchesUrl(url) {
        return url.startsWith('https://creator.guanghe.taobao.com/');
    }

    timestampToDate(timestamp) {
        const ts = this._normalizeTimestamp(timestamp);
        if (!ts) return '';
        const date = new Date(ts);
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    }

    _normalizeTimestamp(timestamp) {
        if (timestamp === undefined || timestamp === null || timestamp === '') return null;
        let ts = typeof timestamp === 'number' ? timestamp : Number(String(timestamp).trim());
        if (!Number.isFinite(ts) || ts <= 0) return null;
        return ts < 1e12 ? ts * 1000 : ts;
    }

    isValidTimestamp(timestamp) {
        if (!this.config.cutoffDate) return true;
        const ts = this._normalizeTimestamp(timestamp);
        if (!ts) return false;
        const cutoff = this.config.cutoffDate instanceof Date
            ? this.config.cutoffDate
            : new Date(this.config.cutoffDate);
        const cutoffStartOfDay = new Date(cutoff);
        cutoffStartOfDay.setHours(0, 0, 0, 0);
        const dataDate = new Date(ts);
        dataDate.setHours(0, 0, 0, 0);
        return dataDate >= cutoffStartOfDay;
    }

    _ensureListener() {
        if (this._listenerInitialized) return;
        this._listenerInitialized = true;
        document.addEventListener('__TAOBAO_GUANGHE_RESP__', (e) => {
            const { requestId, data, error } = e.detail;
            const p = this._pending[requestId];
            if (p) {
                delete this._pending[requestId];
                if (error) {
                    p.reject(new Error(error));
                } else {
                    p.resolve(data);
                }
            }
        });
    }

    async fetchDataFromAPI(pageNo = 1) {
        try {
            this._ensureListener();

            const doRequest = (reqId, timeoutMs) => new Promise((resolve, reject) => {
                this._pending[reqId] = { resolve, reject };
                const timer = setTimeout(() => {
                    if (this._pending[reqId]) {
                        delete this._pending[reqId];
                        reject(new Error('MTOP API request timed out'));
                    }
                }, timeoutMs);
                document.dispatchEvent(new CustomEvent('__TAOBAO_GUANGHE_REQ__', {
                    detail: { pageNo, requestId: reqId }
                }));
            });

            let result;
            try {
                result = await doRequest(`tbg_${++this._reqCounter}`, 30000);
            } catch (timeoutError) {
                console.warn('[TaobaoGuangheExtractor] Event-based request failed, retrying once:', timeoutError.message);
                result = await doRequest(`tbg_${++this._reqCounter}`, 15000);
            }

            console.log('[TaobaoGuangheExtractor] Raw API result:', JSON.stringify(result).substring(0, 1000));

            if (result.ret && result.ret[0] && !result.ret[0].includes('SUCCESS')) {
                return { works: [], error: result.ret[0] };
            }

            // Normalize result - try all common MTOP response shapes
            const data = (result && result.data && typeof result.data === 'object') ? result.data : {};
            const model = (data.model && typeof data.model === 'object') ? data.model : {};
            const items = Array.isArray(data) ? data
                : model.data || model.dataList || model.list
                || data.dataList || data.list || data.records
                || data.contentList || data.items || data.result || [];
            console.log('[TaobaoGuangheExtractor] Parsed items count:', items.length);
            const parsedData = items.map(item => {
                const base = item.baseInfo || {};
                const interactive = item.interactiveInfo || {};
                const video = base.video || {};
                const cover = base.cover || {};
                const user = item.userInfo || {};
                const topic = item.topicInfo || {};
                const audit = item.auditInfo || {};

                return {
                    date: this.timestampToDate(base.publishTime || base.gmtPublished || base.releaseTime || base.createTime || item.publishTime),
                    id: String(base.id || base.contentId || ''),
                    title: base.title || base.content || '',
                    summary: base.summary || base.desc || '',
                    type: base.type || base.contype || '',
                    online: base.online,
                    auditStatus: audit.status,
                    coverUrl: cover.url || '',
                    coverWidth: cover.width || 0,
                    coverHeight: cover.height || 0,
                    videoDuration: video.duration || 0,
                    videoPlayUrl: video.playUrl || '',
                    videoWidth: video.width || 0,
                    videoHeight: video.height || 0,
                    pvCount: interactive.pvCount || 0,
                    likeCount: interactive.likeCount || 0,
                    commentCount: interactive.commentCount || 0,
                    collectCount: interactive.collectCount || 0,
                    userName: user.userName || '',
                    topicName: topic.topicName || '',
                    detailUrl: base.detailQrCodeUrl || '',
                    raw: item
                };
            });

            const hasNext = (result.data?.model?.hasNext ?? result.data?.hasNext) !== false;
            return { works: parsedData, error: null, hasNext };
        } catch (error) {
            return { works: [], error: error.message, hasNext: false };
        }
    }

    async extractCurrentPage() {
        await this.loadConfig();
        console.log('[TaobaoGuangheExtractor] Extracting current page...');
        const apiResult = await this.fetchDataFromAPI(this.currentPage);
        if (apiResult.error || !apiResult.works.length) {
            return { success: false, message: apiResult.error || 'No data' };
        }
        const filtered = apiResult.works.filter(item => this.isValidTimestamp(
            item.raw?.baseInfo?.publishTime || item.raw?.baseInfo?.gmtPublished || item.raw?.baseInfo?.releaseTime
        ));
        this.allData.push(...filtered);
        this.notifyProgress(true, this.currentPage, this.config.maxPages, filtered.length, this.allData.length);
        return { success: true, total: this.allData.length };
    }

    async startAutoExtraction(maxPages = this.config.maxPages, cutoffDate) {
        if (this.isRunning) return { success: false, message: 'Already running' };
        await this.loadConfig({ cutoffDate });
        this.isRunning = true;
        this.allData = [];
        this.currentPage = 1;
        this.notifyProgress(true, 1, maxPages, 0, 0);

        try {
            for (let page = 1; page <= maxPages && this.isRunning; page++) {
                const apiResult = await this.fetchDataFromAPI(page);
                if (apiResult.error || !apiResult.works.length) break;

                const existingIds = new Set(this.allData.map(item => item.id));
                const newWorks = apiResult.works.filter(w => !existingIds.has(w.id));

                if (!newWorks.length) {
                    console.log('[TaobaoGuangheExtractor] No new data on page ' + page);
                    break;
                }

                const filtered = newWorks.filter(w => this.isValidTimestamp(
                    w.raw?.baseInfo?.publishTime || w.raw?.baseInfo?.gmtPublished || w.raw?.baseInfo?.releaseTime
                ));
                this.allData.push(...filtered);
                this.notifyProgress(true, page, maxPages, filtered.length, this.allData.length);

                if (newWorks.some(w => !this.isValidTimestamp(
                    w.raw?.baseInfo?.publishTime || w.raw?.baseInfo?.gmtPublished || w.raw?.baseInfo?.releaseTime
                ))) {
                    await this.saveDataToStorage();
                    this.isRunning = false;
                    this.notifyProgress(false, page, maxPages, 0, this.allData.length);
                    return { success: true, totalCount: this.allData.length };
                }

                if (!apiResult.hasNext) break;
                if (page % 5 === 0) await this.saveDataToStorage();
            }

            this.allData.sort((a, b) => b.date.localeCompare(a.date));
            await this.saveDataToStorage();
            this.isRunning = false;
            this.notifyProgress(false, maxPages, maxPages, 0, this.allData.length);
            return { success: true, totalCount: this.allData.length };
        } catch (error) {
            this.isRunning = false;
            this.notifyProgress(false, this.currentPage, maxPages, 0, this.allData.length, error.message);
            return { success: false, error: error.message };
        }
    }

    getFieldMap() {
        return {
            date: 'date',
            url: 'detailUrl',
            title: 'title',
            summary: 'summary',
            views: 'pvCount',
            likes: 'likeCount',
            comments: 'commentCount',
            favorites: 'collectCount',
            type: 'type',
            online: 'online',
            duration: 'videoDuration',
            userName: 'userName',
            topic: 'topicName'
        };
    }

    async exportToCSV() {
        let dataToExport = [];
        try {
            const result = await new Promise((resolve) => {
                chrome.storage.local.get(['taobaoGuangheData_batch'], (r) => resolve(r));
            });
            if (result.taobaoGuangheData_batch && result.taobaoGuangheData_batch.length > 0) {
                dataToExport = result.taobaoGuangheData_batch.reverse();
            } else if (this.allData.length > 0) {
                dataToExport = this.allData.reverse();
            }
        } catch (error) {
            console.error('[TaobaoGuangheExtractor] 从 storage 加载数据失败:', error);
            dataToExport = this.allData;
        }

        if (dataToExport.length === 0) {
            return { success: false, message: '暂无数据可导出！' };
        }

        const csv = this.generateCSV(dataToExport);
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `taobao_guanghe_${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }, 100);

        console.log('[TaobaoGuangheExtractor] ✅ 已导出 ' + dataToExport.length + ' 条数据到 CSV 文件');

        chrome.runtime.sendMessage({
            action: 'showNotification',
            message: `成功导出 ${dataToExport.length} 条数据！`
        }).catch(console.error);

        return { success: true, count: dataToExport.length };
    }
}

if (typeof globalThis !== 'undefined') {
    globalThis.TaobaoGuangheExtractor = TaobaoGuangheExtractor;
}
