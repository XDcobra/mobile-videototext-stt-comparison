# VideoToText - Local Speech-to-Text Comparison

A React Native app that compares the two most popular local speech-to-text solutions for mobile applications: **Whisper** and **Sherpa-ONNX**. This app allows you to test and compare both solutions side-by-side for converting videos and audio files to text.

## Overview

This app provides a comprehensive comparison platform for evaluating:
- **[Whisper](https://github.com/openai/whisper)** - OpenAI's state-of-the-art speech recognition model (via [whisper.rn](https://github.com/mybigday/whisper.rn))
- **[Sherpa-ONNX](https://github.com/k2-fsa/sherpa-onnx)** - A fast, offline speech recognition framework optimized for mobile devices

Both solutions run completely offline on your device, ensuring privacy and no dependency on internet connectivity.

## Features

- ✅ **Video to audio**: Converts video files directly to WAV format (16kHz, mono, 16-bit PCM) using native APIs (AVFoundation/MediaExtractor)
- ✅ **Audio to Text**: Converts audio files to text using Whisper or Sherpa-ONNX (automatic WAV conversion if necessary)
- ✅ **Video to text**: Converts video files directly to text (video → WAV → text)
- ✅ **Provider comparison**: Switch between Whisper and Sherpa-ONNX to compare performance, accuracy, and speed
- ✅ **Model selection**: Choose between different Whisper models (Tiny, Small, etc.)
- ✅ **Model caching**: Automatic caching of models for faster loading times on subsequent app launches
- ✅ **Audio player**: Play extracted audio files directly in the app

# Quick Start

## Important: Download Models First

**Before running the app, you must download Whisper models.** The models are not included in the repository to keep it lightweight.

### Step 1: Download Whisper Models

1. Visit [Hugging Face - whisper.cpp Models](https://huggingface.co/ggerganov/whisper.cpp)
2. Download at least one of the following recommended models:
   - `ggml-tiny.en.bin` - Tiny model, English only (~74 MB) - **Recommended for quick start**
   - `ggml-small.en.bin` - Small model, English only (~465 MB) - Higher accuracy
   - `ggml-tiny.bin` - Tiny model, multilingual (~74 MB)

3. Create the `assets/models/` directory in the project root if it doesn't exist:
   ```sh
   mkdir -p assets/models
   ```

4. Place the downloaded `.bin` file(s) in `assets/models/`

5. The app will automatically detect and cache the models on first launch.

**Note:** You can download multiple models and switch between them in the app. See the [Whisper Model Setup](#whisper-model-setup) section below for more details.

### Step 2: Continue with Setup

Once models are downloaded, proceed with the [Getting Started](#getting-started) section below.

## Speech-to-Text Providers

### Whisper

Whisper is OpenAI's powerful speech recognition model that supports multiple languages and offers excellent accuracy. The app uses [whisper.rn](https://github.com/mybigday/whisper.rn), a React Native binding for whisper.cpp.

### Whisper Model Setup

**⚠️ Models must be downloaded before use.** See the [Quick Start](#quick-start) section above for download instructions.

**Recommended Whisper models:**
- `ggml-tiny.en.bin` - Tiny model, English only (~74 MB) - **Recommended for quick start**
- `ggml-small.en.bin` - Small model, English only (~465 MB) - Higher accuracy
- `ggml-tiny.bin` - Tiny model, multilingual (~74 MB)

**How to download and add additional Whisper models:**

1. Visit [Hugging Face - whisper.cpp Models](https://huggingface.co/ggerganov/whisper.cpp)
2. Download a model (e.g., `ggml-base.de.bin` for German)
3. Place the file in `assets/models/`
4. Update the `availableWhisperModels` list in `App.tsx` and add the corresponding `require()` entry in `getModelAsset()` if you want to add a model that's not already configured

For initial setup, follow the steps in the [Quick Start](#quick-start) section above.

**Whisper Model caching:**
- When launched for the first time, the selected model is copied from the asset bundle to the cache (only once).
- When the app is launched subsequently, the cached model is used (much faster).
- Each model is cached separately, so that multiple models are available at the same time.

**Note:** Larger Whisper models offer better accuracy but require more memory and computing power.

### Sherpa-ONNX

Sherpa-ONNX is a fast, offline speech recognition framework optimized for mobile devices. It provides low-latency transcription and is designed for real-time applications.

**Sherpa-ONNX features:**
- Optimized for mobile devices with low latency
- Supports multiple languages
- Efficient memory usage
- Fast inference speed

**Note:** Sherpa-ONNX integration is currently in development. Check the project status for the latest updates.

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

> **⚠️ Important**: Make sure you have downloaded Whisper models first! See the [Quick Start](#quick-start) section above.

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

- [React Native Website](https://reactnative.dev) - learn more about React Native.
- [Getting Started](https://reactnative.dev/docs/environment-setup) - an **overview** of React Native and how setup your environment.
- [Learn the Basics](https://reactnative.dev/docs/getting-started) - a **guided tour** of the React Native **basics**.
- [Blog](https://reactnative.dev/blog) - read the latest official React Native **Blog** posts.
- [`@facebook/react-native`](https://github.com/facebook/react-native) - the Open Source; GitHub **repository** for React Native.
