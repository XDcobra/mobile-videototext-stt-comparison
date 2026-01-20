/**
 * Transcription Service Abstraction
 * Supports whisper.rn and can be extended with other providers
 */

import { initWhisper, type WhisperContext } from 'whisper.rn';
import RNFS from 'react-native-fs';

export type TranscriptionProvider = 'whisper';

export interface TranscriptionOptions {
  language?: string;
}

export interface TranscriptionResult {
  text: string;
  provider: TranscriptionProvider;
}

class TranscriptionService {
  private whisperContext: WhisperContext | null = null;
  private provider: TranscriptionProvider = 'whisper';
  private externalWhisperContext: WhisperContext | null = null;

  /**
   * Initialize the transcription service
   * For Whisper, you can either pass a modelPath (creates new context) or an existing context
   */
  async initialize(
    provider: TranscriptionProvider,
    modelPathOrContext?: string | number | WhisperContext,
  ): Promise<void> {
    this.provider = provider;

    if (provider === 'whisper') {
      if (!modelPathOrContext) {
        throw new Error('Model path or context required for Whisper');
      }
      
      // Check if it's an existing context
      if (typeof modelPathOrContext === 'object' && 'transcribe' in modelPathOrContext) {
        this.externalWhisperContext = modelPathOrContext as WhisperContext;
        this.whisperContext = this.externalWhisperContext;
      } else {
        // Create new context from model path
        this.whisperContext = await initWhisper({
          filePath: modelPathOrContext as string | number,
        });
      }
    }
  }

  /**
   * Set external Whisper context (when using existing context from App)
   */
  setWhisperContext(context: WhisperContext | null): void {
    this.whisperContext = context;
    this.externalWhisperContext = context;
  }


  /**
   * Transcribe audio file
   * Only Whisper supports file transcription
   */
  async transcribeFile(
    audioFilePath: string,
    options?: TranscriptionOptions,
  ): Promise<TranscriptionResult> {
    if (this.provider === 'whisper') {
      if (!this.whisperContext) {
        throw new Error('Whisper not initialized');
      }

      // Handle Content URIs on Android - copy to local file first
      let finalAudioPath = audioFilePath;
      if (audioFilePath.startsWith('content://')) {
        // Copy content URI to local file for Whisper
        const fileName = `audio_${Date.now()}.wav`;
        const localPath = `${RNFS.DocumentDirectoryPath}/${fileName}`;
        try {
          await RNFS.copyFile(audioFilePath, localPath);
          finalAudioPath = localPath;
          console.log('Copied content URI to local file:', localPath);
        } catch (error) {
          console.error('Error copying content URI:', error);
          // Try to use original path anyway
        }
      }

      // Check if file exists
      const fileExists = await RNFS.exists(finalAudioPath);
      console.log('Audio file exists:', fileExists, 'Path:', finalAudioPath);
      
      if (!fileExists) {
        throw new Error(`Audio file not found: ${finalAudioPath}`);
      }

      // Get file info
      try {
        const fileInfo = await RNFS.stat(finalAudioPath);
        console.log('Audio file info:', {
          size: fileInfo.size,
          path: fileInfo.path,
        });
      } catch (error) {
        console.warn('Could not get file info:', error);
      }

      const whisperOptions = {
        language: options?.language || 'en',
        translate: false, // Don't translate, just transcribe
        maxLen: 0, // 0 = no limit
        maxContext: -1, // -1 = no limit
        offset: 0,
        duration: 0, // 0 = entire file
        noContext: false, // Use context
        singleSegment: false, // Process as multiple segments
        printSpecial: false, // Don't print special tokens
        printProgress: false, // Don't print progress
        printRealtime: false, // Don't print realtime
        printTimestamps: false, // Don't print timestamps
        speedUp: false, // Don't speed up
        // Add other options if needed
      };

      console.log('Transcribing audio file:', finalAudioPath);
      console.log('Whisper options:', whisperOptions);
      
      const { promise } = this.whisperContext.transcribe(
        finalAudioPath,
        whisperOptions,
      );

      const { result, segments } = await promise;
      console.log('Whisper transcription result:', result);
      console.log('Whisper segments:', segments);
      
      // Check if result contains only special tokens
      if (result && (result.includes('[Music]') || result.includes('[SOUND]') || result.includes('[BLANK_AUDIO]') || result.trim() === '')) {
        console.warn('Whisper returned only special tokens or empty result. This might indicate:');
        console.warn('1. Audio format is not optimal (should be WAV, 16kHz, Mono)');
        console.warn('2. Audio file contains no speech or only music/noise');
        console.warn('3. Audio file is corrupted or cannot be read properly');
        console.warn('4. Model is not loaded correctly');
      }
      
      // Clean up temporary file if we created one (content URI copy)
      if (finalAudioPath !== audioFilePath && finalAudioPath.startsWith(RNFS.DocumentDirectoryPath)) {
        try {
          await RNFS.unlink(finalAudioPath);
          console.log('Cleaned up temporary audio file:', finalAudioPath);
        } catch (error) {
          console.log('Could not delete temporary audio file:', error);
        }
      }

      return {
        text: result || '',
        provider: 'whisper',
      };
    } else {
      throw new Error(
        `Provider ${this.provider} does not support file transcription. Please use Whisper.`,
      );
    }
  }

  /**
   * Start live transcription (microphone)
   * Can be extended with other providers in the future
   */
  async startLiveTranscription(
    onResult: (result: TranscriptionResult) => void,
    onError?: (error: Error) => void,
    options?: TranscriptionOptions,
  ): Promise<void> {
    throw new Error(
      'Live transcription is not yet implemented. Currently only file transcription with Whisper is supported.',
    );
  }

  /**
   * Stop live transcription
   */
  async stopLiveTranscription(): Promise<void> {
    // Can be extended with other providers in the future
  }

  /**
   * Check if provider supports file transcription
   */
  supportsFileTranscription(provider: TranscriptionProvider): boolean {
    return provider === 'whisper';
  }

  /**
   * Check if provider supports live transcription
   */
  supportsLiveTranscription(provider: TranscriptionProvider): boolean {
    // Can be extended with other providers in the future
    return false;
  }

  /**
   * Get current provider
   */
  getProvider(): TranscriptionProvider {
    return this.provider;
  }

  /**
   * Cleanup resources
   */
  async cleanup(): Promise<void> {
    // Can be extended with cleanup for other providers in the future
    // Whisper context doesn't need explicit cleanup
    this.whisperContext = null;
  }
}

export default new TranscriptionService();
