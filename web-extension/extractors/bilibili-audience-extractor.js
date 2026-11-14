// ============================================
// Bilibili Audience Extractor - B站视频互动用户提取器
// 获取B站视频的评论用户 / 点赞用户 UID（点赞数据仅作者本人登录可见）
// 评论接口使用 WBI 签名的 /x/v2/reply/wbi/main（legacy /x/v2/reply 已被降级）
// ============================================

function biliMd5(str) {
    function safeAdd(x, y) {
        const l = (x & 0xFFFF) + (y & 0xFFFF);
        return (((x >>> 16) + (y >>> 16) + (l >>> 16)) << 16) | (l & 0xFFFF);
    }
    function rol(n, c) {
        return (n << c) | (n >>> (32 - c));
    }
    function cmn(q, a, b, x, s, t) {
        return safeAdd(rol(safeAdd(safeAdd(a, q), safeAdd(x, t)), s), b);
    }
    function ff(a, b, c, d, x, s, t) { return cmn((b & c) | (~b & d), a, b, x, s, t); }
    function gg(a, b, c, d, x, s, t) { return cmn((b & d) | (c & ~d), a, b, x, s, t); }
    function hh(a, b, c, d, x, s, t) { return cmn(b ^ c ^ d, a, b, x, s, t); }
    function ii(a, b, c, d, x, s, t) { return cmn(c ^ (b | ~d), a, b, x, s, t); }

    const utf8 = unescape(encodeURIComponent(str));
    const n = utf8.length;
    const words = [];
    for (let i = 0; i < n; i++) {
        words[i >> 2] = (words[i >> 2] || 0) | (utf8.charCodeAt(i) << ((i % 4) * 8));
    }
    words[n >> 2] = (words[n >> 2] || 0) | (0x80 << ((n % 4) * 8));
    const bitLen = n * 8;
    const totalWords = (((n + 8) >> 6) + 1) * 16;
    for (let i = words.length; i < totalWords; i++) words[i] = 0;
    words[totalWords - 2] = bitLen;
    words[totalWords - 1] = Math.floor(bitLen / 0x100000000);

    let a = 1732584193;
    let b = -271733879;
    let c = -1732584194;
    let d = 271733878;

    for (let i = 0; i < words.length; i += 16) {
        const oa = a, ob = b, oc = c, od = d;
        a = ff(a, b, c, d, words[i], 7, -680876936);
        d = ff(d, a, b, c, words[i + 1], 12, -389564586);
        c = ff(c, d, a, b, words[i + 2], 17, 606105819);
        b = ff(b, c, d, a, words[i + 3], 22, -1044525330);
        a = ff(a, b, c, d, words[i + 4], 7, -176418897);
        d = ff(d, a, b, c, words[i + 5], 12, 1200080426);
        c = ff(c, d, a, b, words[i + 6], 17, -1473231341);
        b = ff(b, c, d, a, words[i + 7], 22, -45705983);
        a = ff(a, b, c, d, words[i + 8], 7, 1770035416);
        d = ff(d, a, b, c, words[i + 9], 12, -1958414417);
        c = ff(c, d, a, b, words[i + 10], 17, -42063);
        b = ff(b, c, d, a, words[i + 11], 22, -1990404162);
        a = ff(a, b, c, d, words[i + 12], 7, 1804603682);
        d = ff(d, a, b, c, words[i + 13], 12, -40341101);
        c = ff(c, d, a, b, words[i + 14], 17, -1502002290);
        b = ff(b, c, d, a, words[i + 15], 22, 1236535329);

        a = gg(a, b, c, d, words[i + 1], 5, -165796510);
        d = gg(d, a, b, c, words[i + 6], 9, -1069501632);
        c = gg(c, d, a, b, words[i + 11], 14, 643717713);
        b = gg(b, c, d, a, words[i], 20, -373897302);
        a = gg(a, b, c, d, words[i + 5], 5, -701558691);
        d = gg(d, a, b, c, words[i + 10], 9, 38016083);
        c = gg(c, d, a, b, words[i + 15], 14, -660478335);
        b = gg(b, c, d, a, words[i + 4], 20, -405537848);
        a = gg(a, b, c, d, words[i + 9], 5, 568446438);
        d = gg(d, a, b, c, words[i + 14], 9, -1019803690);
        c = gg(c, d, a, b, words[i + 3], 14, -187363961);
        b = gg(b, c, d, a, words[i + 8], 20, 1163531501);
        a = gg(a, b, c, d, words[i + 13], 5, -1444681467);
        d = gg(d, a, b, c, words[i + 2], 9, -51403784);
        c = gg(c, d, a, b, words[i + 7], 14, 1735328473);
        b = gg(b, c, d, a, words[i + 12], 20, -1926607734);

        a = hh(a, b, c, d, words[i + 5], 4, -378558);
        d = hh(d, a, b, c, words[i + 8], 11, -2022574463);
        c = hh(c, d, a, b, words[i + 11], 16, 1839030562);
        b = hh(b, c, d, a, words[i + 14], 23, -35309556);
        a = hh(a, b, c, d, words[i + 1], 4, -1530992060);
        d = hh(d, a, b, c, words[i + 4], 11, 1272893353);
        c = hh(c, d, a, b, words[i + 7], 16, -155497632);
        b = hh(b, c, d, a, words[i + 10], 23, -1094730640);
        a = hh(a, b, c, d, words[i + 13], 4, 681279174);
        d = hh(d, a, b, c, words[i], 11, -358537222);
        c = hh(c, d, a, b, words[i + 3], 16, -722521979);
        b = hh(b, c, d, a, words[i + 6], 23, 76029189);
        a = hh(a, b, c, d, words[i + 9], 4, -640364487);
        d = hh(d, a, b, c, words[i + 12], 11, -421815835);
        c = hh(c, d, a, b, words[i + 15], 16, 530742520);
        b = hh(b, c, d, a, words[i + 2], 23, -995338651);

        a = ii(a, b, c, d, words[i], 6, -198630844);
        d = ii(d, a, b, c, words[i + 7], 10, 1126891415);
        c = ii(c, d, a, b, words[i + 14], 15, -1416354905);
        b = ii(b, c, d, a, words[i + 5], 21, -57434055);
        a = ii(a, b, c, d, words[i + 12], 6, 1700485571);
        d = ii(d, a, b, c, words[i + 3], 10, -1894986606);
        c = ii(c, d, a, b, words[i + 10], 15, -1051523);
        b = ii(b, c, d, a, words[i + 1], 21, -2054922799);
        a = ii(a, b, c, d, words[i + 8], 6, 1873313359);
        d = ii(d, a, b, c, words[i + 15], 10, -30611744);
        c = ii(c, d, a, b, words[i + 6], 15, -1560198380);
        b = ii(b, c, d, a, words[i + 13], 21, 1309151649);
        a = ii(a, b, c, d, words[i + 4], 6, -145523070);
        d = ii(d, a, b, c, words[i + 11], 10, -1120210379);
        c = ii(c, d, a, b, words[i + 2], 15, 718787259);
        b = ii(b, c, d, a, words[i + 9], 21, -343485551);

        a = safeAdd(a, oa);
        b = safeAdd(b, ob);
        c = safeAdd(c, oc);
        d = safeAdd(d, od);
    }

    function toHex(n) {
        let out = '';
        for (let i = 0; i < 4; i++) {
            out += ((n >> (i * 8 + 4)) & 0x0F).toString(16) + ((n >> (i * 8)) & 0x0F).toString(16);
        }
        return out;
    }
    return toHex(a) + toHex(b) + toHex(c) + toHex(d);
}

