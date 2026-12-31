# Voice Input & Receipt Scanning

> Let AI do the work. Speak your expense naturally or photograph a receipt — the app extracts amount, description, merchant, and category automatically.

## Voice Expense

![Voice Expense screen](../img/voice-expense-4.jpg)

### How It Works

1. Tap **Voice Input** from the Dashboard quick actions, or tap **+** on the Transactions screen and select **Voice Input**
2. You'll see a large microphone icon with the text **"Tap to start speaking"**
3. Tap the microphone button to start recording
4. Speak naturally, for example: *"Coffee at Starbucks, five dollars"*
5. Tap again to stop recording
6. The app processes your speech and extracts expense details

### Confirmation Screen

After processing, you'll see a confirmation with the parsed data:

- **Amount** — extracted from your speech (editable)
- **Description** — what the expense was for (editable)
- **Merchant** — where you spent (editable)
- **Category** — automatically assigned (editable)
- **Confidence** indicator — High confidence or Medium confidence

Review the details, make any corrections, then:
- Tap **Save Expense** to confirm and save
- Tap **Try Again** to re-record

After saving, you can tap **Add Another** to record a new voice expense.

### Tips for Best Results

- Speak clearly and include both the item/description and the amount
- Include the merchant name if relevant (e.g., "Lunch at McDonald's, twelve euros")
- Specify the currency if it's different from your default
- Keep it simple — one expense per recording

## Scan Receipt

![Scan Receipt screen](../img/scan-receipt-4.jpg)

### How It Works

1. Tap **Scan Receipt** from the Dashboard quick actions, or tap **+** on the Transactions screen and select **Scan Receipt**
2. You'll see three options:
   - **Take Photo** — opens your camera to photograph the receipt
   - **Choose from Gallery** — select an existing photo
   - **Upload PDF** — pick a PDF file (digital invoices, scanned receipts up to 10 MB). If the PDF is locked, the app asks for its password and does not save it.
3. Optionally, enter **Additional instructions for AI** (e.g., "Split equally between two people", "Ignore the tip")
4. The app analyzes the receipt and extracts data

### Confirmation Screen

After AI analysis, you'll see:

- **Total Amount** — extracted from the receipt (editable)
- **Description** — generated summary (editable)
- **Merchant** — store/restaurant name (editable)
- **Category** — automatically assigned (editable)
- **Date** — from the receipt (editable)
- **Items** — individual line items with quantities and prices (if detected) — tap any item to edit it, delete it, or add one the scan missed (see **Editing Items** below)
- **Discount** — discount amount (if present on receipt)
- **Confidence** indicator — High or Medium
- **Save receipt image** toggle — keep the photo attached to the expense

Review and correct any details, then:
- Tap **Save Expense** to confirm
- Tap **Scan Again** to try a different photo

### Zooming In on the Receipt

Tap the small receipt photo on the confirmation screen — or the receipt on an expense's detail screen — to open it full screen. On a phone, pinch to zoom in (up to 5×), double-tap to zoom in on that spot and double-tap again to see the whole receipt, and drag with one finger to move around while zoomed. In the browser, scroll the mouse wheel to zoom where the pointer is, drag to move, double-click to zoom in or out, or use the **+**, **−** and fit buttons in the corner. The receipt always opens showing the whole page. PDF receipts open as before.

### Tips for Best Results

- Photograph in good lighting — avoid shadows and glare
- Ensure the entire receipt is visible and flat
- Hold the camera steady to avoid blurring
- Use **Additional instructions for AI** for special handling (e.g., "This is in EUR", "Ignore the first item")

### Editing Items

AI extraction isn't always perfect — a price digit can get dropped, a discount can bleed into a unit price, or the scan can miss a line entirely. You don't need to rescan or delete the whole expense to fix it:

- **Tap any item** in the list to edit its name, quantity, unit price, or total price. Tap **Save** to apply the correction.
- **Tap the trash icon** next to an item to remove it — useful for a duplicated or invented line.
- **Tap + Add item** at the bottom of the list to add a line the scan missed.

Every item is listed — there's no cutoff, however many the receipt has. Any change you make updates the category split and totals immediately, so what you save always matches what's on screen. The receipt's overall total, discount, and deposit stay as scanned; only the individual line items are editable.

