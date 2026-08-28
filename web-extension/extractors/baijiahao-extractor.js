// ============================================
// Baijiahao Extractor - 百家号数据提取器
// ============================================

class BaijiahaoExtractor extends BaseExtractor {
    constructor() {
        super({
            apiUrl: 'https://baijiahao.baidu.com/pcui/article/lists',
            pageSize: 10
        });
    }

    getPlatformName() {
        return 'Baijiahao';
    }

    matchesUrl(url) {
        return url.startsWith('https://baijiahao.baidu.com/builder/rc/content');
    }

    parseTimestamp(timeStr) {
        if (!timeStr) return '';
        const date = new Date(timeStr);
        if (isNaN(date.getTime())) return '';
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    }

    parseTimestampToMs(timeStr) {
        if (!timeStr) return 0;
        const date = new Date(timeStr);
        return isNaN(date.getTime()) ? 0 : date.getTime();
    }

    async fetchDataFromAPI(pageNumber = 1) {
        try {
            const url = new URL('https://baijiahao.baidu.com/pcui/article/lists');
            url.searchParams.set('currentPage', pageNumber);
            url.searchParams.set('pageSize', this.config.pageSize);
            url.searchParams.set('search', '');
            url.searchParams.set('type', '');
            url.searchParams.set('collection', '');
            url.searchParams.set('startDate', '');
            url.searchParams.set('endDate', '');
            url.searchParams.set('clearBeforeFetch', 'false');
            url.searchParams.set('dynamic', '1');

            const response = await fetch(url.toString(), {
                method: 'GET',
                credentials: 'include',
                headers: {
                    'Accept': 'application/json, text/plain, */*',
                    'Content-Type': 'application/json'
                }
            });

            const result = await response.json();

            if (result.errno !== 0 && result.errno !== undefined) {
                return { works: [], error: result.errmsg || 'API request failed' };
            }

            const list = result.data?.list || [];

            const parsedData = list.map(item => {
                return {
                    date: this.parseTimestamp(item.publish_time || item.ctime),
                    url: item.article_url || item.url || '',
                    title: item.title || '',
                    readCount: item.read_amount || 0,
                    recCount: item.rec_amount || 0,
                    likeCount: item.like_amount || 0,
                    commentCount: item.comment_amount || 0,
                    collectCount: item.collection_amount || 0,
                    shareCount: item.share_amount || 0,
                    status: item.status_desc || item.status || '',
                    type: item.type_desc || item.type || '',
                    articleId: item.id || item.article_id || '',
                    raw: item
                };
            });

            return { works: parsedData, error: null };
        } catch (error) {
            return { works: [], error: error.message };
        }
    }

    async extractCurrentPage() {
        await this.loadConfig();
        console.log('[BaijiahaoExtractor] Extracting current page...');
        const apiResult = await this.fetchDataFromAPI(this.currentPage);
        if (apiResult.error || !apiResult.works.length) {
            return { success: false, message: apiResult.error || 'No data' };
        }
        const filtered = apiResult.works.filter(item => this.isValidTimestamp(this.parseTimestampToMs(item.raw?.publish_time || item.raw?.ctime)));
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

                const existingUrls = new Set(this.allData.map(item => item.url));
                const newWorks = apiResult.works.filter(w => !existingUrls.has(w.url));
                if (!newWorks.length) {
                    console.log('[BaijiahaoExtractor] No new data on page ' + page);
                    break;
                }

                const filtered = newWorks.filter(w => this.isValidTimestamp(this.parseTimestampToMs(w.raw?.publish_time || w.raw?.ctime)));
                this.allData.push(...filtered);
                this.notifyProgress(true, page, maxPages, filtered.length, this.allData.length);

                if (newWorks.some(w => !this.isValidTimestamp(this.parseTimestampToMs(w.raw?.publish_time || w.raw?.ctime)))) {
                    await this.saveDataToStorage();
                    this.isRunning = false;
                    this.notifyProgress(false, page, maxPages, 0, this.allData.length);
                    return { success: true, totalCount: this.allData.length };
                }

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
            url: 'url',
            title: 'title',
            views: 'readCount',
            recommends: 'recCount',
            likes: 'likeCount',
            comments: 'commentCount',
            favorites: 'collectCount',
            shares: 'shareCount',
            status: 'status',
            type: 'type'
        };
    }

    async exportToCSV() {
        let dataToExport = [];
        try {
            const result = await new Promise((resolve) => {
                chrome.storage.local.get(['baijiahaoData_batch'], (r) => resolve(r));
            });
            if (result.baijiahaoData_batch && result.baijiahaoData_batch.length > 0) {
                dataToExport = result.baijiahaoData_batch.reverse();
            } else if (this.allData.length > 0) {
                dataToExport = this.allData.reverse();
            }
        } catch (error) {
            console.error('[BaijiahaoExtractor] 从 storage 加载数据失败:', error);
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
        a.download = `baijiahao_articles_${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }, 100);

        console.log('[BaijiahaoExtractor] ✅ 已导出 ' + dataToExport.length + ' 条数据到 CSV 文件');

        chrome.runtime.sendMessage({
            action: 'showNotification',
            message: `成功导出 ${dataToExport.length} 条数据！`
        }).catch(console.error);

        return { success: true, count: dataToExport.length };
    }
}

if (typeof globalThis !== 'undefined') {
    globalThis.BaijiahaoExtractor = BaijiahaoExtractor;
}