class BilibiliAudienceExtractor extends BaseExtractor {
    constructor() {
        super({});
        this.videoBvid = '';
        this.videoAid = 0;
        this.videoTitle = '';
        this.videoFavoriteCount = 0;
        this.ownerMid = 0;
        this.warnings = [];
    }

    getPlatformName() {
        return 'BilibiliAudience';
    }

    matchesUrl(url) {
        return /^https?:\/\/www\.bilibili\.com\/video\//.test(url);
    }

    getStorageKey() {
        return 'bilibiliAudienceData_batch';
    }

    parseVideoIdFromUrl(url) {
        const match = url.match(/\/video\/(BV[0-9A-Za-z]+|av\d+)/i);
        return match ? match[1] : '';
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms || 0));
    }

    async biliFetch(path, params = {}) {
        const url = new URL('https://api.bilibili.com' + path);
        Object.entries(params).forEach(([key, value]) => {
            if (value !== undefined && value !== null && value !== '') {
                url.searchParams.set(key, value);
            }
        });
        return this.biliFetchRaw(url.toString());
    }

    async biliFetchRaw(target) {
        try {
            const response = await fetch(target, {
                method: 'GET',
                credentials: 'include',
                headers: {
                    'Accept': 'application/json, text/plain, */*'
                }
            });
            return await response.json();
        } catch (error) {
            return await this.biliFetchViaBackground(target);
        }
    }

    // WBI 签名：B站 web 接口要求对查询参数做 md5 签名（w_rid）
    getWbiMixinKey(imgKey, subKey) {
        const table = [
            46, 47, 18, 2, 53, 8, 23, 32, 15, 50, 10, 31, 58, 3, 45, 35,
            27, 43, 5, 49, 33, 9, 42, 19, 29, 28, 14, 39, 12, 38, 41, 13,
            37, 48, 7, 16, 24, 55, 40, 61, 26, 17, 0, 1, 60, 51, 30, 4,
            22, 25, 54, 21, 56, 59, 6, 63, 57, 62, 11, 36, 20, 34, 44, 52
        ];
        const raw = imgKey + subKey;
        return table.map(i => raw[i]).join('').slice(0, 32);
    }

    async getWbiMixinKeyCached() {
        const CACHE_TTL = 30 * 60 * 1000;
        if (this._wbiMixin && this._wbiFetchedAt && Date.now() - this._wbiFetchedAt < CACHE_TTL) {
            return this._wbiMixin;
        }
        const result = await this.biliFetch('/x/web-interface/nav');
        const wbiImg = (result.data && result.data.wbi_img) || {};
        const imgKey = (wbiImg.img_url || '').split('/').pop().split('.')[0];
        const subKey = (wbiImg.sub_url || '').split('/').pop().split('.')[0];
        if (!imgKey || !subKey) {
            throw new Error('获取WBI密钥失败');
        }
        this._wbiMixin = this.getWbiMixinKey(imgKey, subKey);
        this._wbiFetchedAt = Date.now();
        return this._wbiMixin;
    }

    buildWbiUrl(path, params) {
        const all = { ...params, wts: Math.floor(Date.now() / 1000) };
        const query = Object.keys(all)
            .sort()
            .map(key => encodeURIComponent(key) + '=' + encodeURIComponent(all[key]))
            .join('&');
        const wRid = biliMd5(query + this._wbiMixin);
        return 'https://api.bilibili.com' + path + '?' + query + '&w_rid=' + wRid;
    }

    async biliWbiFetch(path, params) {
        await this.getWbiMixinKeyCached();
        let result = await this.biliFetchRaw(this.buildWbiUrl(path, params));
        if (result && result.code === -403) {
            // 密钥可能已轮换，强制刷新后重试一次
            this._wbiFetchedAt = 0;
            await this.getWbiMixinKeyCached();
            result = await this.biliFetchRaw(this.buildWbiUrl(path, params));
        }
        return result;
    }

    biliFetchViaBackground(target) {
        return new Promise((resolve, reject) => {
            chrome.runtime.sendMessage({ action: 'bilibiliApiFetch', url: target }, (response) => {
                if (chrome.runtime.lastError) {
                    reject(new Error(chrome.runtime.lastError.message));
                    return;
                }
                if (!response || !response.success) {
                    reject(new Error(response && response.error ? response.error : '请求失败'));
                    return;
                }
                try {
                    resolve(JSON.parse(response.data));
                } catch (error) {
                    reject(error);
                }
            });
        });
    }

    async resolveVideoInfo(videoId) {
        const param = /^BV/i.test(videoId)
            ? { bvid: videoId }
            : { aid: String(videoId).replace(/^av/i, '') };
        const result = await this.biliFetch('/x/web-interface/view', param);
        if (result.code !== 0) {
            throw new Error(result.message || '获取视频信息失败');
        }
        const data = result.data || {};
        this.videoBvid = data.bvid || '';
        this.videoAid = data.aid || 0;
        this.videoTitle = data.title || '';
        this.ownerMid = data.owner ? data.owner.mid : 0;
        this.videoFavoriteCount = data.stat ? (data.stat.favorite || 0) : 0;
        return data;
    }

    async fetchCommentUsers(maxPages) {
        const users = [];
        const seen = new Set();
        const pageSize = 20;
        const addReply = (reply) => {
            if (!reply) return;
            const member = reply.member || {};
            const mid = Number(member.mid || (/^\d+$/.test(reply.mid_str || '') ? reply.mid_str : 0)) || 0;
            if (!mid || seen.has(mid)) return;
            seen.add(mid);
            users.push({ uid: mid, uname: member.uname || '', source: 'comment' });
        };
        let offset = null;
        for (let page = 1; page <= maxPages && this.isRunning; page++) {
            const params = {
                type: 1,
                oid: this.videoAid,
                ps: pageSize,
                sort: 2
            };
            if (offset) {
                params.pagination_str = JSON.stringify({ offset });
            }
            let result;
            try {
                result = await this.biliWbiFetch('/x/v2/reply/wbi/main', params);
            } catch (error) {
                this.warnings.push('评论抓取失败: ' + error.message);
                break;
            }
            if (result.code !== 0) {
                this.warnings.push('评论接口返回: ' + (result.message || result.code));
                break;
            }
            const data = result.data || {};
            const replies = data.replies || [];
            if (page === 1) {
                // 置顶评论（UP主/管理员）单独返回
                const top = data.top || {};
                addReply(top.upper);
                addReply(top.admin);
                (Array.isArray(top.vote) ? top.vote : []).forEach(addReply);
                (Array.isArray(data.top_replies) ? data.top_replies : []).forEach(addReply);
            }
            if (!replies.length) break;
            replies.forEach(addReply);

            const cursor = data.cursor || {};
            this.notifyProgress(true, page, maxPages, users.length, users.length);
            if (cursor.is_end) break;
            const nextOffset = cursor.pagination_reply && cursor.pagination_reply.next_offset;
            if (!nextOffset) break;
            offset = nextOffset;
            await this.sleep(this.config.autoPageDelay);
        }
        return users;
    }

    async fetchLikeUsers() {
        const users = [];
        const seen = new Set();
        let card = null;
        let cursorId = null;
        let cursorTime = null;

        for (let i = 0; i < 5 && this.isRunning; i++) {
            let result;
            const params = { build: 0, mobi_app: 'web' };
            if (cursorId) {
                params.id = cursorId;
                params.like_time = cursorTime;
            }
            try {
                result = await this.biliFetch('/x/msgfeed/like', params);
            } catch (error) {
                this.warnings.push('点赞列表获取失败: ' + error.message);
                return users;
            }
            if (result.code !== 0) {
                this.warnings.push('点赞列表接口返回: ' + (result.message || result.code) + '（点赞的人仅作者本人登录可见）');
                return users;
            }
            const items = (result.data && result.data.items) || [];
            if (!items.length) break;

            const found = items.find(item => {
                const subjectId = (item.item && (item.item.subject_id || item.item.oid)) || 0;
                const uri = (item.item && item.item.uri) || '';
                return subjectId === this.videoAid || (this.videoBvid && uri.includes(this.videoBvid));
            });
            if (found) {
                card = found;
                break;
            }

            const cursor = result.data && result.data.cursor;
            if (!cursor || cursor.is_end) break;
            cursorId = cursor.id;
            cursorTime = cursor.time;
            await this.sleep(this.config.autoPageDelay);
        }

        if (card && Array.isArray(card.users)) {
            for (const user of card.users) {
                if (user && user.mid && !seen.has(user.mid)) {
                    seen.add(user.mid);
                    users.push({ uid: user.mid, uname: user.nickname || '', source: 'like' });
                }
            }
        }

        const cardId = card ? card.id : null;
        if (cardId) {
            for (let pn = 1; pn <= 50 && this.isRunning; pn++) {
                let result;
                try {
                    result = await this.biliFetch('/x/msgfeed/like_detail', {
                        card_id: cardId,
                        last_view_at: 0,
                        pn,
                        build: 0,
                        mobi_app: 'web'
                    });
                } catch (error) {
                    this.warnings.push('点赞详情获取失败: ' + error.message);
                    break;
                }
                if (result.code !== 0) {
                    this.warnings.push('点赞详情接口返回: ' + (result.message || result.code));
                    break;
                }
                const list = (result.data && (result.data.items || result.data.users || result.data.list)) || [];
                if (!list.length) break;
                for (const user of list) {
                    if (user && user.mid && !seen.has(user.mid)) {
                        seen.add(user.mid);
                        users.push({ uid: user.mid, uname: user.nickname || '', source: 'like' });
                    }
                }
                const page = result.data && (result.data.page || result.data.cursor);
                const count = page ? (page.count || page.total || 0) : 0;
                if (list.length < 20 || (count && pn * 20 >= count)) break;
                await this.sleep(this.config.autoPageDelay);
            }
        } else {
            this.warnings.push('未在“收到的赞”中找到该视频，点赞列表仅保留最近记录');
        }

        return users;
    }

    mergeUsers(commentUsers, likeUsers) {
        const map = new Map();
        const add = (user) => {
            if (!user || !user.uid) return;
            const key = String(user.uid);
            if (map.has(key)) {
                const existing = map.get(key);
                if (!existing.sources.includes(user.source)) {
                    existing.sources += '|' + user.source;
                }
                if (!existing.uname && user.uname) existing.uname = user.uname;
            } else {
                map.set(key, {
                    uid: user.uid,
                    uname: user.uname,
                    sources: user.source
                });
            }
        };
        commentUsers.forEach(add);
        likeUsers.forEach(add);
        return Array.from(map.values());
    }

    async extractCurrentPage() {
        await this.loadConfig();
        try {
            const videoId = this.parseVideoIdFromUrl(window.location.href);
            if (!videoId) throw new Error('未找到视频BV号，请在B站视频页面打开');
            this.isRunning = true;
            await this.resolveVideoInfo(videoId);
            const commentUsers = await this.fetchCommentUsers(1);
            this.isRunning = false;
            const merged = this.mergeUsers(commentUsers, []);
            this.allData = merged.map(user => ({
                ...user,
                videoBvid: this.videoBvid,
                videoTitle: this.videoTitle
            }));
            await this.saveDataToStorage();
            this.notifyProgress(true, 1, 1, this.allData.length, this.allData.length);
            return { success: true, total: this.allData.length };
        } catch (error) {
            this.isRunning = false;
            return { success: false, message: error.message };
        }
    }

    async startAutoExtraction(maxPages = this.config.maxPages, cutoffDate, videoId) {
        if (this.isRunning) return { success: false, message: 'Already running' };
        await this.loadConfig({ cutoffDate });
        this.isRunning = true;
        this.allData = [];
        this.warnings = [];
        this.notifyProgress(true, 1, maxPages, 0, 0);

        try {
            const resolvedId = videoId || this.parseVideoIdFromUrl(window.location.href);
            if (!resolvedId) throw new Error('未找到视频BV号，请在B站视频页面打开');

            await this.resolveVideoInfo(resolvedId);
            if (this.videoFavoriteCount) {
                this.warnings.push('收藏该视频的人数共 ' + this.videoFavoriteCount + ' 人（B站不提供收藏用户名单）');
            }

            const commentUsers = await this.fetchCommentUsers(maxPages);
            const likeUsers = await this.fetchLikeUsers();
            const merged = this.mergeUsers(commentUsers, likeUsers);

            this.allData = merged.map(user => ({
                ...user,
                videoBvid: this.videoBvid,
                videoTitle: this.videoTitle
            }));

            await this.saveDataToStorage();
            this.isRunning = false;
            this.notifyProgress(false, maxPages, maxPages, this.allData.length, this.allData.length);
            const commentWarnings = this.warnings.filter(w => w.startsWith('评论'));
            if (commentWarnings.length) {
                chrome.runtime.sendMessage({
                    action: 'showNotification',
                    message: commentWarnings.join('；')
                }).catch(console.error);
            }
            return { success: true, totalCount: this.allData.length, warnings: this.warnings };
        } catch (error) {
            this.isRunning = false;
            this.notifyProgress(false, this.currentPage, maxPages, 0, this.allData.length, error.message);
            return { success: false, error: error.message };
        }
    }

    generateCSV(data) {
        const headers = ['用户UID', '用户名', '来源', '视频BV号', '视频标题'];
        let csv = '\uFEFF' + headers.map(h => `"${h}"`).join(',') + '\n';
        for (const item of data) {
            const row = [
                item.uid,
                item.uname,
                item.sources,
                item.videoBvid,
                item.videoTitle
            ].map(value => {
                if (value === undefined || value === null) value = '';
                return `"${String(value).replace(/"/g, '""')}"`;
            });
            csv += row.join(',') + '\n';
        }
        return csv;
    }

    async exportToCSV() {
        let dataToExport = [];
        try {
            const result = await new Promise((resolve) => {
                chrome.storage.local.get(['bilibiliAudienceData_batch'], (r) => resolve(r));
            });
            if (result.bilibiliAudienceData_batch && result.bilibiliAudienceData_batch.length > 0) {
                dataToExport = result.bilibiliAudienceData_batch.slice().reverse();
            } else if (this.allData.length > 0) {
                dataToExport = this.allData.slice().reverse();
            }
        } catch (error) {
            console.error('[BilibiliAudienceExtractor] 从 storage 加载数据失败:', error);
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
        a.download = `bilibili_interactors_${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }, 100);

        console.log('[BilibiliAudienceExtractor] ✅ 已导出 ' + dataToExport.length + ' 条数据到 CSV 文件');

        chrome.runtime.sendMessage({
            action: 'showNotification',
            message: `成功导出 ${dataToExport.length} 条互动用户数据！`
        }).catch(console.error);

        return { success: true, count: dataToExport.length };
    }
}

if (typeof globalThis !== 'undefined') {
    globalThis.BilibiliAudienceExtractor = BilibiliAudienceExtractor;
    globalThis.biliMd5 = biliMd5;
}
