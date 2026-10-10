// ============================================
// Taobao Guanghe - MTOP API 脚本注入
// 在页面上下文中执行，用于调用 MTOP API
// ============================================

(function () {
    if (globalThis.__taobaoGuangheLoaded) return;
    globalThis.__taobaoGuangheLoaded = true;

    function normalizeError(err) {
        if (err instanceof Error) return err;
        const ret = (err && err.ret && err.ret[0]) ? err.ret[0] : '';
        const message = ret || (err && (err.message || err.msg)) || 'Unknown MTOP error';
        const wrapped = new Error(message);
        wrapped.ret = ret;
        wrapped.origin = err;
        return wrapped;
    }

    async function fetchGuangheData(pageNo) {
        const requestData = {
            condition: JSON.stringify({ showContentDiagnosis: true }),
            source: 'guanghe',
            mode: 0,
            scene: 'workList',
            agentType: '',
            pageSize: 20,
            pageNo: pageNo,
            channelLocation: 'creator_contentmanagement',
            promoteSourceUrl: 'https://creator.guanghe.taobao.com/page/workspace/tb',
            version: 2
        };

        const api = 'mtop.taobao.gcm.content.admin.list';
        const v = '1.0';

        const mtopRequest = (data) => new Promise((resolve, reject) => {
            const sdk = (typeof lib === 'object' && lib.mtop)
                ? lib.mtop
                : (typeof mtopSdk === 'object' && typeof mtopSdk.request === 'function')
                    ? mtopSdk
                    : null;
            if (!sdk) {
                reject(new Error('No mtop SDK available on page'));
                return;
            }
            sdk.request({
                api: api,
                v: v,
                data: data,
                type: 'GET',
                dataType: 'jsonp'
            }, (res) => resolve(res), (err) => reject(normalizeError(err)));
        });

        try {
            return await mtopRequest(requestData);
        } catch (firstErr) {
            console.warn('[TaobaoGuangheInject] Plain-data request failed:', firstErr.message, '- retrying with JSON-wrapped data...');
            try {
                return await mtopRequest({ data: JSON.stringify(requestData) });
            } catch (secondErr) {
                console.warn('[TaobaoGuangheInject] SDK calls failed, falling back to raw JSONP fetch:', secondErr.message);
                return await rawFetch(pageNo, requestData);
            }
        }
    }

    async function rawFetch(pageNo, requestData) {
        const apiUrl = 'https://h5api.m.taobao.com/h5/mtop.taobao.gcm.content.admin.list/1.0/';
        const t = Date.now();
        const params = new URLSearchParams({
            jsv: '2.6.1',
            appKey: '12574478',
            t: String(t),
            api: 'mtop.taobao.gcm.content.admin.list',
            v: '1.0',
            dataType: 'originaljsonp',
            syncCookieMode: 'true',
            preventFallback: 'true',
            type: 'originaljsonp',
            callback: 'mtopjsonp9',
            data: JSON.stringify(requestData)
        });

        const resp = await fetch(`${apiUrl}?${params.toString()}`, {
            credentials: 'include'
        });
        const text = await resp.text();
        console.log('[TaobaoGuangheInject] Raw JSONP response:', text.substring(0, 300));
        const match = text.match(/\w+\((.*)\)/s);
        if (!match) throw new Error('Invalid JSONP response: ' + text.substring(0, 200));
        return JSON.parse(match[1]);
    }

    globalThis.__taobaoGuangheFetch = fetchGuangheData;

    document.addEventListener('__TAOBAO_GUANGHE_REQ__', async (e) => {
        const { pageNo, requestId } = e.detail;
        console.log('[TaobaoGuangheInject] Received request:', requestId, 'pageNo:', pageNo);
        try {
            const result = await fetchGuangheData(pageNo);
            console.log('[TaobaoGuangheInject] API result:', JSON.stringify(result).substring(0, 500));
            document.dispatchEvent(new CustomEvent('__TAOBAO_GUANGHE_RESP__', {
                detail: { requestId, data: result, error: null }
            }));
        } catch (err) {
            console.error('[TaobaoGuangheInject] API error:', err);
            document.dispatchEvent(new CustomEvent('__TAOBAO_GUANGHE_RESP__', {
                detail: { requestId, data: null, error: err.message || String(err) }
            }));
        }
    });
})();