### Discounts on Items

When a discount is printed right under a product (for example "Rabat −2.00" or "Opust"), the item shows both prices: what you paid in bold, with the regular price struck through beside it, and "Discount −2.00" under the name. Below the list a summary shows the total before discounts and all discounts together, including the part that applies to the whole receipt (a coupon, for example).

- To add or correct an item's discount, tap the item and fill in **Discount** — on the confirmation screen and later in the expense details. It can't be more than the item's price.
- If the receipt's discount already covers it (the scan put it on the whole receipt), the total stays the same — the discount just moves onto the item. In the expense details, a discount beyond the receipt's own is also taken off the total.
- Price history and your personal inflation index keep using the regular price, so a promotion doesn't look like prices falling.
- A receipt saved before item discounts existed shows one price per item. If its photo is stored, tap **Read item discounts** under the receipt: the app reads the receipt again and adds the discounts to the matching items — nothing else changes. In a product's price history, a purchase made on a discount is marked **On promo** with the price you actually paid.

### Category Splits

Grocery-store receipts often mix several kinds of items in one trip — food, household supplies, alcohol. When the app recognizes more than one kind of item on a receipt, it automatically splits the expense across the matching categories instead of putting it all in one.

- On the confirmation screen, a row of category chips appears above the item list, labelled **Split by category** (for example, "Groceries 180 · Household 35 · Alcohol 25"), showing how the total will be broken down.
- Tap **Change categories** to open a list of every item and adjust which category it belongs to. Your changes apply right away — and are remembered, so the same product is categorized correctly next time you scan it.
- If the items don't add up closely enough to the receipt total, the app falls back to one category instead of guessing.
- Bottle and can deposits are recognised and shown as their own category, so you can see how much of your spending went on deposits already paid.
- This also counts toward your category budgets — a budget on a category that only ever shows up inside a receipt split, like Alcohol or a deposit budget, finally tracks correctly, and a Groceries budget no longer counts the household items or the deposit from the same receipt.
- Sometimes none of your existing categories fit a group of items. When that happens, the app suggests a brand-new category, shown as a chip marked with a **+** (for example, "+ Household chemicals 10"). Nothing is created yet — tap **Change categories** to reassign its items to one of your existing categories instead, or leave it as suggested. The new category is only actually created once you save the receipt.
- The app no longer invents a category that duplicates one you already have — a translation, a synonym or a part of an existing category (for example "Bread" next to "Groceries"). Such items go to your existing category or its subcategory; a new category is suggested only for a genuinely new kind of spending, and the app never creates subcategories for you.
- Already saved the receipt and the split is wrong? Open the expense: next to **Split Categories** tap the pencil icon to change the categories and amounts, or the bin icon to remove the split. The amounts must still add up to the expense total. Leave a single category and save to remove the split and put the whole expense in that category.

Works the same way whether you scan through the app or through the Telegram, WhatsApp, or Slack bots.

### Scanning a Stack of Receipts

Caught up on a week of paper receipts? After you save one, the confirmation prompt offers two choices instead of just closing the screen:

- **Scan Another** — jumps straight back to the camera without leaving the screen, so you can clear a whole stack back-to-back
- **Done** — finishes and returns you to where you started

After your very first receipt you see a short summary instead: what you bought, the discounts and the category.

While you're scanning, a small counter shows how many receipts you've saved this session. Every 15 receipts, the app checks in with a friendly reminder that you can keep going or take a break — your progress is already saved either way. The counter resets once you leave the screen; it's just there to give you a sense of progress during one sitting.

### Long Receipt in Several Photos

A receipt too long for one readable photo can be photographed in pieces and read as **one** receipt.

**In the app**

1. On the receipt screen tap **Long receipt? Photograph it in parts**
2. Photograph the receipt from top to bottom, with a small overlap between photos (the last line of one photo should be visible again at the top of the next) — you can add up to **4 parts**
3. Tap **Read receipt**. You get one confirmation card with every line once; the overlapping lines are not counted twice
4. If the line totals don't match the receipt total, the app warns you and offers **Retake parts** instead of saving

Each part counts as one receipt scan against your monthly AI limit, so a three-part receipt uses three scans. A PDF cannot be combined with photos. The expense keeps all its photos: open the receipt on the expense and tap a part to view it.

