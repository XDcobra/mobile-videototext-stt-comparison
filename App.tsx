/**
 * VideoToText App
 * Converts video/audio to text using whisper.rn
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
import { initWhisper } from 'whisper.rn';
import RNFS from 'react-native-fs';
import VideoToAudioModule from './VideoToAudioModule';
import Sound from 'react-native-sound';
import TranscriptionService, {
  type TranscriptionProvider,
} from './TranscriptionService';

type WhisperContext = Awaited<ReturnType<typeof initWhisper>>;

function App() {
  const isDarkMode = useColorScheme() === 'dark';

  return (
    <SafeAreaProvider>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
      <AppContent />
    </SafeAreaProvider>
  );
}

function AppContent() {
  const safeAreaInsets = useSafeAreaInsets();
  const [whisperContext, setWhisperContext] = useState<WhisperContext | null>(
    null,
  );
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
  const [transcriptionProvider, setTranscriptionProvider] =
    useState<TranscriptionProvider>('whisper');
  const [selectedWhisperModel, setSelectedWhisperModel] = useState<string>('ggml-tiny.en.bin');

  // Available Whisper models in assets/models
  const availableWhisperModels = [
    { name: 'ggml-tiny.en.bin', displayName: 'Tiny (English)', size: '74MB' },
    { name: 'ggml-small.en.bin', displayName: 'Small (English)', size: '465MB' },
    { name: 'ggml-tiny.bin', displayName: 'Tiny (Multilingual)', size: '74MB' },
  ];

  // Map model filename to require() asset
  const getModelAsset = (modelFileName: string): number => {
    switch (modelFileName) {
      case 'ggml-tiny.en.bin':
        return require('./assets/models/ggml-tiny.en.bin');
      case 'ggml-small.en.bin':
        return require('./assets/models/ggml-small.en.bin');
      case 'ggml-tiny.bin':
        return require('./assets/models/ggml-tiny.bin');
      default:
        throw new Error(`Model ${modelFileName} not found in assets/models`);
    }
  };

  // Initialize Whisper on mount
  useEffect(() => {
    initializeWhisper();
    
    // Cleanup sound on unmount
    return () => {
      if (sound) {
        sound.stop();
        sound.release();
      }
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

  const loadWhisperModelWithCaching = async (modelFileName: string) => {
    try {
      setIsInitializing(true);
      
      // Create cache path based on model filename (each model cached separately)
      const cachedModelPath = `${RNFS.DocumentDirectoryPath}/${modelFileName}`;
      const modelExists = await RNFS.exists(cachedModelPath);
      
      let modelPath: string | number;
      
      if (modelExists) {
        // Use cached model (faster on subsequent app starts)
        console.log('Using cached model from:', cachedModelPath);
        modelPath = cachedModelPath;
      } else {
        // First time: Copy model from assets to cache
        console.log(`Copying model ${modelFileName} to cache (first time only, this may take a moment)...`);
        
        // Get model asset using mapping function
        let modelAsset: number;
        try {
          modelAsset = getModelAsset(modelFileName);
        } catch (requireError) {
          throw new Error(`Model ${modelFileName} not found in assets/models`);
        }
        
        if (Platform.OS === 'android') {
          // For Android: Copy from assets folder
          try {
            await RNFS.copyFileAssets(`models/${modelFileName}`, cachedModelPath);
            console.log('Model cached successfully');
            modelPath = cachedModelPath;
          } catch (copyError) {
            console.log('Could not copy from assets, using asset directly:', copyError);
            // Fallback to asset
            modelPath = modelAsset;
          }
        } else {
          // For iOS: Assets are bundled, we'll use the asset directly
          // and try to cache it for next time by reading and writing
          modelPath = modelAsset;
          
          // TODO: Try to cache in background (non-blocking)
          // Note: This is a simplified approach - the asset path might need conversion
          // For now, we'll use the asset directly each time on iOS
          // In production, you might want to implement proper asset copying
        }
      }
      
      await loadWhisperModel(modelPath);
      // Initialize transcription service with Whisper context
      if (whisperContext) {
        TranscriptionService.setWhisperContext(whisperContext);
        await TranscriptionService.initialize('whisper', whisperContext);
      }
    } catch (error) {
      console.error('Error loading Whisper model:', error);
      throw error;
    } finally {
      setIsInitializing(false);
    }
  };

  const initializeWhisper = async () => {
    try {
      await loadWhisperModelWithCaching(selectedWhisperModel);
    } catch (error) {
      console.error('Error initializing Whisper:', error);
      // Fallback: Ask user to select model file
      Alert.alert(
        'Whisper Model Not Found',
        'The selected model could not be loaded. Please select a different model.',
        [
          {
            text: 'Select Model',
            onPress: selectModelFile,
          },
          {
            text: 'Later',
            style: 'cancel',
          },
        ],
      );
    }
  };

  const handleWhisperModelChange = async (modelFileName: string) => {
    if (modelFileName === selectedWhisperModel) {
      return; // Already selected
    }

    try {
      setSelectedWhisperModel(modelFileName);
      await loadWhisperModelWithCaching(modelFileName);
      Alert.alert('Success', `Model ${modelFileName} loaded successfully!`);
    } catch (error) {
      console.error('Error changing Whisper model:', error);
      Alert.alert(
        'Error',
        `Error loading model: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  };

  const selectModelFile = async () => {
    try {
      const result = await pick({
        type: [types.allFiles],
      });

      if (result && result.length > 0) {
        const file = result[0];
        const filePath = file.uri;

        // Check if it's a .bin file
        if (!filePath.toLowerCase().endsWith('.bin')) {
          Alert.alert(
            'Invalid File',
            'Please select a .bin file (Whisper Model)',
          );
          return;
        }

        await loadWhisperModel(filePath);
        // Re-initialize transcription service with new context
        if (whisperContext) {
          TranscriptionService.setWhisperContext(whisperContext);
          await TranscriptionService.initialize('whisper', whisperContext);
        }
      }
    } catch (error) {
      if (isErrorWithCode(error) && error.code === errorCodes.OPERATION_CANCELED) {
        // User cancelled
        return;
      }
      console.error('Error selecting model file:', error);
      Alert.alert('Error', 'Error selecting model file');
    }
  };

  const loadWhisperModel = async (filePath: string | number) => {
    try {
      setIsInitializing(true);
      const context = await initWhisper({
        filePath: filePath,
      });
      setWhisperContext(context);
      const pathString = typeof filePath === 'string' ? filePath : 'Bundled Model';
      setModelPath(pathString);
      console.log('Whisper Model loaded successfully:', pathString);
      // Update transcription service with new context
      TranscriptionService.setWhisperContext(context);
    } catch (error) {
      console.error('Error loading Whisper model:', error);
      throw error; // Re-throw to let caller handle it
    } finally {
      setIsInitializing(false);
    }
  };


  const handleProviderChange = async (provider: TranscriptionProvider) => {
    try {
      if (provider === 'whisper') {
        // Initialize Whisper if not already initialized or if model changed
        if (!whisperContext) {
          await loadWhisperModelWithCaching(selectedWhisperModel);
        } else {
          // Use existing context if available
          TranscriptionService.setWhisperContext(whisperContext);
          await TranscriptionService.initialize('whisper', whisperContext);
        }
      }
      setTranscriptionProvider(provider);
    } catch (error) {
      console.error('Error changing provider:', error);
      Alert.alert('Error', 'Error switching provider');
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

  const handleAudioToText = async () => {
    // Check if provider supports file transcription
    if (!TranscriptionService.supportsFileTranscription(transcriptionProvider)) {
      Alert.alert(
        'Not Supported',
        'This provider does not support file transcription. Please switch to Whisper.',
        [
          {
            text: 'Switch to Whisper',
            onPress: () => handleProviderChange('whisper'),
          },
          {
            text: 'Cancel',
            style: 'cancel',
          },
        ],
      );
      return;
    }

    if (!whisperContext) {
      Alert.alert(
        'Model Not Loaded',
        'Please load a Whisper model first.',
        [
          {
            text: 'Select Model',
            onPress: selectModelFile,
          },
        ],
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
        
        // Check if result contains only special tokens
        if (resultText.includes('[Music]') || resultText.includes('[SOUND]') || resultText.includes('[BLANK_AUDIO]')) {
          Alert.alert(
            'Notice',
            'Whisper only detected special tokens ([SOUND], [BLANK_AUDIO], etc.).\n\nPossible causes:\n• Audio format not optimal (should be WAV, 16kHz, Mono)\n• File contains no speech or only music/noise\n• File is corrupted\n\nPlease try a different audio file with clear speech.',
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
    if (!whisperContext) {
      Alert.alert(
        'Model Not Loaded',
        'Please load a Whisper model first.',
        [
          {
            text: 'Select Model',
            onPress: selectModelFile,
          },
        ],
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
        
        // Check if result contains only special tokens
        if (resultText.includes('[Music]') || resultText.includes('[SOUND]') || resultText.includes('[BLANK_AUDIO]')) {
          Alert.alert(
            'Notice',
            'Whisper only detected special tokens ([SOUND], [BLANK_AUDIO], etc.).\n\nPossible causes:\n• Audio format not optimal (should be WAV, 16kHz, Mono)\n• File contains no speech or only music/noise\n• File is corrupted\n\nPlease try a video with clear speech.',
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
            <Text style={styles.statusText}>Loading Whisper Model...</Text>
            <Text style={styles.statusSubtext}>
              First time: Model will be cached (~75 MB)
            </Text>
            <Text style={styles.statusSubtext}>
              Subsequent starts are faster
            </Text>
          </View>
        )}

        {modelPath && whisperContext && (
          <View style={styles.statusContainer}>
            <Text style={styles.successText}>✓ Model loaded</Text>
            <Text style={styles.modelInfoText}>
              {selectedWhisperModel}
            </Text>
          </View>
        )}

        {/* Whisper Model Selection */}
        {transcriptionProvider === 'whisper' && (
          <View style={styles.modelSelectionContainer}>
            <Text style={styles.modelSelectionTitle}>Whisper Model:</Text>
            {availableWhisperModels.map((model) => (
              <TouchableOpacity
                key={model.name}
                style={[
                  styles.modelOption,
                  selectedWhisperModel === model.name && styles.modelOptionActive,
                ]}
                onPress={() => handleWhisperModelChange(model.name)}
                disabled={isInitializing}
              >
                <View style={styles.modelOptionContent}>
                  <Text
                    style={[
                      styles.modelOptionText,
                      selectedWhisperModel === model.name &&
                        styles.modelOptionTextActive,
                    ]}
                  >
                    {model.displayName}
                  </Text>
                  <Text style={styles.modelOptionSize}>{model.size}</Text>
                </View>
                {selectedWhisperModel === model.name && (
                  <Text style={styles.modelOptionCheck}>✓</Text>
                )}
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Provider Selection */}
        <View style={styles.providerContainer}>
          <Text style={styles.providerTitle}>Transcription Provider:</Text>
          <View style={styles.providerButtons}>
            <TouchableOpacity
              style={[
                styles.providerButton,
                transcriptionProvider === 'whisper' && styles.providerButtonActive,
              ]}
              onPress={() => handleProviderChange('whisper')}
            >
              <Text
                style={[
                  styles.providerButtonText,
                  transcriptionProvider === 'whisper' &&
                    styles.providerButtonTextActive,
                ]}
              >
                Whisper
              </Text>
              <Text style={styles.providerButtonSubtext}>
                Offline, Files
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.buttonContainer}>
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
              (!whisperContext || isLoading) && styles.buttonDisabled,
            ]}
            onPress={handleAudioToText}
            disabled={!whisperContext || isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Text style={styles.buttonText}>2. Audio to Text</Text>
                <Text style={styles.buttonSubtext}>
                  {whisperContext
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
              (!whisperContext || isProcessingVideoToText) && styles.buttonDisabled,
            ]}
            onPress={handleVideoToText}
            disabled={!whisperContext || isProcessingVideoToText}
          >
            {isProcessingVideoToText ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Text style={styles.buttonText}>3. Video to Text</Text>
                <Text style={styles.buttonSubtext}>
                  {whisperContext
                    ? 'Select video file'
                    : 'Load model first'}
                </Text>
              </>
            )}
          </TouchableOpacity>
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
            <Text style={styles.resultTitle}>Transcription:</Text>
            <ScrollView style={styles.resultScrollView}>
              <Text style={styles.resultText}>{transcriptionResult}</Text>
            </ScrollView>
          </View>
        ) : null}

        {!whisperContext && (
          <TouchableOpacity
            style={[styles.button, styles.buttonSecondary]}
            onPress={selectModelFile}
          >
            <Text style={[styles.buttonText, styles.buttonTextSecondary]}>
              Load Whisper Model
            </Text>
          </TouchableOpacity>
        )}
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
  resultTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1A1A1A',
    marginBottom: 12,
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
  providerContainer: {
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
  providerTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1A1A1A',
    marginBottom: 12,
  },
  providerButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  providerButton: {
    flex: 1,
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  providerButtonActive: {
    backgroundColor: '#E3F2FD',
    borderColor: '#007AFF',
  },
  providerButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666666',
    marginBottom: 4,
  },
  providerButtonTextActive: {
    color: '#007AFF',
  },
  providerButtonSubtext: {
    fontSize: 12,
    color: '#999999',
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
});

export default App;
