import { Platform } from 'react-native';
import * as Sharing from 'expo-sharing';
import { materializeNamedDocument, releaseReceipt } from './receiptImageCache';

/** Hands one attached file to the user: a download on web, the share sheet on native. */
export async function openDocument(name: string, dataBase64: string, mimeType: string): Promise<void> {
  const { uri, isFile } = await materializeNamedDocument(name, dataBase64, mimeType);
  if (Platform.OS === 'web') {
    const a = document.createElement('a');
    a.href = uri;
    a.download = name;
    a.target = '_blank';
    a.click();
  } else if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType });
  }
  if (isFile) void releaseReceipt(uri);
}
