/** Some apps share a PDF as application/octet-stream; trust the extension then. */
export function sharedFileKind(mimeType: string, name: string): 'pdf' | 'image' {
  if (mimeType === 'application/pdf' || /\.pdf$/i.test(name)) return 'pdf';
  return 'image';
}

/** A table export the import preview reads. A PDF is never one: the share chooser asks. */
export function isStatementFile(file: { name: string }): boolean {
  return /\.(csv|xlsx|ofx|qfx)$/i.test(file.name);
}
