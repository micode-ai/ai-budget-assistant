/**
 * Adding a picked file to a multipart `FormData` — native implementation.
 *
 * React Native's `FormData` accepts the `{ uri, name, type }` object below and
 * streams the file at `uri` from disk when the request is sent. **A browser does
 * not**: the web `FormData.append` only takes a `Blob`/`File` as a file part, and
 * coerces anything else to a string — the request then carries a text field whose
 * value is `[object Object]`, the server sees no file, and the call fails. The web
 * build gets `multipartFile.web.ts` instead (a module-level platform split, picked
 * by Metro). Every multipart upload in the app goes through `appendFileToForm`;
 * never append an RN-style file object inline (`multipartGuard.test.ts`).
 */
export interface MultipartFile {
  uri: string;
  name: string;
  type: string;
}

export async function appendFileToForm(
  form: FormData,
  field: string,
  file: MultipartFile,
): Promise<void> {
  // RN's FormData typing does not model the native `{ uri, name, type }` part.
  form.append(field, { uri: file.uri, name: file.name, type: file.type } as unknown as Blob);
}
