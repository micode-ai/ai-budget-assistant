import type { FormDataFile } from './formDataFile.utils';

export type { FormDataFile } from './formDataFile.utils';

/**
 * Appends a picked file to a multipart body on iOS/Android. React Native's
 * `FormData` understands the `{ uri, name, type }` descriptor and streams the
 * file from the URI itself.
 */
export async function appendFormDataFile(form: FormData, field: string, file: FormDataFile): Promise<void> {
  form.append(field, { uri: file.uri, name: file.name, type: file.type } as unknown as Blob);
}
