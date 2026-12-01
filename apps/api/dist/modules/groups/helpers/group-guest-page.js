"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FLASH_CODES = void 0;
exports.renderGroupNotFoundPage = renderGroupNotFoundPage;
exports.renderGroupBusyPage = renderGroupBusyPage;
exports.renderGroupInvalidPage = renderGroupInvalidPage;
exports.formatAmount = formatAmount;
exports.renderGroupPage = renderGroupPage;
exports.renderGroupActivityPage = renderGroupActivityPage;
const guest_page_1 = require("../../receipt-split/helpers/guest-page");
const app_locale_1 = require("../../../common/utils/app-locale");
const play_store_url_1 = require("../../../common/utils/play-store-url");
const APP_BASE = 'https://app.ai-budget.pl/';
const CSS = '*,*::before,*::after{box-sizing:border-box}body{font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:520px;margin:24px auto;padding:0 16px;color:#1d1c1d;background:#fafafa}' +
    '.card{background:#fff;border:1px solid #e5e5e5;border-radius:12px;padding:16px;margin-bottom:16px}h1{font-size:20px;margin:4px 0 8px}h2{font-size:16px;margin:0 0 10px}' +
    '.muted{color:#6b6b73;font-size:14px}.row{display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid #f0f0f0;font-size:14px}.row:last-child{border-bottom:none}' +
    '.pos{color:#1a7f37}.neg{color:#b3261e}.struck{text-decoration:line-through;color:#9a9aa3}.tag{font-size:11px;color:#6b6b73;border:1px solid #ddd;border-radius:6px;padding:0 6px;margin-left:6px}' +
    'label{display:block;font-size:13px;color:#6b6b73;margin:10px 0 4px}input[type=text],input[type=number],input[type=date],select{width:100%;padding:10px;border:1px solid #ddd;border-radius:8px;font-size:15px;font-family:inherit;background:#fff}' +
    '.pick{display:flex;gap:8px;align-items:center;margin:6px 0;font-size:14px}.pick input[type=number]{width:110px}.pick span{flex:1}' +
    '.btn{display:block;text-align:center;padding:12px;border-radius:8px;font-weight:600;text-decoration:none;margin:8px 0;border:none;width:100%;font-size:15px;font-family:inherit;cursor:pointer}' +
    '.btn-main{background:#1d1c1d;color:#fff}.btn-secondary{background:#f5f5f5;color:#1d1c1d;border:1px solid #ddd}.btn-small{display:inline-block;width:auto;padding:6px 10px;font-size:12px;margin:0}' +
    '.flash{background:#fff8e1;border:1px solid #f0d98c;border-radius:10px;padding:10px 12px;margin-bottom:16px;font-size:14px}' +
    '.inline{display:inline}form{margin:0}details summary{cursor:pointer;font-size:13px;color:#6b6b73}.code{word-break:break-all;font-size:12px;background:#f8f8f8;padding:8px;border-radius:6px;margin-top:6px}' +
    '.cta{background:#fff;border:1px solid #e5e5e5;border-radius:12px;padding:16px;margin-bottom:16px;text-align:center}.cta-title{font-size:14px;font-weight:600;margin-bottom:10px}.btn-cta{background:#E37F2B;color:#fff}.cta .play{display:inline-block;margin-top:6px;font-size:13px;color:#6b6b73}';