**In the Telegram, WhatsApp and Slack bots**

Send the photos one after another. The first photo is read at once. While its confirmation card is still open, send the next photo — the bot asks whether it is a **Continuation** or a **New receipt**. Choose **Continuation** and the card is rebuilt from all the photos together (corrections you typed on the old card are not kept, so check the new one). Photos must be JPEG, PNG or WebP and not too large; the bot tells you if one is refused.

### If a Scan Fails

If a receipt can't be read, choose **Enter manually** in the error message. The new-expense form opens with your photo or PDF already attached: tap it to zoom in and read off the amount and date, then save. The file is stored with the expense and appears among your saved receipts. When you shared several files, saving takes you on to the next one.

### No Signal: Read It Later

If there is no connection when you scan a photo, the app offers **Save and read later**. The photo stays on your device, and a **Receipts waiting** row appears above your transactions. When you are back online the app tells you; tap a receipt to read it and confirm it as usual. Nothing is read or saved on its own, and reading it counts towards your AI limit at that moment. If the receipt prints no date, the day you photographed it is used.

You can delete a waiting photo with the cross on its thumbnail. Photos wait in the account you took them in, up to 20 at a time, and are deleted when you sign out. PDFs cannot be queued. In the browser, clearing site data also removes them.

### Already-Scanned Receipts

The app warns you before a receipt ends up in your expenses twice:

- **The same file again** — if you pick a photo or PDF that was already scanned and saved, you are asked *before* it is read, so no AI request is spent. Choose **Open** to see the saved expense, **Scan anyway** to read it again, or **Cancel**.
- **The same receipt, new photo** — after reading, if an expense with the same store, amount and date (±1 day) already exists, the confirmation screen shows a yellow notice with an **Open** button. You can still save: it may be a genuine second purchase.
- **Already recorded by your bank** — if the matching expense came from a bank notification or a bank statement import, the notice says so and offers **Merge into one expense**. With it ticked, saving keeps the receipt (its items, photo and category) and replaces the bank entry, so the purchase is counted once. The box starts unticked when only the amount and date matched — check before merging.
- **Already added by hand** — if you entered this purchase yourself earlier — typed, by voice or as a message to the bot (say, „Netto”, while the receipt prints „Netto nr 541”), the notice says so and offers the same **Merge into one expense**. This box starts unticked, because a hand-entered expense can be a separate purchase — tick it if it is the same one. The receipt replaces your entry; your notes, tags and project carry over. If you leave it, the pair also shows up later in alerts with a merge button. If the shop names differ, the match is offered on the amount and date alone, but only when the amount is not a round number — for example, you noted the marketplace and the receipt names the seller.
- **Already saved from a screenshot** — if you had scanned an order or payment screenshot without a list of products, and now add the itemised receipt for the same amount and date, the same **Merge into one expense** is offered, even when the shop name differs (the marketplace on one, the seller on the other). This box starts unticked: check that it is the same purchase.

The Telegram, WhatsApp and Slack bots give the same warnings, with a **Scan anyway** button. When the match is your own entry or the bank's copy, pressing **Add expense** asks whether to merge: **Merge** keeps the receipt and folds the other entry into it, **Keep both** saves the receipt separately.

### Sharing from Another App (Android)

Got a receipt as a screenshot, a banking-app confirmation or an e-receipt PDF? You don't have to open the scanner:

1. In any app (gallery, Gmail, your bank, a store app), tap **Share**
2. Choose **AI Budget**
3. The app opens straight on the filled-in confirmation screen — check it and tap **Save**

You can share **images and PDFs**, up to **10 files at a time** (a PDF up to 10 MB). Several files become separate expenses, one after another — the title shows your progress ("Receipt 2 of 5") and **Next** takes you to the following file. If a file can't be read, choose **Skip** or **Enter manually**. Closing the screen asks before discarding the files still waiting. Each file counts as one receipt scan against your AI limit; if the limit runs out, the remaining files are left for later.

**Attaching to a transaction you already have:** an invoice or payslip that arrives after the payment is recorded does not need a second entry. After sharing, the app asks what you shared: choose **Attach to a transaction** instead of **Receipts**, then pick the expense or income (search by shop, description or amount) and confirm. All the shared files go to that one transaction, which holds up to 3 files of 5 MB each. You need a connection; if the upload fails, the files stay on the screen so you can try again. You can only attach to incomes you added yourself.

