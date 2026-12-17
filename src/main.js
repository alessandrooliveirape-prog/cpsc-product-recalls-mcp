import { Actor, log } from 'apify';

const API_URL = 'https://www.saferproducts.gov/RestWebServices/Recall';

function cleanText(value, maxLen = 0) {
    if (value === null || value === undefined) return '';
    const cleaned = String(value).replace(/\s+/g, ' ').trim();
    if (maxLen > 0 && cleaned.length > maxLen) {
        return `${cleaned.slice(0, maxLen - 1).trim()}…`;
    }
    return cleaned;
}

function isoDateDaysAgo(days) {
    return new Date(Date.now() - days * 86400 * 1000).toISOString().slice(0, 10);
}

function isValidIsoDate(s) {
    return /^\d{4}-\d{2}-\d{2}$/.test(cleanText(s));
}

function extractEntityNames(arr) {
    if (!Array.isArray(arr)) return [];
    return arr.map((x) => cleanText(x?.Name)).filter(Boolean);
}

async function fetchJsonWithRetry(url, maxRetries = 3) {
    let lastError = null;
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            const response = await fetch(url, {
                method: 'GET',
                headers: {
                    Accept: 'application/json',
                    'User-Agent': 'b2bdataforge-cpsc-recalls-mcp/0.1 (+https://apify.com/b2bdataforge)',
                },
            });
            if (response.status === 429 || response.status >= 500) {
                const waitMs = 1000 * attempt * attempt;
                log.warning(`CPSC API returned HTTP ${response.status}. Retrying in ${waitMs}ms (${attempt}/${maxRetries}).`);
                await new Promise((r) => setTimeout(r, waitMs));
                continue;
            }
            if (!response.ok) {
                const text = await response.text().catch(() => '');
                throw new Error(`CPSC API HTTP ${response.status}: ${text.slice(0, 400)}`);
            }
            return await response.json();
        } catch (err) {
            lastError = err;
            if (attempt < maxRetries) {
                await new Promise((r) => setTimeout(r, 800 * attempt));
            }
        }
    }
    throw lastError || new Error('Failed to fetch from CPSC SaferProducts API after retries.');
}

await Actor.init();

const startedAt = Date.now();
const input = (await Actor.getInput()) || {};

const searchQuery = cleanText(input.searchQuery).toLowerCase();
const productNameFilter = cleanText(input.productName);
const manufacturerFilter = cleanText(input.manufacturer);
const dateFrom = isValidIsoDate(input.dateFrom) ? cleanText(input.dateFrom) : isoDateDaysAgo(180);
const dateTo = isValidIsoDate(input.dateTo) ? cleanText(input.dateTo) : isoDateDaysAgo(0);
const maxItems = Math.min(Math.max(Number(input.maxItems) || 50, 1), 2000);

const params = new URLSearchParams();
params.set('format', 'json');
params.set('RecallDateStart', dateFrom);
params.set('RecallDateEnd', dateTo);
if (productNameFilter) params.set('ProductName', productNameFilter);
if (manufacturerFilter) params.set('Manufacturer', manufacturerFilter);

log.info('Starting US CPSC product recalls extraction.', {
    searchQuery: searchQuery || null,
    productName: productNameFilter || null,
    manufacturer: manufacturerFilter || null,
    dateFrom,
    dateTo,
    maxItems,
});

const requestUrl = `${API_URL}?${params.toString()}`;
const rawList = await fetchJsonWithRetry(requestUrl);
const recalls = Array.isArray(rawList) ? rawList : [];

const results = [];
const seenIds = new Set();

for (const r of recalls) {
    if (results.length >= maxItems) break;

    const recallId = cleanText(r?.RecallID);
    const recallNumber = cleanText(r?.RecallNumber) || recallId || 'N/A';
    const dedupeKey = recallId || recallNumber;
    if (seenIds.has(dedupeKey)) continue;

    const title = cleanText(r?.Title) || 'CPSC Product Recall';
    const products = Array.isArray(r?.Products) ? r.Products : [];
    const primaryProduct = products[0] || {};
    const productName = cleanText(primaryProduct.Name) || title;
    const productType = cleanText(primaryProduct.Type) || 'Consumer Product';
    const unitsAffected = cleanText(primaryProduct.NumberOfUnits) || 'Not specified';

    const mfrs = extractEntityNames(r?.Manufacturers);
    const imps = extractEntityNames(r?.Importers);
    const dists = extractEntityNames(r?.Distributors);
    const rets = extractEntityNames(r?.Retailers);
    const companyList = mfrs.length > 0 ? mfrs : (imps.length > 0 ? imps : (dists.length > 0 ? dists : rets));
    const manufacturer = companyList.length > 0 ? companyList.join('; ') : 'See recall notice';

    const hazards = extractEntityNames(r?.Hazards);
    const hazard = cleanText(hazards.join(' | '), 350) || cleanText(r?.Description, 350) || 'Safety hazard';
    const remedies = extractEntityNames(r?.Remedies);

    if (searchQuery) {
        const hay = `${title} ${productName} ${productType} ${manufacturer} ${hazard} ${cleanText(r?.Description)}`.toLowerCase();
        if (!hay.includes(searchQuery)) continue;
    }

    seenIds.add(dedupeKey);

    results.push({
        recallNumber,
        recallDate: cleanText(r?.RecallDate).slice(0, 10) || 'Unknown',
        title,
        productName,
        productType,
        unitsAffected,
        manufacturer,
        hazard,
        recallUrl: cleanText(r?.URL) || 'https://www.cpsc.gov/Recalls',
        recallId: recallId || null,
        description: cleanText(r?.Description, 1000) || null,
        remedy: cleanText(remedies.join(' | '), 800) || null,
        retailers: rets,
        consumerContact: cleanText(r?.ConsumerContact, 400) || null,
        scrapedAt: new Date().toISOString(),
    });
}

if (results.length > 0) {
    await Actor.pushData(results);
}

const metrics = {
    itemsSaved: results.length,
    totalFetchedInWindow: recalls.length,
    requestsMade: 1,
    durationMs: Date.now() - startedAt,
    dateWindow: { dateFrom, dateTo },
    filtersApplied: {
        searchQuery: searchQuery || null,
        productName: productNameFilter || null,
        manufacturer: manufacturerFilter || null,
    },
};

await Actor.setValue('RUN_METRICS', metrics);
log.info('US CPSC product recalls extraction completed.', metrics);

await Actor.exit();