function pageShell(lang, title, bodyHtml) {
    return `<!doctype html><html lang="${(0, guest_page_1.escapeHtml)((0, app_locale_1.toIntlLocale)(lang))}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="same-origin"><meta name="robots" content="noindex"><title>${(0, guest_page_1.escapeHtml)(title)}</title><style>${CSS}</style></head><body>${bodyHtml}</body></html>`;
}
function messagePage(s, titleKey, bodyKey) {
    const body = `<div class="card"><h1>${(0, guest_page_1.escapeHtml)(s.t(titleKey))}</h1><p class="muted">${(0, guest_page_1.escapeHtml)(s.t(bodyKey))}</p></div>`;
    return pageShell(s.lang, s.t(titleKey), body);
}
function renderGroupNotFoundPage(s) {
    return messagePage(s, 'notFoundTitle', 'notFoundBody');
}
function renderGroupBusyPage(s) {
    return messagePage(s, 'busyTitle', 'busyBody');
}
function renderGroupInvalidPage(s) {
    return messagePage(s, 'invalidTitle', 'invalidBody');
}
function formatAmount(amount, currencyCode) {
    return `${amount.toFixed(2)} ${currencyCode}`;
}
const FLASH_KEYS = {
    joined: 'msgJoined',
    taken: 'msgTaken',
    nameclash: 'msgNameClash',
    invalid: 'msgInvalid',
    changed: 'msgChanged',
    forbidden: 'msgForbidden',
    limit: 'msgLimit',
    saved: 'msgSaved',
    added: 'msgAdded',
    addedfx: 'msgAddedFx',
    norate: 'msgNoRate',
    settled: 'msgSettled',
    linkfailed: 'msgLinkFailed',
    badcode: 'msgBadCode',
    alreadyin: 'msgAlreadyIn',
    toomuch: 'msgTooMuch',
    claimed: 'msgClaimed',
    claimsclosed: 'msgClaimsClosed',
    busy: 'msgBusy',
};
exports.FLASH_CODES = [...Object.keys(FLASH_KEYS), 'archived'];
const CTA_KEYS = {
    added: 'ctaAdded',
    form: 'ctaReceipt',
    settled: 'ctaSettled',
};
function ctaCard(s, moment) {
    const href = `${APP_BASE}?src=group&loc=${moment}&lang=${encodeURIComponent(s.lang)}`;
    const play = (0, play_store_url_1.playStoreUrl)({ src: 'group', loc: moment, lang: s.lang });
    return `<div class="cta"><div class="cta-title">${(0, guest_page_1.escapeHtml)(s.t(CTA_KEYS[moment]))}</div><a class="btn btn-cta" rel="noreferrer" href="${(0, guest_page_1.escapeHtml)(href)}">${(0, guest_page_1.escapeHtml)(s.t('ctaButton'))}</a><a class="play" rel="noreferrer" href="${(0, guest_page_1.escapeHtml)(play)}">${(0, guest_page_1.escapeHtml)(s.t('getAndroid'))}</a></div>`;
}
function methodName(s, method) {
    if (method === 'blik')
        return 'BLIK';
    if (method === 'revolut')
        return 'Revolut';
    if (method === 'paypal')
        return 'PayPal';
    if (method === 'cash')
        return s.t('methodCash');
    return s.t('methodOther');
}
function actionUrl(m, path) {
    return `/g/${encodeURIComponent(m.token)}${path}?lang=${encodeURIComponent(m.lang)}`;
}
function csrfField(m) {
    return m.me ? `<input type="hidden" name="csrf" value="${(0, guest_page_1.escapeHtml)(m.me.csrf)}">` : '';
}
function activityRows(m, s, allowActions) {
    if (m.activity.length === 0)
        return `<p class="muted">${(0, guest_page_1.escapeHtml)(s.t('noHistory'))}</p>`;
    return m.activity
        .map((a) => {
        if (a.kind === 'event') {
            return `<div class="row"><div class="muted">${(0, guest_page_1.escapeHtml)(s.t('eventMerged', a.subjectName, a.targetName))}</div></div>`;
        }
        if (a.kind === 'expense') {
            const del = allowActions && a.canDelete && !a.deleted && m.me
                ? `<form class="inline" method="post" action="${(0, guest_page_1.escapeHtml)(actionUrl(m, `/expenses/${encodeURIComponent(a.id)}/delete`))}">${csrfField(m)}<button class="btn btn-secondary btn-small" type="submit">${(0, guest_page_1.escapeHtml)(s.t('deleteButton'))}</button></form>`
                : '';
            const tag = a.deleted ? `<span class="tag">${(0, guest_page_1.escapeHtml)(s.t('deletedTag'))}</span>` : '';
            return `<div class="row"><div class="${a.deleted ? 'struck' : ''}">${(0, guest_page_1.escapeHtml)(a.description)}${tag}<div class="muted">${(0, guest_page_1.escapeHtml)(a.date)} · ${(0, guest_page_1.escapeHtml)(s.t('expensePaidBy', a.paidByName))}${a.addedByName ? ` · ${(0, guest_page_1.escapeHtml)(s.t('expenseAddedBy', a.addedByName))}` : ''}</div></div><div>${a.original ? `<span class="muted">${(0, guest_page_1.escapeHtml)(formatAmount(a.original.amount, a.original.currencyCode))} → </span>` : ''}${a.original?.manualRate ? `<span class="tag">${(0, guest_page_1.escapeHtml)(s.t('manualRateTag'))}</span> ` : ''}${(0, guest_page_1.escapeHtml)(formatAmount(a.amount, m.currencyCode))}<div>${del}</div></div></div>`;
        }
        const undo = allowActions && a.canVoid && !a.voided && m.me
            ? `<form class="inline" method="post" action="${(0, guest_page_1.escapeHtml)(actionUrl(m, `/settlements/${encodeURIComponent(a.id)}/void`))}">${csrfField(m)}<button class="btn btn-secondary btn-small" type="submit">${(0, guest_page_1.escapeHtml)(s.t('undoButton'))}</button></form>`
            : '';
        const tag = a.voided ? `<span class="tag">${(0, guest_page_1.escapeHtml)(s.t('voidedTag'))}</span>` : '';
        return `<div class="row"><div class="${a.voided ? 'struck' : ''}">${(0, guest_page_1.escapeHtml)(s.t('settlementLine', a.fromName, a.toName))}${tag}</div><div>${(0, guest_page_1.escapeHtml)(formatAmount(a.amount, m.currencyCode))}<div>${undo}</div></div></div>`;
    })
        .join('');
}
function renderTransfers(m, s) {
    if (m.transfers.length === 0)
        return `<p class="muted">${(0, guest_page_1.escapeHtml)(s.t('nothingToSettle'))}</p>`;
    return m.transfers
        .map((t, i) => {
        const settleForm = m.me && !m.archived && t.canSettle
            ? `<form method="post" action="${(0, guest_page_1.escapeHtml)(actionUrl(m, '/settle'))}">${csrfField(m)}<input type="hidden" name="fromMemberId" value="${(0, guest_page_1.escapeHtml)(t.fromId)}"><input type="hidden" name="toMemberId" value="${(0, guest_page_1.escapeHtml)(t.toId)}"><label for="sa-${i}">${(0, guest_page_1.escapeHtml)(s.t('settleAmountLabel', m.currencyCode))}</label><input id="sa-${i}" type="text" name="amount" value="${(0, guest_page_1.escapeHtml)(t.amount.toFixed(2))}" inputmode="decimal" maxlength="10" autocomplete="off" required><p class="muted">${(0, guest_page_1.escapeHtml)(s.t('settlePartialHint', formatAmount(t.maxAmount, m.currencyCode)))}</p><input type="hidden" name="v" value="${m.ledgerVersion}"><input type="hidden" name="rid" value="${(0, guest_page_1.escapeHtml)(m.rid)}-${(0, guest_page_1.escapeHtml)(t.fromId.slice(0, 8))}${(0, guest_page_1.escapeHtml)(t.toId.slice(0, 8))}"><button class="btn btn-secondary" type="submit">${(0, guest_page_1.escapeHtml)(s.t(t.iAmReceiver ? 'markReceived' : 'markPaid'))}</button></form>`
            : '';
        let pay = '';
        if (t.pay) {
            const label = methodName(s, t.pay.method);
            pay = t.pay.link
                ? `<a class="btn btn-secondary" rel="noreferrer" href="${(0, guest_page_1.escapeHtml)(t.pay.link)}">${(0, guest_page_1.escapeHtml)(s.t('payWith', label))}</a><div class="muted">${(0, guest_page_1.escapeHtml)(t.pay.handle)}</div>`
                : `<div class="muted">${(0, guest_page_1.escapeHtml)(label)}: ${(0, guest_page_1.escapeHtml)(t.pay.handle)}</div>`;
        }
        return `<div class="row" style="display:block"><div style="display:flex;justify-content:space-between"><span>${(0, guest_page_1.escapeHtml)(s.t('transferLine', t.fromName, t.toName))}</span><strong>${(0, guest_page_1.escapeHtml)(formatAmount(t.amount, m.currencyCode))}</strong></div>${pay}${settleForm}</div>`;
    })
        .join('');
}
function renderBalances(m, s) {
    return m.members
        .map((b) => {
        const abs = Math.abs(b.balance);
        let text;
        let cls = '';
        if (abs < 0.005)
            text = s.t('balanceEven');
        else if (b.balance > 0) {
            text = s.t('balanceOwed', formatAmount(abs, m.currencyCode));
            cls = 'pos';
        }
        else {
            text = s.t('balanceOwes', formatAmount(abs, m.currencyCode));
            cls = 'neg';
        }
        return `<div class="row"><span>${(0, guest_page_1.escapeHtml)(b.name)}</span><span class="${cls}">${(0, guest_page_1.escapeHtml)(text)}</span></div>`;
    })
        .join('');
}
function renderPicker(m, s) {
    const names = m.claimable
        .map((c) => `<form method="post" action="${(0, guest_page_1.escapeHtml)(actionUrl(m, '/join'))}"><input type="hidden" name="memberId" value="${(0, guest_page_1.escapeHtml)(c.id)}"><button class="btn btn-secondary" type="submit">${(0, guest_page_1.escapeHtml)(c.name)}</button></form>`)
        .join('');
    return `<div class="card"><h2>${(0, guest_page_1.escapeHtml)(s.t('whoTitle'))}</h2><p class="muted">${(0, guest_page_1.escapeHtml)(s.t('whoHint'))}</p>${names}<details><summary>${(0, guest_page_1.escapeHtml)(s.t('notOnList'))}</summary><form method="post" action="${(0, guest_page_1.escapeHtml)(actionUrl(m, '/join'))}"><label for="n">${(0, guest_page_1.escapeHtml)(s.t('nameLabel'))}</label><input id="n" type="text" name="name" maxlength="40" required><button class="btn btn-main" type="submit">${(0, guest_page_1.escapeHtml)(s.t('joinButton'))}</button></form></details><details><summary>${(0, guest_page_1.escapeHtml)(s.t('restoreFormTitle'))}</summary><form method="post" action="${(0, guest_page_1.escapeHtml)(actionUrl(m, '/restore'))}"><label for="rc">${(0, guest_page_1.escapeHtml)(s.t('restoreCodeLabel'))}</label><input id="rc" type="text" name="code" maxlength="32" minlength="32" pattern="[a-f0-9]{32}" autocomplete="off" required><button class="btn btn-secondary" type="submit">${(0, guest_page_1.escapeHtml)(s.t('restoreButton'))}</button></form></details></div>`;
}
function renderExpenseForm(m, s) {
    const memberRows = m.members
        .map((mem) => `<div class="pick"><input type="checkbox" name="inc_${(0, guest_page_1.escapeHtml)(mem.id)}" value="1" checked><span>${(0, guest_page_1.escapeHtml)(mem.name)}</span><input type="number" name="amt_${(0, guest_page_1.escapeHtml)(mem.id)}" step="0.01" min="0" inputmode="decimal"></div>`)
        .join('');
    const payers = m.members
        .map((mem) => `<option value="${(0, guest_page_1.escapeHtml)(mem.id)}"${mem.id === m.me?.id ? ' selected' : ''}>${(0, guest_page_1.escapeHtml)(mem.name)}</option>`)
        .join('');
    const currencies = (m.entryCurrencies.length ? m.entryCurrencies : [m.currencyCode])
        .map((c) => `<option value="${(0, guest_page_1.escapeHtml)(c)}"${c === m.currencyCode ? ' selected' : ''}>${(0, guest_page_1.escapeHtml)(c)}</option>`)
        .join('');
    return `<div class="card"><h2>${(0, guest_page_1.escapeHtml)(s.t('addHeading'))}</h2><form method="post" action="${(0, guest_page_1.escapeHtml)(actionUrl(m, '/expenses'))}">${csrfField(m)}<input type="hidden" name="rid" value="${(0, guest_page_1.escapeHtml)(m.rid)}"><label for="d">${(0, guest_page_1.escapeHtml)(s.t('descLabel'))}</label><input id="d" type="text" name="description" maxlength="120" required><label for="a">${(0, guest_page_1.escapeHtml)(s.t('amountPlainLabel'))}</label><input id="a" type="number" name="amount" step="0.01" min="0.01" inputmode="decimal" required><label for="cur">${(0, guest_page_1.escapeHtml)(s.t('currencyLabel'))}</label><select id="cur" name="currency">${currencies}</select><p class="muted">${(0, guest_page_1.escapeHtml)(s.t('fxHint', m.currencyCode))}</p><label for="dt">${(0, guest_page_1.escapeHtml)(s.t('dateLabel'))}</label><input id="dt" type="date" name="date" value="${(0, guest_page_1.escapeHtml)(m.today)}"><label for="p">${(0, guest_page_1.escapeHtml)(s.t('paidByLabel'))}</label><select id="p" name="paidBy">${payers}</select><label for="st">${(0, guest_page_1.escapeHtml)(s.t('splitLabel'))}</label><select id="st" name="splitType"><option value="equal">${(0, guest_page_1.escapeHtml)(s.t('splitEqual'))}</option><option value="exact">${(0, guest_page_1.escapeHtml)(s.t('splitExact'))}</option></select><p class="muted">${(0, guest_page_1.escapeHtml)(s.t('splitHint'))}</p>${memberRows}<button class="btn btn-main" type="submit">${(0, guest_page_1.escapeHtml)(s.t('addButton'))}</button></form>${ctaCard(s, 'form')}</div>`;
}
function renderClaimReceipts(m, s) {
    if (!m.me || m.archived || m.receipts.length === 0)
        return '';
    const blocks = m.receipts
        .map((r) => {
        const rows = r.lines
            .map((l) => {
            const label = `${(0, guest_page_1.escapeHtml)(l.name)} <span class="muted">${(0, guest_page_1.escapeHtml)(formatAmount(l.price, r.itemCurrency))}${l.claimants > 1 ? ` · ${(0, guest_page_1.escapeHtml)(s.t('claimsSharedWith', l.claimants))}` : ''}${l.mine ? ` · ${(0, guest_page_1.escapeHtml)(s.t('claimsYourPart', formatAmount(l.myPart, r.itemCurrency)))}` : ''}</span>`;
            if (l.handSplit) {
                return `<div class="pick"><span>${label} <span class="tag">${(0, guest_page_1.escapeHtml)(s.t('claimsHandSplit', r.payerName))}</span></span></div>`;
            }
            const id = (0, guest_page_1.escapeHtml)(l.id);
            return `<div class="pick"><input type="hidden" name="l_${id}" value="1"><input type="checkbox" id="c-${id}" name="c_${id}" value="1"${l.mine ? ' checked' : ''}><label for="c-${id}" style="margin:0;color:inherit;font-size:14px;flex:1">${label}</label></div>`;
        })
            .join('');
        const summary = s.t('claimsSummary', r.description, formatAmount(r.amount, m.currencyCode), r.openUntil);
        return `<details><summary>${(0, guest_page_1.escapeHtml)(summary)}</summary><form method="post" action="${(0, guest_page_1.escapeHtml)(actionUrl(m, `/expenses/${encodeURIComponent(r.id)}/claims`))}">${csrfField(m)}<p class="muted">${(0, guest_page_1.escapeHtml)(s.t('claimsHint', r.payerName))}</p>${rows}<p class="muted">${(0, guest_page_1.escapeHtml)(s.t('claimsYourTotal', formatAmount(r.myTotal, r.itemCurrency)))}</p><button class="btn btn-main" type="submit">${(0, guest_page_1.escapeHtml)(s.t('claimsSaveButton'))}</button></form></details>`;
    })
        .join('');
    return `<div class="card"><h2>${(0, guest_page_1.escapeHtml)(s.t('claimsHeading'))}</h2>${blocks}</div>`;
}
function renderPaymentForm(m, s) {
    const cur = m.me?.paymentMethod ?? '';
    const opt = (value, label) => `<option value="${(0, guest_page_1.escapeHtml)(value)}"${cur === value ? ' selected' : ''}>${(0, guest_page_1.escapeHtml)(label)}</option>`;
    return `<div class="card"><h2>${(0, guest_page_1.escapeHtml)(s.t('paymentHeading'))}</h2><p class="muted">${(0, guest_page_1.escapeHtml)(s.t('paymentHint'))}</p><form method="post" action="${(0, guest_page_1.escapeHtml)(actionUrl(m, '/payment-info'))}">${csrfField(m)}<label for="pm">${(0, guest_page_1.escapeHtml)(s.t('methodLabel'))}</label><select id="pm" name="paymentMethod">${opt('', s.t('methodNone'))}${opt('blik', 'BLIK')}${opt('revolut', 'Revolut')}${opt('paypal', 'PayPal')}${opt('cash', s.t('methodCash'))}${opt('other', s.t('methodOther'))}</select><label for="ph">${(0, guest_page_1.escapeHtml)(s.t('handleLabel'))}</label><input id="ph" type="text" name="paymentHandle" maxlength="64" value="${(0, guest_page_1.escapeHtml)(m.me?.paymentHandle ?? '')}"><button class="btn btn-main" type="submit">${(0, guest_page_1.escapeHtml)(s.t('saveButton'))}</button></form></div>`;
}
function renderLinkCard(m, s) {
    const form = (target, key) => `<form method="post" action="${(0, guest_page_1.escapeHtml)(actionUrl(m, '/link'))}">${csrfField(m)}<input type="hidden" name="target" value="${target}"><button class="btn btn-secondary" type="submit">${(0, guest_page_1.escapeHtml)(s.t(key))}</button></form>`;
    return `<div class="card"><h2>${(0, guest_page_1.escapeHtml)(s.t('linkHeading'))}</h2><p class="muted">${(0, guest_page_1.escapeHtml)(s.t('linkHint'))}</p>${form('web', 'linkWeb')}${m.showAndroidAppButton ? form('app', 'linkApp') : ''}</div>`;
}
function renderGroupPage(m, s, cta) {
    const title = `${m.emoji ? `${m.emoji} ` : ''}${m.groupName}`;
    const flashKey = m.flash ? FLASH_KEYS[m.flash] : undefined;
    const flash = flashKey ? `<div class="flash">${(0, guest_page_1.escapeHtml)(s.t(flashKey, m.currencyCode))}</div>` : '';
    const archived = m.archived ? `<div class="flash">${(0, guest_page_1.escapeHtml)(s.t('archivedNote'))}</div>` : '';
    const header = `<div class="card"><h1>${(0, guest_page_1.escapeHtml)(title)}</h1>${m.me
        ? `<p class="muted">${(0, guest_page_1.escapeHtml)(s.t('youAre', m.me.name))}</p><form method="post" action="${(0, guest_page_1.escapeHtml)(actionUrl(m, '/forget'))}">${csrfField(m)}<button class="btn btn-secondary btn-small" type="submit">${(0, guest_page_1.escapeHtml)(s.t('notMe'))}</button></form>`
        : ''}</div>`;
    const restore = m.me?.restoreCode
        ? `<div class="card"><details><summary>${(0, guest_page_1.escapeHtml)(s.t('restoreSummary'))}</summary><p class="muted">${(0, guest_page_1.escapeHtml)(s.t('restoreHint', m.me.name))}</p><div class="code">${(0, guest_page_1.escapeHtml)(m.me.restoreCode)}</div></details></div>`
        : '';
    const picker = !m.me && !m.archived ? renderPicker(m, s) : '';
    const ctaAfter = m.me && cta && cta !== 'form' ? ctaCard(s, cta) : '';
    const writeBlocks = m.me && !m.archived ? `${renderExpenseForm(m, s)}${renderPaymentForm(m, s)}${renderLinkCard(m, s)}` : '';
    const body = [
        flash,
        archived,
        header,
        restore,
        picker,
        ctaAfter,
        `<div class="card"><h2>${(0, guest_page_1.escapeHtml)(s.t('balancesHeading'))}</h2>${renderBalances(m, s)}</div>`,
        `<div class="card"><h2>${(0, guest_page_1.escapeHtml)(s.t('transfersHeading'))}</h2>${m.claimsOpen ? `<p class="muted">${(0, guest_page_1.escapeHtml)(s.t('settleClaimsOpenNote'))}</p>` : ''}${renderTransfers(m, s)}</div>`,
        renderClaimReceipts(m, s),
        writeBlocks,
        `<div class="card"><h2>${(0, guest_page_1.escapeHtml)(s.t('historyHeading'))}</h2>${activityRows(m, s, !m.archived)}${m.nextBefore
            ? `<a class="btn btn-secondary" href="${(0, guest_page_1.escapeHtml)(`/g/${encodeURIComponent(m.token)}/activity?before=${encodeURIComponent(m.nextBefore)}&lang=${encodeURIComponent(m.lang)}`)}">${(0, guest_page_1.escapeHtml)(s.t('olderHistory'))}</a>`
            : ''}</div>`,
    ].join('');
    return pageShell(s.lang, title, body);
}
function renderGroupActivityPage(m, s) {
    const title = `${m.emoji ? `${m.emoji} ` : ''}${m.groupName}`;
    const body = `<div class="card"><h1>${(0, guest_page_1.escapeHtml)(title)}</h1><h2>${(0, guest_page_1.escapeHtml)(s.t('historyHeading'))}</h2>${activityRows(m, s, false)}${m.nextBefore
        ? `<a class="btn btn-secondary" href="${(0, guest_page_1.escapeHtml)(`/g/${encodeURIComponent(m.token)}/activity?before=${encodeURIComponent(m.nextBefore)}&lang=${encodeURIComponent(m.lang)}`)}">${(0, guest_page_1.escapeHtml)(s.t('olderHistory'))}</a>`
        : ''}<a class="btn btn-secondary" href="${(0, guest_page_1.escapeHtml)(`/g/${encodeURIComponent(m.token)}?lang=${encodeURIComponent(m.lang)}`)}">${(0, guest_page_1.escapeHtml)(s.t('backToGroup'))}</a></div>`;
    return pageShell(s.lang, title, body);
}
//# sourceMappingURL=group-guest-page.js.map