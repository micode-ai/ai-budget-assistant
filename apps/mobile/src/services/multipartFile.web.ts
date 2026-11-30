import type { MultipartFile } from './multipartFile';

export type { MultipartFile } from './multipartFile';

/**
 * Adding a picked file to a multipart `FormData` — browser implementation.
 *
 * The native file sends React Native's `{ uri, name, type }` part, which a browser
 * `FormData` stringifies to the text field `[object Object]`: the bank, Wise and
 * request-a-bank uploads all reached the API with no file at all. On web the
 * document picker's `uri` is a `blob:` URL (`URL.createObjectURL` over the picked
 * `File`, never revoked for the life of the page), so it is read back with `fetch`
 * and appended as a real `Blob` under the picked file's name. Reading it back from
 * the `uri` rather than keeping the `File` object means the stored import asset
 * (`importStore.fileAsset`, re-sent by the mapper and the AI-consent screen) needs
 * no web-only field.
 */
export async function appendFileToForm(
  form: FormData,
  field: string,
  file: MultipartFile,
): Promise<void> {
  const response = await fetch(file.uri);
  if (!response.ok) {
    throw new Error(`Could not read the selected file (${response.status})`);
  }
  const blob = await response.blob();
  const typed = file.type && blob.type !== file.type ? new Blob([blob], { type: file.type }) : blob;
  form.append(field, typed, file.name);
}
