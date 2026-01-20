import { NativeModules, Platform } from 'react-native';

interface VideoToAudioModuleInterface {
  extractAudioFromVideo(
    videoPath: string,
    outputPath: string,
  ): Promise<string>;
}

const { VideoToAudioModule } = NativeModules;

export default VideoToAudioModule as VideoToAudioModuleInterface;
