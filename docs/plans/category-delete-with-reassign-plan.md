# Plan: category-delete-with-reassign

Decisions for the open questions: allocations are **summed**; **no undo** in v1; children are **re-parented under the target** (flattened to roots if the target is itself a child).

- [x] Contract in `docs/contracts/category-merge.md`
- [x] `POST /categories/:id/merge` (`CategoriesService.merge`, one `$transaction`), editor-role guarded
- [x] Specs: `categories.merge.spec.ts`
- [x] Wiki page + log line
- [ ] Mobile: `api.mergeCategory`, store action wrapping `mergeCategoryInto`, offline queue
- [ ] Mobile phone sheet replacing the 409 alert + 11 locale files
- [ ] Desktop settings picker dialog
- [ ] User docs (`user_docs/*/` categories section)
