/**
 * VideoToText App
 * Converts video/audio to text using react-native-sherpa-onnx-stt
 *
 * @format
 */

import React, { useState, useEffect } from 'react';
import {
  StatusBar,
  StyleSheet,
  useColorScheme,
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  Alert,
  Platform,
} from 'react-native';
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { pick, types, errorCodes, isErrorWithCode } from '@react-native-documents/picker';
import type { ModelType } from 'react-native-sherpa-onnx-stt';
import RNFS from 'react-native-fs';
import VideoToAudioModule from './VideoToAudioModule';
import Sound from 'react-native-sound';
import TranscriptionService from './TranscriptionService';
import Clipboard from '@react-native-clipboard/clipboard';

function App() {
  const isDarkMode = useColorScheme() === 'dark';

  return (
    <SafeAreaProvider>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
      <AppContent />
    </SafeAreaProvider>
  );
}

interface SherpaOnnxModel {
  name: string;
  displayName: string;
  modelType: ModelType;
  path: string;
  description: string;
}

function AppContent() {
  const safeAreaInsets = useSafeAreaInsets();
  const [isLoading, setIsLoading] = useState(false);
  const [isInitializing, setIsInitializing] = useState(false);
  const [isConvertingVideo, setIsConvertingVideo] = useState(false);
  const [isProcessingVideoToText, setIsProcessingVideoToText] = useState(false);
  const [transcriptionResult, setTranscriptionResult] = useState<string>('');
  const [modelPath, setModelPath] = useState<string | null>(null);
  const [extractedAudioPath, setExtractedAudioPath] = useState<string | null>(null);
  const [processingStatus, setProcessingStatus] = useState<string>('');
  const [currentAudioPath, setCurrentAudioPath] = useState<string | null>(null);
  const [sound, setSound] = useState<Sound | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [selectedModel, setSelectedModel] = useState<string>('sherpa-onnx-whisper-tiny-en');
  const [useTestAudio, setUseTestAudio] = useState(false);

  // Available test audio files
  const testAudioFiles = [
    { name: '0-en.wav', displayName: 'Test Audio 0 (English)', path: 'test_wavs/0-en.wav' },
    { name: '0-zh.wav', displayName: 'Test Audio 0 (Chinese)', path: 'test_wavs/0-zh.wav' },
    { name: '1-en.wav', displayName: 'Test Audio 1 (English)', path: 'test_wavs/1-en.wav' },
    { name: '1-zh.wav', displayName: 'Test Audio 1 (Chinese)', path: 'test_wavs/1-zh.wav' },
    { name: '2-zh-en.wav', displayName: 'Test Audio 2 (Chinese/English)', path: 'test_wavs/2-zh-en.wav' },
    { name: '3-sichuan.wav', displayName: 'Test Audio 3 (Sichuan)', path: 'test_wavs/3-sichuan.wav' },
    { name: '4-tianjin.wav', displayName: 'Test Audio 4 (Tianjin)', path: 'test_wavs/4-tianjin.wav' },
    { name: '5-henan.wav', displayName: 'Test Audio 5 (Henan)', path: 'test_wavs/5-henan.wav' },
    { name: '8k-en.wav', displayName: 'Test Audio 8k (English)', path: 'test_wavs/8k-en.wav' },
    { name: '8k-zh.wav', displayName: 'Test Audio 8k (Chinese)', path: 'test_wavs/8k-zh.wav' },
    { name: 'ja.wav', displayName: 'Test Audio (Japanese)', path: 'test_wavs/ja.wav' },
    { name: 'ko.wav', displayName: 'Test Audio (Korean)', path: 'test_wavs/ko.wav' },
    { name: 'yue.wav', displayName: 'Test Audio (Cantonese)', path: 'test_wavs/yue.wav' },
  ];

  const [selectedTestAudio, setSelectedTestAudio] = useState<typeof testAudioFiles[0] | null>(null);

  // Available Sherpa-ONNX models in assets/models/onnx
  const availableModels: SherpaOnnxModel[] = [
    {
      name: 'sherpa-onnx-whisper-tiny-en',
      displayName: 'Whisper Tiny (English)',
      modelType: 'whisper',
      path: 'models/onnx/sherpa-onnx-whisper-tiny-en',
      description: 'Whisper model, English only',
    },
    {
      name: 'sherpa-onnx-zipformer-small-en',
      displayName: 'Zipformer Small (English)',
      modelType: 'transducer',
      path: 'models/onnx/sherpa-onnx-zipformer-small-en',
      description: 'Zipformer/Transducer model, English',
    },
    {
      name: 'sherpa-onnx-paraformer-zh-small',
      displayName: 'Paraformer (Chinese)',
      modelType: 'paraformer',
      path: 'models/onnx/sherpa-onnx-paraformer-zh-small',
      description: 'Paraformer model, Chinese',
    },
    {
      name: 'sherpa-onnx-nemo-parakeet-tdt-ctc-en',
      displayName: 'NeMo CTC (English)',
      modelType: 'nemo_ctc',
      path: 'models/onnx/sherpa-onnx-nemo-parakeet-tdt-ctc-en',
      description: 'NeMo CTC model, English',
    },
    {
      name: 'sherpa-onnx-wenetspeech-ctc-zh-en-cantonese',
      displayName: 'WeNet CTC (Multilingual)',
      modelType: 'wenet_ctc',
      path: 'models/onnx/sherpa-onnx-wenetspeech-ctc-zh-en-cantonese',
      description: 'WeNet CTC model, Chinese/English/Cantonese',
    },
    {
      name: 'sherpa-onnx-sense-voice-zh-en-ja-ko-yue-int8',
      displayName: 'SenseVoice (Multilingual)',
      modelType: 'sense_voice',
      path: 'models/onnx/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-int8',
      description: 'SenseVoice model, Chinese/English/Japanese/Korean/Cantonese',
    },
    {
      name: 'sherpa-onnx-funasr-nano-int8',
      displayName: 'FunASR Nano (Multilingual)',
      modelType: 'funasr_nano',
      path: 'models/onnx/sherpa-onnx-funasr-nano-int8',
      description: 'FunASR Nano model, multilingual',
    },
  ];

  // Initialize Sherpa-ONNX on mount
  useEffect(() => {
    initializeSherpaOnnx();
    
    // Cleanup sound and transcription service on unmount
    return () => {
      if (sound) {
        sound.stop();
        sound.release();
      }
      TranscriptionService.cleanup();
    };
  }, []);

  // Audio player functions
  const playAudio = (audioPath: string) => {
    // Stop current audio if playing
    if (sound) {
      sound.stop();
      sound.release();
    }

    // Enable playback in silence mode (iOS)
    Sound.setCategory('Playback');

    const newSound = new Sound(audioPath, '', (error) => {
      if (error) {
        console.error('Error loading audio:', error);
        Alert.alert('Error', 'Error loading audio file');
        return;
      }
      
      newSound.play((success) => {
        if (success) {
          console.log('Audio playback finished');
        } else {
          console.error('Audio playback failed');
        }
        setIsPlaying(false);
        newSound.release();
        setSound(null);
      });
      
      setIsPlaying(true);
      setSound(newSound);
    });
  };

  const stopAudio = () => {
    if (sound) {
      sound.stop();
      sound.release();
      setSound(null);
      setIsPlaying(false);
    }
  };

  const toggleAudio = (audioPath: string) => {
    if (isPlaying && currentAudioPath === audioPath) {
      stopAudio();
    } else {
      setCurrentAudioPath(audioPath);
      playAudio(audioPath);
    }
  };

  const copyTranscriptionToClipboard = async () => {
    if (!transcriptionResult) {
      return;
    }

    try {
      await Clipboard.setString(transcriptionResult);
      Alert.alert('Success', 'Transcription copied to clipboard!');
    } catch (error) {
      console.error('Error copying to clipboard:', error);
      Alert.alert('Error', 'Failed to copy transcription to clipboard');
    }
  };

  const initializeSherpaOnnx = async () => {
    try {
      setIsInitializing(true);
      const model = availableModels.find(m => m.name === selectedModel);
      if (!model) {
        throw new Error(`Model ${selectedModel} not found`);
      }

      await TranscriptionService.initialize(
        'sherpa-onnx',
        model.path,
        model.modelType,
      );
      
      setModelPath(model.displayName);
      console.log('Sherpa-ONNX model loaded successfully:', model.displayName);
    } catch (error) {
      console.error('Error initializing Sherpa-ONNX:', error);
      Alert.alert(
        'Model Loading Error',
        `The selected model could not be loaded: ${error instanceof Error ? error.message : 'Unknown error'}\n\nPlease try selecting a different model.`,
        [
          {
            text: 'OK',
            style: 'cancel',
          },
        ],
      );
    } finally {
      setIsInitializing(false);
    }
  };

  const handleModelChange = async (modelName: string) => {
    if (modelName === selectedModel) {
      return; // Already selected
    }

    try {
      setIsInitializing(true);
      setSelectedModel(modelName);
      
      const model = availableModels.find(m => m.name === modelName);
      if (!model) {
        throw new Error(`Model ${modelName} not found`);
      }

      await TranscriptionService.initialize(
        'sherpa-onnx',
        model.path,
        model.modelType,
      );
      
      setModelPath(model.displayName);
      Alert.alert('Success', `Model ${model.displayName} loaded successfully!`);
    } catch (error) {
      console.error('Error changing model:', error);
      Alert.alert(
        'Error',
        `Error loading model: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    } finally {
      setIsInitializing(false);
    }
  };
  const handleVideoToAudio = async () => {
    try {
      setIsConvertingVideo(true);
      setExtractedAudioPath(null);

      // Pick video file
      const result = await pick({
        type: [types.video, types.allFiles],
      });

      if (result && result.length > 0) {
        const videoFile = result[0];
        const videoPath = videoFile.uri;

        // Generate output path
        const timestamp = Date.now();
        const outputFileName = `extracted_audio_${timestamp}.wav`;
        const outputPath = `${RNFS.DocumentDirectoryPath}/${outputFileName}`;

        // Extract audio using native module
        const extractedPath = await VideoToAudioModule.extractAudioFromVideo(
          videoPath,
          outputPath,
        );

        setExtractedAudioPath(extractedPath);
        setCurrentAudioPath(extractedPath);
        Alert.alert(
          'Success',
          `Audio extracted successfully!`,
          [
            {
              text: 'OK',
              onPress: () => {},
            },
          ],
        );
      }
    } catch (error) {
      if (isErrorWithCode(error) && error.code === errorCodes.OPERATION_CANCELED) {
        // User cancelled
        return;
      }
      console.error('Error extracting audio from video:', error);
      Alert.alert(
        'Error',
        `Error extracting audio: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    } finally {
      setIsConvertingVideo(false);
    }
  };

  const loadTestAudioFile = async (testAudioPath: string): Promise<string> => {
    // Copy test audio file from assets to a local path
    const fileName = testAudioPath.split('/').pop() || `test_audio_${Date.now()}.wav`;
    const localPath = `${RNFS.DocumentDirectoryPath}/${fileName}`;

    try {
      // Check if file already exists
      const exists = await RNFS.exists(localPath);
      if (exists) {
        console.log('Test audio file already exists at:', localPath);
        return localPath;
      }

      // Copy from assets
      if (Platform.OS === 'android') {
        // On Android, copy from assets folder
        // The path should be relative to android/app/src/main/assets/
        // For test_wavs/0-en.wav, the asset path should be "test_wavs/0-en.wav"
        try {
          await RNFS.copyFileAssets(testAudioPath, localPath);
          console.log('Test audio file copied from assets to:', localPath);
        } catch (androidError: any) {
          console.error('Error copying from Android assets:', androidError);
          const errorMessage = androidError?.message || String(androidError);
          
          // Check if it's a file not found error
          if (errorMessage.includes('null') || errorMessage.includes('not found') || errorMessage.includes('ENOENT')) {
            throw new Error(
              `Test audio file not found in assets: ${testAudioPath}.\n\n` +
              `Please make sure:\n` +
              `1. The file exists in assets/test_wavs/\n` +
              `2. Run 'npx react-native-asset' to copy assets to native projects\n` +
              `3. Rebuild the app after copying assets`
            );
          }
          
          throw new Error(`Failed to copy test audio file: ${errorMessage}`);
        }
      } else {
        // On iOS, assets are in the main bundle
        try {
          await RNFS.copyFileAssets(testAudioPath, localPath);
          console.log('Test audio file copied from iOS assets to:', localPath);
        } catch (iosError: any) {
          console.error('Error copying from iOS assets:', iosError);
          const errorMessage = iosError?.message || String(iosError);
          throw new Error(`iOS asset loading failed: ${errorMessage}. Please use file picker for iOS.`);
        }
      }

      // Verify the file was copied
      const fileExists = await RNFS.exists(localPath);
      if (!fileExists) {
        throw new Error(`File was not copied successfully. Expected at: ${localPath}`);
      }

      // Verify file size > 0
      try {
        const fileInfo = await RNFS.stat(localPath);
        if (fileInfo.size === 0) {
          throw new Error('Copied file is empty');
        }
        console.log('Test audio file verified. Size:', fileInfo.size, 'bytes');
      } catch (statError) {
        console.warn('Could not verify file size:', statError);
      }

      console.log('Test audio file successfully loaded at:', localPath);
      return localPath;
    } catch (error: any) {
      console.error('Error loading test audio file:', error);
      const errorMessage = error?.message || 'Unknown error';
      throw new Error(`Failed to load test audio file: ${errorMessage}`);
    }
  };

  const handleTestAudioToText = async () => {
    if (!selectedTestAudio) {
      Alert.alert(
        'No Audio Selected',
        'Please select a test audio file first.',
        [{ text: 'OK', style: 'cancel' }],
      );
      return;
    }

    if (!TranscriptionService.isServiceInitialized()) {
      Alert.alert(
        'Model Not Loaded',
        'Please wait for the model to load first.',
        [{ text: 'OK', style: 'cancel' }],
      );
      return;
    }

    try {
      setIsLoading(true);
      setTranscriptionResult('');

      // Load test audio file from assets
      const audioFilePath = await loadTestAudioFile(selectedTestAudio.path);
      
      // Store audio path for playback
      setCurrentAudioPath(audioFilePath);
      setExtractedAudioPath(audioFilePath);

      // Transcribe using TranscriptionService
      console.log('Starting transcription for test audio:', audioFilePath);
      const transcriptionResult = await TranscriptionService.transcribeFile(
        audioFilePath,
        { language: 'en' },
      );

      const resultText = transcriptionResult.text || '';
      console.log('Transcription completed. Result:', resultText);
      
      // Check if result is empty
      if (!resultText || resultText.trim() === '') {
        Alert.alert(
          'Notice',
          'No transcription was generated.\n\nPossible causes:\n• Audio format not optimal (should be WAV, 16kHz, Mono)\n• File contains no speech or only music/noise\n• File is corrupted\n\nPlease try a different audio file with clear speech.',
          [{ text: 'OK' }],
        );
      }
      
      setTranscriptionResult(
        resultText || 'No transcription received',
      );
    } catch (error) {
      console.error('Error transcribing test audio:', error);
      Alert.alert(
        'Error',
        `Error transcribing: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleAudioToText = async () => {
    if (!TranscriptionService.isServiceInitialized()) {
      Alert.alert(
        'Model Not Loaded',
        'Please wait for the model to load first.',
        [{ text: 'OK', style: 'cancel' }],
      );
      return;
    }

    try {
      setIsLoading(true);
      setTranscriptionResult('');

      const result = await pick({
        type: [
          types.audio,
          types.allFiles,
        ],
      });

      if (result && result.length > 0) {
        const file = result[0];
        let audioFilePath = file.uri;

        // On Android, handle Content URIs by copying to local file
        if (Platform.OS === 'android' && audioFilePath.startsWith('content://')) {
          const fileName = `audio_${Date.now()}.wav`;
          const localPath = `${RNFS.DocumentDirectoryPath}/${fileName}`;
          try {
            await RNFS.copyFile(audioFilePath, localPath);
            audioFilePath = localPath;
            console.log('Copied content URI to local file for transcription:', localPath);
          } catch (error) {
            console.error('Error copying audio file:', error);
            Alert.alert('Error', 'Error copying audio file');
            return;
          }
        }

        // Store audio path for playback (use original URI for playback)
        setCurrentAudioPath(file.uri);
        setExtractedAudioPath(file.uri);

        // Transcribe using TranscriptionService
        console.log('Starting transcription for:', audioFilePath);
        const transcriptionResult = await TranscriptionService.transcribeFile(
          audioFilePath,
          { language: 'en' },
        );

        const resultText = transcriptionResult.text || '';
        console.log('Transcription completed. Result:', resultText);
        
        // Check if result is empty
        if (!resultText || resultText.trim() === '') {
          Alert.alert(
            'Notice',
            'No transcription was generated.\n\nPossible causes:\n• Audio format not optimal (should be WAV, 16kHz, Mono)\n• File contains no speech or only music/noise\n• File is corrupted\n\nPlease try a different audio file with clear speech.',
            [{ text: 'OK' }],
          );
        }
        
        setTranscriptionResult(
          resultText || 'No transcription received',
        );
      }
    } catch (error) {
      if (isErrorWithCode(error) && error.code === errorCodes.OPERATION_CANCELED) {
        // User cancelled
        return;
      }
      console.error('Error transcribing audio:', error);
      Alert.alert(
        'Error',
        `Error transcribing: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleVideoToText = async () => {
    if (!TranscriptionService.isServiceInitialized()) {
      Alert.alert(
        'Model Not Loaded',
        'Please wait for the model to load first.',
        [{ text: 'OK', style: 'cancel' }],
      );
      return;
    }

    try {
      setIsProcessingVideoToText(true);
      setTranscriptionResult('');
      setExtractedAudioPath(null);
      setProcessingStatus('Selecting video...');

      // Step 1: Pick video file
      const result = await pick({
        type: [types.video, types.allFiles],
      });

      if (result && result.length > 0) {
        const videoFile = result[0];
        const videoPath = videoFile.uri;

        // Step 2: Convert video to audio
        setProcessingStatus('Converting video to audio...');
        const timestamp = Date.now();
        const outputFileName = `extracted_audio_${timestamp}.wav`;
        const outputPath = `${RNFS.DocumentDirectoryPath}/${outputFileName}`;

        const extractedAudioPath = await VideoToAudioModule.extractAudioFromVideo(
          videoPath,
          outputPath,
        );

        setExtractedAudioPath(extractedAudioPath);
        setCurrentAudioPath(extractedAudioPath);
        console.log('Audio extracted:', extractedAudioPath);

        // Step 3: Transcribe audio to text
        setProcessingStatus('Transcribing audio to text...');
        
        // Use TranscriptionService for transcription
        // Note: extractedAudioPath is already a local WAV file path
        console.log('Starting transcription for extracted audio:', extractedAudioPath);
        const transcriptionResult = await TranscriptionService.transcribeFile(
          extractedAudioPath,
          { language: 'en' },
        );

        const resultText = transcriptionResult.text || '';
        console.log('Transcription completed. Result:', resultText);
        
        // Check if result is empty
        if (!resultText || resultText.trim() === '') {
          Alert.alert(
            'Notice',
            'No transcription was generated.\n\nPossible causes:\n• Audio format not optimal (should be WAV, 16kHz, Mono)\n• File contains no speech or only music/noise\n• File is corrupted\n\nPlease try a video with clear speech.',
            [{ text: 'OK' }],
          );
        }
        
        setTranscriptionResult(
          resultText || 'No transcription received',
        );
        setProcessingStatus('');

        Alert.alert(
          'Success',
          'Video converted to text successfully!',
          [
            {
              text: 'OK',
              onPress: () => {},
            },
          ],
        );
      }
    } catch (error) {
      if (isErrorWithCode(error) && error.code === errorCodes.OPERATION_CANCELED) {
        // User cancelled
        setProcessingStatus('');
        return;
      }
      console.error('Error processing video to text:', error);
      Alert.alert(
        'Error',
        `Error processing: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
      setProcessingStatus('');
    } finally {
      setIsProcessingVideoToText(false);
    }
  };

  return (
    <View
      style={[
        styles.container,
        { paddingTop: safeAreaInsets.top, paddingBottom: safeAreaInsets.bottom },
      ]}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.title}>VideoToText</Text>
          <Text style={styles.subtitle}>
            Convert video and audio to text
          </Text>
        </View>

        {isInitializing && (
          <View style={styles.statusContainer}>
            <ActivityIndicator size="large" color="#007AFF" />
            <Text style={styles.statusText}>Loading Sherpa-ONNX Model...</Text>
            <Text style={styles.statusSubtext}>
              Please wait while the model initializes
            </Text>
          </View>
        )}

        {modelPath && TranscriptionService.isServiceInitialized() && (
          <View style={styles.statusContainer}>
            <Text style={styles.successText}>✓ Model loaded</Text>
            <Text style={styles.modelInfoText}>
              {modelPath}
            </Text>
          </View>
        )}

        {/* Sherpa-ONNX Model Selection */}
        <View style={styles.modelSelectionContainer}>
          <Text style={styles.modelSelectionTitle}>Sherpa-ONNX Model:</Text>
          {availableModels.map((model) => (
            <TouchableOpacity
              key={model.name}
              style={[
                styles.modelOption,
                selectedModel === model.name && styles.modelOptionActive,
              ]}
              onPress={() => handleModelChange(model.name)}
              disabled={isInitializing}
            >
              <View style={styles.modelOptionContent}>
                <Text
                  style={[
                    styles.modelOptionText,
                    selectedModel === model.name &&
                      styles.modelOptionTextActive,
                  ]}
                >
                  {model.displayName}
                </Text>
                <Text style={styles.modelOptionSize}>{model.description}</Text>
              </View>
              {selectedModel === model.name && (
                <Text style={styles.modelOptionCheck}>✓</Text>
              )}
            </TouchableOpacity>
          ))}
        </View>

        {/* Audio Source Selection */}
        <View style={styles.sourceSelectionContainer}>
          <Text style={styles.sourceSelectionTitle}>Audio Source:</Text>
          <View style={styles.sourceButtons}>
            <TouchableOpacity
              style={[
                styles.sourceButton,
                !useTestAudio && styles.sourceButtonActive,
              ]}
              onPress={() => setUseTestAudio(false)}
            >
              <Text
                style={[
                  styles.sourceButtonText,
                  !useTestAudio && styles.sourceButtonTextActive,
                ]}
              >
                File Picker
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.sourceButton,
                useTestAudio && styles.sourceButtonActive,
              ]}
              onPress={() => setUseTestAudio(true)}
            >
              <Text
                style={[
                  styles.sourceButtonText,
                  useTestAudio && styles.sourceButtonTextActive,
                ]}
              >
                Test Audio
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Test Audio Files List */}
        {useTestAudio && (
          <View style={styles.testAudioContainer}>
            <Text style={styles.testAudioTitle}>Select Test Audio:</Text>
            <ScrollView style={styles.testAudioScrollView} nestedScrollEnabled>
              {testAudioFiles.map((testAudio) => (
                <TouchableOpacity
                  key={testAudio.name}
                  style={[
                    styles.testAudioItem,
                    selectedTestAudio?.name === testAudio.name && styles.testAudioItemActive,
                    isLoading && styles.testAudioItemDisabled,
                  ]}
                  onPress={() => setSelectedTestAudio(testAudio)}
                  disabled={isLoading}
                >
                  <View style={styles.testAudioItemContent}>
                    <Text
                      style={[
                        styles.testAudioItemText,
                        selectedTestAudio?.name === testAudio.name && styles.testAudioItemTextActive,
                      ]}
                    >
                      {testAudio.displayName}
                    </Text>
                    <Text style={styles.testAudioItemSubtext}>
                      {testAudio.name}
                    </Text>
                  </View>
                  {selectedTestAudio?.name === testAudio.name && (
                    <Text style={styles.testAudioItemCheck}>✓</Text>
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        <View style={styles.buttonContainer}>
          {!useTestAudio ? (
            <>
              <TouchableOpacity
                style={[
                  styles.button,
                  styles.buttonPrimary,
                  isConvertingVideo && styles.buttonDisabled,
                ]}
                onPress={handleVideoToAudio}
                disabled={isConvertingVideo}
              >
                {isConvertingVideo ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <Text style={styles.buttonText}>1. Video to Audio</Text>
                    <Text style={styles.buttonSubtext}>Select video file</Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.button,
                  styles.buttonPrimary,
                  (!TranscriptionService.isServiceInitialized() || isLoading) && styles.buttonDisabled,
                ]}
                onPress={handleAudioToText}
                disabled={!TranscriptionService.isServiceInitialized() || isLoading}
              >
                {isLoading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <Text style={styles.buttonText}>2. Audio to Text</Text>
                    <Text style={styles.buttonSubtext}>
                      {TranscriptionService.isServiceInitialized()
                        ? 'Select audio file'
                        : 'Load model first'}
                    </Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.button,
                  styles.buttonPrimary,
                  (!TranscriptionService.isServiceInitialized() || isProcessingVideoToText) && styles.buttonDisabled,
                ]}
                onPress={handleVideoToText}
                disabled={!TranscriptionService.isServiceInitialized() || isProcessingVideoToText}
              >
                {isProcessingVideoToText ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <Text style={styles.buttonText}>3. Video to Text</Text>
                    <Text style={styles.buttonSubtext}>
                      {TranscriptionService.isServiceInitialized()
                        ? 'Select video file'
                        : 'Load model first'}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </>
          ) : (
            <TouchableOpacity
              style={[
                styles.button,
                styles.buttonPrimary,
                (!TranscriptionService.isServiceInitialized() || !selectedTestAudio || isLoading) && styles.buttonDisabled,
              ]}
              onPress={handleTestAudioToText}
              disabled={!TranscriptionService.isServiceInitialized() || !selectedTestAudio || isLoading}
            >
              {isLoading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Text style={styles.buttonText}>Transcribe Test Audio</Text>
                  <Text style={styles.buttonSubtext}>
                    {selectedTestAudio
                      ? `Transcribe: ${selectedTestAudio.displayName}`
                      : 'Select a test audio file first'}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          )}
        </View>

        {processingStatus ? (
          <View style={styles.statusContainer}>
            <ActivityIndicator size="small" color="#007AFF" />
            <Text style={styles.statusText}>{processingStatus}</Text>
          </View>
        ) : null}

        {extractedAudioPath ? (
          <View style={styles.resultContainer}>
            <Text style={styles.resultTitle}>Audio File:</Text>
            <Text style={styles.resultText} numberOfLines={2}>
              {extractedAudioPath.split('/').pop() || extractedAudioPath}
            </Text>
            <TouchableOpacity
              style={styles.playButton}
              onPress={() => toggleAudio(extractedAudioPath)}
            >
              <Text style={styles.playButtonText}>
                {isPlaying && currentAudioPath === extractedAudioPath
                  ? '⏸ Pause'
                  : '▶ Play'}
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {transcriptionResult ? (
          <View style={styles.resultContainer}>
            <View style={styles.resultHeader}>
              <Text style={styles.resultTitle}>Transcription:</Text>
              <TouchableOpacity
                style={styles.copyButton}
                onPress={copyTranscriptionToClipboard}
              >
                <Text style={styles.copyButtonText}>📋 Copy</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.resultScrollView}>
              <Text style={styles.resultText}>{transcriptionResult}</Text>
            </ScrollView>
          </View>
        ) : null}

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  scrollContent: {
    padding: 20,
  },
  header: {
    alignItems: 'center',
    marginBottom: 40,
    marginTop: 20,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#1A1A1A',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#666666',
    textAlign: 'center',
  },
  statusContainer: {
    alignItems: 'center',
    marginBottom: 20,
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
  },
  statusText: {
    marginTop: 12,
    fontSize: 14,
    color: '#666666',
  },
  statusSubtext: {
    marginTop: 4,
    fontSize: 12,
    color: '#999999',
  },
  successText: {
    fontSize: 14,
    color: '#34C759',
    fontWeight: '600',
  },
  buttonContainer: {
    gap: 16,
    marginBottom: 24,
  },
  button: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  buttonPrimary: {
    backgroundColor: '#007AFF',
  },
  buttonSecondary: {
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#007AFF',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  buttonTextSecondary: {
    color: '#007AFF',
  },
  buttonTextDisabled: {
    color: '#999999',
  },
  buttonSubtext: {
    fontSize: 14,
    color: '#FFFFFF',
    opacity: 0.9,
  },
  buttonSubtextDisabled: {
    color: '#999999',
    opacity: 1,
  },
  resultContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginTop: 8,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    maxHeight: 400,
  },
  resultHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  resultTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1A1A1A',
    flex: 1,
  },
  copyButton: {
    backgroundColor: '#007AFF',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginLeft: 12,
  },
  copyButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  resultScrollView: {
    maxHeight: 350,
  },
  resultText: {
    fontSize: 14,
    color: '#333333',
    lineHeight: 22,
  },
  playButton: {
    marginTop: 12,
    backgroundColor: '#007AFF',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
  },
  playButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  loadModelButton: {
    marginTop: 12,
    backgroundColor: '#007AFF',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
  },
  loadModelButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  modelLoadedText: {
    marginTop: 12,
    fontSize: 14,
    color: '#34C759',
    fontWeight: '600',
    textAlign: 'center',
  },
  modelInfoText: {
    marginTop: 4,
    fontSize: 12,
    color: '#888888',
  },
  modelSelectionContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  modelSelectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1A1A1A',
    marginBottom: 12,
  },
  modelOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  modelOptionActive: {
    backgroundColor: '#E3F2FD',
    borderColor: '#007AFF',
  },
  modelOptionContent: {
    flex: 1,
  },
  modelOptionText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666666',
    marginBottom: 2,
  },
  modelOptionTextActive: {
    color: '#007AFF',
  },
  modelOptionSize: {
    fontSize: 12,
    color: '#999999',
  },
  modelOptionCheck: {
    fontSize: 18,
    color: '#007AFF',
    fontWeight: 'bold',
    marginLeft: 12,
  },
  sourceSelectionContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sourceSelectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1A1A1A',
    marginBottom: 12,
  },
  sourceButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  sourceButton: {
    flex: 1,
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  sourceButtonActive: {
    backgroundColor: '#E3F2FD',
    borderColor: '#007AFF',
  },
  sourceButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666666',
  },
  sourceButtonTextActive: {
    color: '#007AFF',
  },
  testAudioContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    maxHeight: 300,
  },
  testAudioTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1A1A1A',
    marginBottom: 12,
  },
  testAudioScrollView: {
    maxHeight: 250,
  },
  testAudioItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  testAudioItemActive: {
    backgroundColor: '#E3F2FD',
    borderColor: '#007AFF',
  },
  testAudioItemDisabled: {
    opacity: 0.5,
  },
  testAudioItemContent: {
    flex: 1,
  },
  testAudioItemText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1A1A1A',
    marginBottom: 4,
  },
  testAudioItemTextActive: {
    color: '#007AFF',
  },
  testAudioItemSubtext: {
    fontSize: 12,
    color: '#666666',
  },
  testAudioItemCheck: {
    fontSize: 18,
    color: '#007AFF',
    fontWeight: 'bold',
    marginLeft: 12,
  },
});

export default App;
