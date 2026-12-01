"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.escapeHtml = escapeHtml;
exports.renderNotFoundPage = renderNotFoundPage;
exports.buildGuestPayLink = buildGuestPayLink;
exports.renderGuestPage = renderGuestPage;
exports.renderGroupPickerPage = renderGroupPickerPage;
exports.renderGroupConfirmPage = renderGroupConfirmPage;
const play_store_url_1 = require("../../../common/utils/play-store-url");
function escapeHtml(s) {
    return s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
function pageShell(title, bodyHtml) {
    return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>${escapeHtml(title)}</title><style>*,*::before,*::after{box-sizing:border-box}body{font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:520px;margin:32px auto;padding:0 20px;color:#1d1c1d;background:#fafafa}.card{background:#fff;border:1px solid #e5e5e5;border-radius:12px;padding:20px;margin-bottom:16px}h1{font-size:19px;margin:8px 0 4px}.muted{color:#6b6b73;font-size:14px}.amount{font-size:36px;font-weight:700;margin:4px 0 12px}.items{margin:8px 0 16px;padding:0;list-style:none}.items li{padding:6px 0;border-bottom:1px solid #f0f0f0;font-size:14px}.item-row{display:flex;justify-content:space-between}.items .shared{color:#6b6b73;font-size:12px;white-space:nowrap}.flag{margin-top:4px}.flag summary{cursor:pointer;font-size:12px;color:#6b6b73;list-style:none}.flag summary::-webkit-details-marker{display:none}.flag textarea{width:100%;margin:6px 0;padding:8px;border:1px solid #ddd;border-radius:6px;font-family:inherit;font-size:13px;resize:vertical;min-height:50px}.btn-flag{padding:8px;font-size:13px;margin:4px 0 0}.flag-reported{font-size:12px;color:#6b6b73;margin-top:4px}.whole-share-flag{margin-top:12px}.btn{display:block;text-align:center;padding:14px;border-radius:8px;font-weight:600;text-decoration:none;margin:8px 0;border:none;width:100%;font-size:15px;font-family:inherit;cursor:pointer}.btn-primary{background:#E37F2B;color:#fff}.btn-secondary{background:#f5f5f5;color:#1d1c1d;border:1px solid #ddd}.blik-box{background:#f8f8f8;border-radius:8px;padding:12px;margin:8px 0;font-size:14px}.pay-method{font-weight:600;font-size:13px;margin-bottom:4px}.pay-handle{color:#6b6b73;font-size:13px;margin-bottom:8px}form{margin:0}.footer{text-align:center;margin-top:20px;font-size:12px;color:#9a9aa3}.footer a{color:#9a9aa3}.cta{background:#fff;border:1px solid #e5e5e5;border-radius:12px;padding:16px;margin-top:20px;text-align:center}.cta-title{font-size:14px;font-weight:600;margin-bottom:12px}.btn-cta{background:#E37F2B;color:#fff}.cta .play{display:inline-block;margin-top:6px;font-size:13px;color:#6b6b73}.btn-receipt{background:#f5f5f5;color:#1d1c1d;border:1px solid #ddd;margin-bottom:16px}</style></head><body>${bodyHtml}</body></html>`;
}
function renderNotFoundPage(strings) {
    const body = `<div class="card"><h1>${escapeHtml(strings.notFoundTitle)}</h1><p class="muted">${escapeHtml(strings.notFoundBody)}</p></div>`;
    return pageShell(strings.notFoundTitle, body);
}
function buildGuestPayLink(paymentMethod, paymentHandle, amount, currencyCode) {
    if (paymentMethod === 'revolut' && paymentHandle) {
        return {
            paymentLink: `https://revolut.me/${encodeURIComponent(paymentHandle)}?amount=${encodeURIComponent(String(amount))}&currency=${currencyCode}`,
            instructions: null,
        };
    }
    if (paymentMethod === 'paypal' && paymentHandle) {
        return {
            paymentLink: `https://paypal.me/${encodeURIComponent(paymentHandle)}/${encodeURIComponent(String(amount))}${currencyCode}`,
            instructions: null,
        };
    }
    if (paymentMethod === 'blik' && paymentHandle) {
        return { paymentLink: null, instructions: 'blik' };
    }
    if (paymentMethod === 'other' && paymentHandle) {
        return { paymentLink: null, instructions: 'other' };
    }
    if (paymentMethod === 'cash' && paymentHandle) {
        return { paymentLink: null, instructions: 'cash' };
    }
    return { paymentLink: null, instructions: null };
}
const STORE_URL_ANDROID = (0, play_store_url_1.playStoreUrl)({ src: 'split', loc: 'guest' });
const APP_URL = 'https://app.ai-budget.pl/?src=split&loc=guest';
function renderGuestPage(model, strings) {
    const merchantLabel = model.merchant ? escapeHtml(model.merchant) : escapeHtml(strings.genericMerchant);
    const renderFlagBlock = (itemId, flagged) => {
        if (flagged) {
            return `<div class="flag-reported">${escapeHtml(strings.flagReported)}</div>`;
        }
        const hiddenItemId = itemId
            ? `<input type="hidden" name="itemId" value="${escapeHtml(itemId)}">`
            : '';
        const summary = itemId ? strings.flagSomethingWrong : strings.flagWholeShareSummary;
        return `<details class="flag"><summary>${escapeHtml(summary)}</summary><form method="post" action="${escapeHtml(model.flagAction)}">${hiddenItemId}<textarea name="note" maxlength="500" placeholder="${escapeHtml(strings.flagNotePlaceholder)}"></textarea><button type="submit" class="btn btn-secondary btn-flag">${escapeHtml(strings.flagSubmit)}</button></form></details>`;
    };
    const itemsHtml = model.items && model.items.length > 0
        ? `<div class="muted">${escapeHtml(strings.yourItemsHeading)}</div><ul class="items">${model.items
            .map((item) => {
            const shared = typeof item.shareBp === 'number' && item.shareBp < 10000
                ? ` <span class="shared">${escapeHtml(strings.shareMarker(Math.round(item.shareBp / 100)))}</span>`
                : item.sharedWith > 1
                    ? ` <span class="shared">${escapeHtml(strings.sharedMarker(item.sharedWith))}</span>`
                    : '';
            return `<li><div class="item-row"><span>${escapeHtml(item.description)}${shared}</span><span>${item.amount.toFixed(2)}</span></div>${renderFlagBlock(item.id, item.flagged)}</li>`;
        })
            .join('')}</ul>`
        : `<p class="muted">${escapeHtml(strings.equalShareNote)}</p>`;
    const wholeShareFlagHtml = `<div class="whole-share-flag">${renderFlagBlock(null, model.wholeShareFlagged)}</div>`;
    const hasClaimedPayment = model.status === 'claimed' || model.status === 'settled';
    let payHtml = '';
    if (!hasClaimedPayment) {
        const blocks = model.paymentMethods
            .map((block) => {
            const methodLabel = strings.methodLabel(block.method);
            if (block.paymentLink) {
                return `<a class="btn btn-primary" rel="noreferrer" href="${escapeHtml(block.paymentLink)}">${escapeHtml(strings.payButton(methodLabel))}</a><div class="pay-handle">${escapeHtml(block.handle)}</div>`;
            }
            if (block.instructions === 'blik') {
                return `<div class="blik-box"><div class="pay-method">${escapeHtml(methodLabel)}</div><div>${escapeHtml(strings.blikInstructions(block.handle))}</div></div>`;
            }
            if (block.instructions === 'other') {
                return `<div class="blik-box"><div class="pay-method">${escapeHtml(methodLabel)}</div><div>${escapeHtml(strings.otherInstructions(block.handle))}</div></div>`;
            }
            if (block.instructions === 'cash') {
                return `<div class="blik-box"><div class="pay-method">${escapeHtml(methodLabel)}</div><div>${escapeHtml(strings.cashInstructions(block.handle))}</div></div>`;
            }
            return null;
        })
            .filter((html) => html !== null);
        payHtml = blocks.length > 0 ? blocks.join('') : `<p class="muted">${escapeHtml(strings.noPaymentInfo)}</p>`;
    }
    const receiptHtml = model.receiptUrl
        ? `<a class="btn btn-receipt" target="_blank" rel="noopener noreferrer" href="${escapeHtml(model.receiptUrl)}">${escapeHtml(strings.viewReceipt)}</a>`
        : '';
    let actionHtml;
    if (model.status === 'settled') {
        actionHtml = `<p class="muted">${escapeHtml(strings.settledNotice)}</p>`;
    }
    else if (model.status === 'claimed') {
        actionHtml = `<p class="muted">${escapeHtml(strings.claimedNotice)}</p>`;
    }
    else {
        actionHtml = `<form method="post" action="${escapeHtml(model.postPaidAction)}"><button type="submit" class="btn btn-secondary">${escapeHtml(strings.iPaidButton)}</button></form>`;
    }
    const body = `<div class="card">
    <div class="muted">${merchantLabel} · ${escapeHtml(model.dateLabel)}</div>
    <h1>${escapeHtml(strings.greeting(model.guestName))}</h1>
    <div class="muted">${escapeHtml(strings.paidByLine(model.payerName))}</div>
    ${itemsHtml}
    ${wholeShareFlagHtml}
    ${receiptHtml}
    <div class="muted">${escapeHtml(strings.yourShareLabel)}</div>
    <div class="amount">${model.amount.toFixed(2)} ${escapeHtml(model.currencyCode)}</div>
    ${payHtml}
    ${actionHtml}
  </div>
  <div class="cta">
    <!-- Deliberately NOT .btn-primary: that class means "a payment action is
         available" and the suite asserts on it to prove the pay affordance
         disappears once a share is claimed. An acquisition link must never be
         able to satisfy that assertion. -->
    <div class="cta-title">${escapeHtml(strings.poweredBy)}</div>
    <a class="btn btn-cta" rel="noreferrer" href="${APP_URL}">${escapeHtml(strings.ctaButton)}</a>
    <a class="play" rel="noreferrer" href="${escapeHtml(STORE_URL_ANDROID)}">${escapeHtml(strings.getAndroid)}</a>
  </div>`;
    return pageShell(strings.title(model.merchant ?? strings.genericMerchant), body);
}
function renderGroupPickerPage(model, strings) {
    const merchantLabel = model.merchant ?? strings.genericMerchant;
    const title = strings.groupPickerTitle(escapeHtml(merchantLabel));
    const rows = model.entries
        .map((entry) => `<a class="btn btn-secondary" href="${escapeHtml(entry.href)}">${escapeHtml(entry.name)}</a>`)
        .join('');
    const body = `<div class="card">
    <h1>${title}</h1>
    <p class="muted">${escapeHtml(strings.groupPickerHint)}</p>
    ${rows}
  </div>`;
    return pageShell(strings.groupPickerTitle(merchantLabel), body);
}
function renderGroupConfirmPage(model, strings) {
    const question = strings.pickedConfirmQuestion(escapeHtml(model.name));
    const body = `<div class="card">
    <h1>${question}</h1>
    <a class="btn btn-primary" href="${escapeHtml(model.yesHref)}">${escapeHtml(strings.pickedConfirmYes)}</a>
    <a class="btn btn-secondary" href="${escapeHtml(model.noHref)}">${escapeHtml(strings.pickedConfirmNo)}</a>
  </div>`;
    return pageShell(strings.pickedConfirmQuestion(model.name), body);
}
//# sourceMappingURL=guest-page.js.map