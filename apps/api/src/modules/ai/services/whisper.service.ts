import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';

/** Replaces whisper-1, which OpenAI switches off on 2027-02-26 (ABA-1013). */
const TRANSCRIBE_MODEL = 'gpt-transcribe';

/** Without it the model often spells amounts out in words. */
const TRANSCRIBE_PROMPT =
  'A voice note about personal spending. Write all amounts, prices and quantities in digits, e.g. 18.50, not in words.';

/** App locales that are not the ISO code of the language; OpenAI answers them with a 400. */
const LOCALE_TO_ISO: Record<string, string> = { ua: 'uk', br: 'pt' };

@Injectable()
export class WhisperService {
  private readonly openai: OpenAI;

  constructor(private readonly configService: ConfigService) {
    this.openai = new OpenAI({
      apiKey: this.configService.get<string>('OPENAI_API_KEY'),
    });
  }

  async transcribe(audioBuffer: Buffer, language?: string, mimeType?: string): Promise<{ text: string; language: string; duration: number }> {
    // Detect format from buffer magic bytes or use provided mimeType
    const detectedMime = mimeType || this.detectMimeType(audioBuffer);
    const ext = this.mimeToExt(detectedMime);

    const arrayBuffer = audioBuffer.buffer.slice(
      audioBuffer.byteOffset,
      audioBuffer.byteOffset + audioBuffer.byteLength,
    ) as ArrayBuffer;
    const blob = new Blob([arrayBuffer], { type: detectedMime });
    const file = new File([blob], `audio.${ext}`, { type: detectedMime });

    const isoLanguage = language ? (LOCALE_TO_ISO[language] ?? language) : undefined;
    const response = await this.openai.audio.transcriptions.create({
      file,
      model: TRANSCRIBE_MODEL,
      prompt: TRANSCRIBE_PROMPT,
      language: isoLanguage,
    });
    // The model has no `verbose_json`; these two fields are missing from the SDK's types.
    const details = response as { languages?: { code: string }[]; usage?: { seconds?: number } };

    return {
      text: response.text,
      language: details.languages?.[0]?.code || isoLanguage || 'en',
      duration: details.usage?.seconds || 0,
    };
  }

  private detectMimeType(buffer: Buffer): string {
    if (buffer.length < 12) return 'audio/m4a';
    // ftyp box = MP4/M4A container
    if (buffer.slice(4, 8).toString() === 'ftyp') return 'audio/m4a';
    // RIFF = WAV
    if (buffer.slice(0, 4).toString() === 'RIFF') return 'audio/wav';
    // OggS = OGG
    if (buffer.slice(0, 4).toString() === 'OggS') return 'audio/ogg';
    // webm/matroska
    if (buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3) return 'audio/webm';
    // ID3 or sync bits = MP3
    if (buffer.slice(0, 3).toString() === 'ID3' || (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0)) return 'audio/mpeg';
    // fLaC
    if (buffer.slice(0, 4).toString() === 'fLaC') return 'audio/flac';
    return 'audio/m4a';
  }

  private mimeToExt(mime: string): string {
    const map: Record<string, string> = {
      'audio/m4a': 'm4a',
      'audio/mp4': 'm4a',
      'audio/wav': 'wav',
      'audio/ogg': 'ogg',
      'audio/webm': 'webm',
      'audio/mpeg': 'mp3',
      'audio/flac': 'flac',
    };
    return map[mime] || 'm4a';
  }
}
