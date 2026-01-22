# VideoToText - Local Speech-to-Text App

A React Native app for offline speech-to-text conversion using **Sherpa-ONNX**. This app allows you to convert videos and audio files to text completely offline on your device, ensuring privacy and no dependency on internet connectivity.

## Overview

This app uses **[react-native-sherpa-onnx-stt](https://www.npmjs.com/package/react-native-sherpa-onnx-stt)** to provide offline speech recognition capabilities. Sherpa-ONNX is a fast, offline speech recognition framework optimized for mobile devices that supports multiple model architectures including:

- **Zipformer/Transducer** - High-performance transducer models
- **Paraformer** - Non-autoregressive models for fast inference
- **NeMo CTC** - Connectionist Temporal Classification models
- **Whisper** - OpenAI's Whisper models in ONNX format
- **WeNet CTC** - WeNet-based CTC models
- **SenseVoice** - Multilingual speech recognition
- **FunASR Nano** - Lightweight FunASR models

All transcription happens completely offline on your device, ensuring privacy and no dependency on internet connectivity.

## Screenshots

<table>
  <tr>
    <td align="center" width="31%">
      <b>Model Selection</b><br/>
      <img src="docs/images/model_overview.png" alt="Model Overview" width="100%"/>
    </td>
    <td align="center" width="31%">
      <b>Transcription Result (File Picker)</b><br/>
      <img src="docs/images/result_file_picker.png" alt="Result File Picker" width="100%"/>
    </td>
    <td align="center" width="31%">
      <b>Transcription Result (Test Audio)</b><br/>
      <img src="docs/images/result_test_audio.png" alt="Result Test Audio" width="100%"/>
    </td>
  </tr>
</table>

## Features

- **Video to audio**: Converts video files directly to WAV format (16kHz, mono, 16-bit PCM) using native APIs (AVFoundation/MediaExtractor)
- **Audio to Text**: Converts audio files to text using Sherpa-ONNX (automatic WAV conversion if necessary)
- **Video to text**: Converts video files directly to text (video → WAV → text)
- **Multiple model types**: Support for various Sherpa-ONNX model architectures (Whisper, Zipformer, Paraformer, NeMo CTC, etc.)
- **Model selection**: Choose between different pre-configured models or use custom models
- **Test audio files**: Built-in test audio files for quick testing
- **Copy transcription**: Copy transcription results to clipboard
- **Audio player**: Play extracted audio files directly in the app

# Quick Start

## Important: Download Models First

**Before running the app, you must download Sherpa-ONNX models.** The models are not included in the repository to keep it lightweight.

### Supported Models

The app supports various Sherpa-ONNX model types. Each model directory contains a `README.md` file with specific download instructions. Here are the pre-configured example models:

| Model Name | Model Type | Languages | Setup Guide |
|------------|------------|-----------|-------------|
| **sherpa-onnx-whisper-tiny-en** | `whisper` | English | [README](assets/models/onnx/sherpa-onnx-whisper-tiny-en/README.md) |
| **sherpa-onnx-zipformer-small-en** | `transducer` | English | [README](assets/models/onnx/sherpa-onnx-zipformer-small-en/README.md) |
| **sherpa-onnx-paraformer-zh-small** | `paraformer` | Chinese | [README](assets/models/onnx/sherpa-onnx-paraformer-zh-small/README.md) |
| **sherpa-onnx-nemo-parakeet-tdt-ctc-en** | `nemo_ctc` | English | [README](assets/models/onnx/sherpa-onnx-nemo-parakeet-tdt-ctc-en/README.md) |
| **sherpa-onnx-wenetspeech-ctc-zh-en-cantonese** | `wenet_ctc` | Chinese, English, Cantonese | [README](assets/models/onnx/sherpa-onnx-wenetspeech-ctc-zh-en-cantonese/README.md) |
| **sherpa-onnx-sense-voice-zh-en-ja-ko-yue-int8** | `sense_voice` | Chinese, English, Japanese, Korean, Cantonese | [README](assets/models/onnx/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-int8/README.md) |
| **sherpa-onnx-funasr-nano-int8** | `funasr_nano` | Multilingual | [README](assets/models/onnx/sherpa-onnx-funasr-nano-int8/README.md) |

### Custom Models

You can also use custom Sherpa-ONNX models by:
1. Creating a directory in `assets/models/onnx/` with your model files
2. The app will automatically detect the model type using `auto` mode, or you can specify the model type explicitly

**Supported model types for custom models:**
- `transducer` - Zipformer/Transducer models
- `paraformer` - Paraformer models
- `nemo_ctc` - NeMo CTC models
- `whisper` - Whisper models
- `wenet_ctc` - WeNet CTC models
- `sense_voice` - SenseVoice models
- `funasr_nano` - FunASR Nano models
- `auto` - Automatic detection (default)

### Step 1: Download a Model

1. Choose a model from the table above or use a custom model
2. Click on the model's README link to see specific download instructions
3. Download the required model files
4. Place them in the corresponding directory under `assets/models/onnx/`

**Example:** For the Whisper model, download the files and place them in `assets/models/onnx/sherpa-onnx-whisper-tiny-en/`

### Step 2: Continue with Setup

Once at least one model is downloaded, proceed with the [Getting Started](#getting-started) section below.

## Speech-to-Text with Sherpa-ONNX

This app uses **[react-native-sherpa-onnx-stt](https://www.npmjs.com/package/react-native-sherpa-onnx-stt)** for offline speech recognition. Sherpa-ONNX is a fast, offline speech recognition framework optimized for mobile devices.

### Sherpa-ONNX Features

- **Offline Processing** - No internet connection required
- **Multiple Model Types** - Supports various architectures (Whisper, Zipformer, Paraformer, etc.)
- **Model Quantization** - Automatic detection and preference for quantized (int8) models
- **Flexible Model Loading** - Asset models, file system models, or auto-detection
- **Android Support** - Fully supported on Android
- **TypeScript Support** - Full TypeScript definitions included

### Model Setup

**⚠️ Models must be downloaded before use.** See the [Quick Start](#quick-start) section above for download instructions.

Each model directory contains a `README.md` file with specific instructions on:
- Which files are required
- Where to download them
- How to organize them in the directory

**Model files are automatically included during the build process** via the `build.gradle` configuration, so you don't need to manually copy them to the native projects.

## Audio Format

The app uses **WAV format** (16kHz, mono, 16-bit PCM) throughout for optimal compatibility with both Whisper and Sherpa-ONNX:

- **Video to audio**: Extracts audio directly as a WAV file.
- **Audio to text**: Automatically converts audio files to WAV if necessary (works with both providers).
- **Video to text**: Combines both steps with WAV as an intermediate format.

This format is optimal for both speech-to-text providers and offers the best transcription quality.

## Comparison Features

This app allows you to:
- **Compare accuracy**: Test the same audio/video with both Whisper and Sherpa-ONNX
- **Compare speed**: Measure transcription speed differences between providers
- **Compare resource usage**: Monitor memory and CPU usage for each provider
- **Compare model sizes**: Evaluate the trade-off between model size and accuracy

Use the provider selector in the app to switch between Whisper and Sherpa-ONNX and see the differences firsthand.


# Getting Started

> **⚠️ Important**: Make sure you have downloaded at least one Sherpa-ONNX model first! See the [Quick Start](#quick-start) section above.

> **Note**: Make sure you have completed the [Set Up Your Environment](https://reactnative.dev/docs/set-up-your-environment) guide before proceeding.

## Step 1: Start Metro

First, you will need to run **Metro**, the JavaScript build tool for React Native.

To start the Metro dev server, run the following command from the root of your React Native project:

```sh
# Using npm
npm start

# OR using Yarn
yarn start
```

## Step 2: Install iOS Dependencies (iOS only)

For iOS, you need to install CocoaPods dependencies:

```sh
cd ios
bundle exec pod install
cd ..
```

## Step 3: Build and run your app

With Metro running, open a new terminal window/pane from the root of your React Native project, and use one of the following commands to build and run your Android or iOS app:

### Android

```sh
# Using npm
npm run android

# OR using Yarn
yarn android
```

### iOS

```sh
# Using npm
npm run ios

# OR using Yarn
yarn ios
```

If everything is set up correctly, you should see your new app running in the Android Emulator, iOS Simulator, or your connected device.

This is one way to run your app — you can also build it directly from Android Studio or Xcode.

## Step 4: Modify your app

Now that you have successfully run the app, let's make changes!

Open `App.tsx` in your text editor of choice and make some changes. When you save, your app will automatically update and reflect these changes — this is powered by [Fast Refresh](https://reactnative.dev/docs/fast-refresh).

When you want to forcefully reload, for example to reset the state of your app, you can perform a full reload:

- **Android**: Press the <kbd>R</kbd> key twice or select **"Reload"** from the **Dev Menu**, accessed via <kbd>Ctrl</kbd> + <kbd>M</kbd> (Windows/Linux) or <kbd>Cmd ⌘</kbd> + <kbd>M</kbd> (macOS).
- **iOS**: Press <kbd>R</kbd> in iOS Simulator.

## Congratulations! :tada:

You've successfully run and modified your React Native App. :partying_face:

### Now what?

- If you want to add this new React Native code to an existing application, check out the [Integration guide](https://reactnative.dev/docs/integration-with-existing-apps).
- If you're curious to learn more about React Native, check out the [docs](https://reactnative.dev/docs/getting-started).

# Troubleshooting

If you're having issues getting the above steps to work, see the [Troubleshooting](https://reactnative.dev/docs/troubleshooting) page.

# Learn More

To learn more about React Native, take a look at the following resources:

- [react-native-sherpa-onnx-stt](https://www.npmjs.com/package/react-native-sherpa-onnx-stt) - check out sherpa-onnx repository for react-native
- [React Native Website](https://reactnative.dev) - learn more about React Native.
- [Getting Started](https://reactnative.dev/docs/environment-setup) - an **overview** of React Native and how setup your environment.
- [Learn the Basics](https://reactnative.dev/docs/getting-started) - a **guided tour** of the React Native **basics**.
- [Blog](https://reactnative.dev/blog) - read the latest official React Native **Blog** posts.
- [`@facebook/react-native`](https://github.com/facebook/react-native) - the Open Source; GitHub **repository** for React Native.