**Payment texts:** select a bank SMS, an e-mail or a chat message, tap **Share** and choose AI Budget. The app reads the amount and merchant and opens the new-expense form pre-filled — check it and save. A text that doesn't look like a payment (an ad, a declined transaction) is never turned into an expense. Android only.

Sharing works on Android only. On iPhone and in the web app, use **Scan Receipt** instead.

### Forwarding E-receipts by E-mail

Many shops and online stores e-mail you a receipt or an order confirmation. Instead of scanning it, you can forward it to your own private address. Each forwarded e-mail shows up in the app as an expense waiting for you. **Nothing is saved until you confirm it.**

> **Being rolled out.** This feature is switched on gradually. If you see **E-mail receipts** in **Settings**, you can use it. If you don't see it yet, it hasn't reached your account.

#### Getting your address

1. Open **Settings** → **E-mail receipts**
2. Tap **Create my address**. Only account owners and editors can do this.
3. Under **Your private address**, tap **Copy**
4. Under **Add receipts to**, choose the account where confirmed receipts are saved. Only accounts you can edit are listed.

The address belongs to you, not to the account. Members of a shared account never see the e-mails you forward.

#### Setting up forwarding in Gmail

1. In Gmail, open **Settings** → **See all settings** → **Forwarding and POP/IMAP** → **Add a forwarding address**, and paste your private address
2. Gmail sends a confirmation code to that address. It appears in the app under **Settings** → **E-mail receipts** on a **Gmail confirmation code** card, with a **Copy** button. Enter the code in Gmail. The code is shown only in the app, never in a notification, and only for about 30 minutes. If it has gone, ask Gmail to send it again.
3. Create a **filter** (**Settings** → **Filters and blocked addresses**) for the shop's sender address, or for a subject such as "receipt" or "order", and choose **Forward it to** your address

Don't forward all your mail. Use a filter. It protects your privacy, and unrelated messages won't use up your AI limit.

#### Setting up forwarding in Outlook

1. In Outlook, open **Settings** → **Mail** → **Rules**, and add a rule for messages from the shop or with "receipt" in the subject
2. Choose the action **Forward to** and enter your private address

Some Outlook.com and Microsoft 365 accounts block automatic forwarding to outside addresses. If yours does, forward each receipt by hand. A manual forward from your phone works just as well.

#### Confirming a receipt

When a forwarded receipt has been read, you get a notification. You'll also see a banner on the Transactions screen, **E-mail receipts to confirm: N**. You can always open the list from **Settings** → **E-mail receipts** → **Open the e-mail receipts inbox**.

- The **To confirm** tab lists the receipts waiting for you. Tap one to open the usual receipt confirmation screen, check the details, and tap **Save Expense**.
- If the receipt looks like an expense you already have, you see the same duplicate warning as for a scanned receipt, including **Merge into one expense**.
- Tap **Dismiss** to drop a receipt without saving it.
- The **Handled** tab shows what was skipped: a receipt you already have, an e-mail with no receipt in it, one that couldn't be read, or one left unread because your AI limit was reached. Where it applies, tap **Try again**.

Each e-receipt that is read counts as one receipt scan against your AI limit. Duplicates, and e-mails with no receipt in them, are skipped without using it. If a shop only sends a link to the receipt, forward the PDF instead, because links are never opened. A photo of the receipt can be kept with the expense. A PDF or a plain e-mail is not attached. The list needs an internet connection.

#### If your address leaks

Tap **Rotate address**. The old address stops working immediately, and mail sent to it is rejected. Then update the forwarding rule in your mailbox to the new address. Gmail asks for a confirmation code again. To stop receiving e-receipts altogether, tap **Disable address**.

#### Privacy and retention

- Our server reads a forwarded e-mail while processing it, the same as any receipt you scan.
- Only the receipt itself is kept, never the whole e-mail. Links in the e-mail are never opened, and images in it are never loaded.
- The stored receipt is deleted as soon as you confirm or dismiss it.
- Items you don't confirm are deleted automatically after 30 days.
- E-mail receipts are **not available** for accounts with **Tier 2 — Full Encryption**. With Tier 1 encryption they work, but unconfirmed items are deleted after 7 days. See [Encryption](./15-encryption.md).

