/**
 * Transcription Service Abstraction
 * Uses react-native-sherpa-onnx-stt for speech-to-text
 */

import {
  initializeSherpaOnnx,
  transcribeFile,
  unloadSherpaOnnx,
  assetModelPath,
  type ModelType,
} from 'react-native-sherpa-onnx-stt';
import RNFS from 'react-native-fs';

export type TranscriptionProvider = 'sherpa-onnx';

export interface TranscriptionOptions {
  language?: string;
}

export interface TranscriptionResult {
  text: string;
  provider: TranscriptionProvider;
}

interface ModelConfig {
  path: string;
  modelType: ModelType;
  displayName: string;
}

class TranscriptionService {
  private provider: TranscriptionProvider = 'sherpa-onnx';
  private currentModelPath: string | null = null;
  private isInitialized: boolean = false;

  /**
   * Initialize the transcription service with a Sherpa-ONNX model
   */
  async initialize(
    provider: TranscriptionProvider,
    modelPath?: string,
    modelType?: ModelType,
  ): Promise<void> {
    this.provider = provider;

    if (provider === 'sherpa-onnx') {
      if (!modelPath) {
        throw new Error('Model path required for Sherpa-ONNX');
      }

      // Unload previous model if initialized
      if (this.isInitialized && this.currentModelPath !== modelPath) {
        try {
          await unloadSherpaOnnx();
        } catch (error) {
          console.warn('Error unloading previous model:', error);
        }
      }

      // Initialize with new model
      await initializeSherpaOnnx({
        modelPath: assetModelPath(modelPath),
        preferInt8: true, // Prefer quantized models for better performance
        modelType: modelType || 'auto', // Auto-detect model type if not specified
      });

      this.currentModelPath = modelPath;
      this.isInitialized = true;
      console.log('Sherpa-ONNX initialized with model:', modelPath);
    }
  }

  /**
   * Transcribe audio file using Sherpa-ONNX
   */
  async transcribeFile(
    audioFilePath: string,
    options?: TranscriptionOptions,
  ): Promise<TranscriptionResult> {
    if (this.provider === 'sherpa-onnx') {
      if (!this.isInitialized) {
        throw new Error('Sherpa-ONNX not initialized');
      }

      // Handle Content URIs on Android - copy to local file first
      let finalAudioPath = audioFilePath;
      if (audioFilePath.startsWith('content://')) {
        // Copy content URI to local file for Sherpa-ONNX
        const fileName = `audio_${Date.now()}.wav`;
        const localPath = `${RNFS.DocumentDirectoryPath}/${fileName}`;
        try {
          await RNFS.copyFile(audioFilePath, localPath);
          finalAudioPath = localPath;
          console.log('Copied content URI to local file:', localPath);
        } catch (error) {
          console.error('Error copying content URI:', error);
          throw new Error('Failed to copy audio file');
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

      console.log('Transcribing audio file with Sherpa-ONNX:', finalAudioPath);
      
      // Transcribe using Sherpa-ONNX
      const result = await transcribeFile(finalAudioPath);
      console.log('Sherpa-ONNX transcription result:', result);
      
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
        provider: 'sherpa-onnx',
      };
    } else {
      throw new Error(
        `Provider ${this.provider} is not supported.`,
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
      'Live transcription is not yet implemented. Currently only file transcription with Sherpa-ONNX is supported.',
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
    return provider === 'sherpa-onnx';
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
   * Check if service is initialized
   */
  isServiceInitialized(): boolean {
    return this.isInitialized;
  }

  /**
   * Get current model path
   */
  getCurrentModelPath(): string | null {
    return this.currentModelPath;
  }

  /**
   * Cleanup resources
   */
  async cleanup(): Promise<void> {
    if (this.isInitialized) {
      try {
        await unloadSherpaOnnx();
        console.log('Sherpa-ONNX unloaded successfully');
      } catch (error) {
        console.error('Error unloading Sherpa-ONNX:', error);
      }
    }
    this.isInitialized = false;
    this.currentModelPath = null;
  }
}

export default new TranscriptionService();
