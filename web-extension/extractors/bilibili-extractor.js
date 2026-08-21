// ============================================
// Bilibili Extractor - 哔哩哔哩数据提取器
// ============================================

class BilibiliExtractor extends BaseExtractor {
    constructor() {
        super({});
    }

    getPlatformName() {
        return 'Bilibili';
    }

    matchesUrl(url) {
        return url.startsWith('https://member.bilibili.com/platform/') || url.startsWith('https://member.bilibili.com/');
    }

    timestampToDate(timestamp) {
        if (!timestamp) return '';
        const date = new Date(timestamp * 1000);
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    }

    async fetchDataFromAPI(pageNumber = 1) {
        try {
            const url = new URL('https://member.bilibili.com/x/web/archives');
            url.searchParams.set('status', 'is_pubing%2Cpubed%2Cnot_pubed');
            url.searchParams.set('pn', pageNumber);
            url.searchParams.set('ps', 10);
            url.searchParams.set('coop', 1);
            url.searchParams.set('interactive', 1);
            const response = await fetch(url.toString());
            const result = await response.json();
            if (result.code !== 0) return { works: [], error: result.message };
            const arcAudits = result.data?.arc_audits || [];

            const parsedData = arcAudits.map(item => {
                const archive = item.Archive || {};
                const stat = item.stat || {};
                return {
                    date: this.timestampToDate(archive.ptime),
                    url: `https://www.bilibili.com/video/${archive.bvid}`,
                    title: archive.title || '',
                    playCount: stat.view || 0,
                    likeCount: stat.like || 0,
                    coinCount: stat.coin || 0,
                    favoriteCount: stat.favorite || 0,
                    shareCount: stat.share || 0,
                    commentCount: stat.reply || 0,
                    danmakuCount: stat.danmaku || 0,
                    duration: archive.duration || 0,
                    tags: archive.tag || '',
                    description: archive.desc || '',
                    category: item.typename || '',
                    parentCategory: item.parent_tname || '',
                    state: archive.state_desc || '',
                    bvid: archive.bvid || '',
                    aid: archive.aid || '',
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
        console.log('[BilibiliExtractor] Extracting current page...');
        const apiResult = await this.fetchDataFromAPI(this.currentPage);
        if (apiResult.error || !apiResult.works.length) {
            return { success: false, message: apiResult.error || 'No data' };
        }
        const filtered = apiResult.works.filter(item => this.isValidTimestamp(item.raw?.Archive?.ptime));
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
                    console.log('[BilibiliExtractor] No new data on page ' + page);
                    break;
                }

                const filtered = newWorks.filter(w => this.isValidTimestamp(w.raw?.Archive?.ptime));
                this.allData.push(...filtered);
                this.notifyProgress(true, page, maxPages, filtered.length, this.allData.length);

                if (newWorks.some(w => !this.isValidTimestamp(w.raw?.Archive?.ptime))) {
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
            views: 'playCount',
            likes: 'likeCount',
            coins: 'coinCount',
            favorites: 'favoriteCount',
            shares: 'shareCount',
            comments: 'commentCount',
            danmaku: 'danmakuCount',
            duration: 'duration',
            tags: 'tags',
            description: 'description',
            category: 'category',
            parentCategory: 'parentCategory',
            state: 'state'
        };
    }

    async exportToCSV() {
        let dataToExport = [];
        try {
            const result = await new Promise((resolve) => {
                chrome.storage.local.get(['bilibiliData_batch'], (r) => resolve(r));
            });
            if (result.bilibiliData_batch && result.bilibiliData_batch.length > 0) {
                dataToExport = result.bilibiliData_batch.reverse();
            } else if (this.allData.length > 0) {
                dataToExport = this.allData.reverse();
            }
        } catch (error) {
            console.error('[BilibiliExtractor] 从 storage 加载数据失败:', error);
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
        a.download = `bilibili_videos_${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }, 100);

        console.log('[BilibiliExtractor] ✅ 已导出 ' + dataToExport.length + ' 条数据到 CSV 文件');

        chrome.runtime.sendMessage({
            action: 'showNotification',
            message: `成功导出 ${dataToExport.length} 条数据！`
        }).catch(console.error);

        return { success: true, count: dataToExport.length };
    }
}

if (typeof globalThis !== 'undefined') {
    globalThis.BilibiliExtractor = BilibiliExtractor;
}