## Voice Income

Capture received payments by voice — same flow as Voice Expense, optimised for income.

### How It Works

1. Tap **Voice Income** from the Dashboard quick actions, or tap the microphone icon in the **Add Income** form footer
2. Tap the (green) microphone button to start recording
3. Speak naturally, for example: *"Received 500 from client, consulting fee"*
4. Tap again to stop recording
5. The app extracts the amount, description, and best-matching **income category**

### Confirmation Screen

- **Amount** — extracted from your speech (editable)
- **Description** — what the payment was for (editable)
- **Category** — income category automatically assigned (editable)
- **Currency** — detected or defaulted to your base currency

Tap **Save Income** to confirm, or **Try Again** to re-record.

### Tips for Best Results

- Mention the amount and a brief description
- Mention the currency if it differs from your default

---

## Scan Invoice

Photograph or upload an invoice or payment document to capture income automatically.

### How It Works

1. Tap **Scan Invoice** from the Dashboard quick actions, or tap the document icon in the **Add Income** form footer
2. Choose **Take Photo**, **Choose from Gallery**, or **Upload PDF**
3. Optionally, enter additional instructions for the AI
4. The app extracts the total amount, date, and category

### Confirmation Screen

- **Total Amount** — extracted from the document
- **Description** — generated summary
- **Category** — income category automatically assigned
- **Date** — from the document

Review the details, tap ✓ to save or the pencil icon to open the full Add Income form with the data pre-filled.

> **Note:** Invoice OCR extracts the total and date only. Line items from invoices are intentionally ignored to avoid double-counting on multi-line billing documents.

---

## FAQ

- **Q: Which languages does voice input support?**
  **A:** Voice input works best in the language your app is set to. It supports all 8 app languages.

- **Q: Can I scan receipts in any language?**
  **A:** Yes, the AI can process receipts in most languages and will extract amounts and items regardless of the receipt language.

- **Q: What PDF files are supported?**
  **A:** Both digital PDFs (e.g. Amazon or PayPal invoices) and scanned PDF receipts are supported. Maximum file size is 10 MB. Digital PDFs with selectable text are processed faster and more accurately. For best results with scanned PDFs, make sure the scan is clear and high-contrast.

- **Q: Why was the amount wrong after scanning?**
  **A:** AI extraction isn't always perfect. Always review the confirmation screen and correct any errors before saving. Blurry or damaged receipts may produce less accurate results. If a specific line item is wrong, tap it to edit it directly — see **Editing Items** above.

- **Q: Does voice/receipt scanning use my AI requests?**
  **A:** Yes, each voice input or receipt scan uses one AI request from your monthly allowance.

- **Q: Why did one receipt end up split across several categories in my charts?**
  **A:** When a receipt clearly mixes different kinds of items (for example, groceries and alcohol), the app automatically divides it across the matching categories in your spending charts — and in your category budgets, too. Tap **Change categories** on the receipt confirmation screen to adjust it — corrections are remembered for next time.

---

*See also: [Expenses & Income](./03-expenses-and-income.md) | [AI Chat](./07-ai-chat.md)*

## Fuel receipts

If the receipt is from a petrol station and prints the litres and the price per litre, the confirm screen offers **Add to fuel log** for your vehicle. Enter the odometer reading and the fill-up is logged with the expense; leave it empty to save the expense only. If the numbers on the receipt do not add up, nothing is prefilled.

## Finding a saved receipt

On the **Transactions** tab, tap the receipt icon at the top (on a computer, the **Receipts** button above the table) to see every saved receipt photo. You can also add **Receipts** to the home screen quick actions in **Settings → Widgets**, or tap **All receipts** under a receipt the assistant shows in chat. Search by store or description, pick a period (this month, last month, 3 months, this year, or your own dates from a calendar), a store from the stores you have receipts from, a category, or an amount range, and tap a receipt to open its expense. On a computer the list is a table with a preview beside it, and a PDF receipt opens right in the preview. On the phone a PDF receipt shows its pages like a photo, both here and on the expense screen. Receipts in an encrypted account show only the date.
