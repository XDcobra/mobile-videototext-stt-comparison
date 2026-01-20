import Foundation
import AVFoundation
import React
import CoreMedia

@objc(VideoToAudioModule)
class VideoToAudioModule: RCTEventEmitter {
    
    override static func requiresMainQueueSetup() -> Bool {
        return false
    }
    
    override func supportedEvents() -> [String]! {
        return []
    }
    
    @objc
    func extractAudioFromVideo(_ videoPath: String, outputPath: String, resolver resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
        let outputURL = URL(fileURLWithPath: outputPath)
        
        // Handle both file paths and content URIs
        let videoURL: URL
        if videoPath.hasPrefix("file://") {
            videoURL = URL(fileURLWithPath: videoPath.replacingOccurrences(of: "file://", with: ""))
        } else if videoPath.hasPrefix("/") {
            videoURL = URL(fileURLWithPath: videoPath)
        } else {
            // Try as URL (for content:// or other schemes)
            if let url = URL(string: videoPath) {
                videoURL = url
            } else {
                reject("INVALID_URI", "Invalid video path: \(videoPath)", nil)
                return
            }
        }
        
        // For file URLs, check if file exists
        if videoURL.isFileURL {
            guard FileManager.default.fileExists(atPath: videoURL.path) else {
                reject("FILE_NOT_FOUND", "Video file not found: \(videoPath)", nil)
                return
            }
        }
        
        // Ensure output directory exists
        let outputDirectory = outputURL.deletingLastPathComponent()
        do {
            try FileManager.default.createDirectory(at: outputDirectory, withIntermediateDirectories: true, attributes: nil)
        } catch {
            reject("DIRECTORY_ERROR", "Failed to create output directory: \(error.localizedDescription)", error)
            return
        }
        
        // Create asset from video
        let asset = AVAsset(url: videoURL)
        
        // Check if asset has audio track
        guard let audioTrack = asset.tracks(withMediaType: .audio).first else {
            reject("NO_AUDIO_TRACK", "No audio track found in video", nil)
            return
        }
        
        // Create composition for WAV export
        let composition = AVMutableComposition()
        guard let compositionAudioTrack = composition.addMutableTrack(withMediaType: .audio, preferredTrackID: kCMPersistentTrackID_Invalid) else {
            reject("TRACK_ERROR", "Failed to create composition track", nil)
            return
        }
        
        do {
            try compositionAudioTrack.insertTimeRange(CMTimeRange(start: .zero, duration: asset.duration), of: audioTrack, at: .zero)
        } catch {
            reject("TRACK_INSERT_ERROR", "Failed to insert audio track: \(error.localizedDescription)", error)
            return
        }
        
        // Use AVAssetReader to read audio samples and write WAV directly
        guard let assetReader = try? AVAssetReader(asset: composition) else {
            reject("READER_ERROR", "Failed to create asset reader", nil)
            return
        }
        
        // Configure audio output settings for WAV (16kHz, Mono, 16-bit PCM)
        let outputSettings: [String: Any] = [
            AVFormatIDKey: kAudioFormatLinearPCM,
            AVLinearPCMBitDepthKey: 16,
            AVLinearPCMIsBigEndianKey: false,
            AVLinearPCMIsFloatKey: false,
            AVLinearPCMIsNonInterleaved: false,
            AVSampleRateKey: 16000,
            AVNumberOfChannelsKey: 1
        ]
        
        let readerOutput = AVAssetReaderTrackOutput(track: compositionAudioTrack, outputSettings: outputSettings)
        assetReader.add(readerOutput)
        
        guard assetReader.startReading() else {
            reject("READ_ERROR", "Failed to start reading audio", nil)
            return
        }
        
        // Collect audio data
        var audioData = Data()
        
        // Read and collect audio samples
        while assetReader.status == .reading {
            if let sampleBuffer = readerOutput.copyNextSampleBuffer() {
                if let blockBuffer = CMSampleBufferGetDataBuffer(sampleBuffer) {
                    var length: Int = 0
                    var dataPointer: UnsafeMutablePointer<Int8>?
                    let status = CMBlockBufferGetDataPointer(blockBuffer, atOffset: 0, lengthAtOffsetOut: nil, totalLengthOut: &length, dataPointerOut: &dataPointer)
                    
                    if status == noErr, let dataPointer = dataPointer {
                        let data = Data(bytes: dataPointer, count: length)
                        audioData.append(data)
                    }
                }
            } else {
                break
            }
        }
        
        if assetReader.status != .completed {
            reject("READ_ERROR", "Failed to read audio completely", nil)
            return
        }
        
        // Create WAV file with header
        let wavHeader = createWavHeader(dataSize: audioData.count, sampleRate: 16000, channels: 1, bitDepth: 16)
        var wavFile = Data()
        wavFile.append(wavHeader)
        wavFile.append(audioData)
        
        // Write to file
        do {
            try wavFile.write(to: outputURL)
            resolve(outputPath)
        } catch {
            reject("FILE_ERROR", "Failed to write WAV file: \(error.localizedDescription)", error)
        }
    }
    
    private func createWavHeader(dataSize: Int, sampleRate: Int, channels: Int, bitDepth: Int) -> Data {
        var header = Data()
        
        // RIFF header
        header.append("RIFF".data(using: .ascii)!)
        var fileSize = UInt32(36 + dataSize).littleEndian
        header.append(Data(bytes: &fileSize, count: 4))
        header.append("WAVE".data(using: .ascii)!)
        
        // fmt chunk
        header.append("fmt ".data(using: .ascii)!)
        var fmtSize = UInt32(16).littleEndian
        header.append(Data(bytes: &fmtSize, count: 4))
        var audioFormat = UInt16(1).littleEndian // PCM
        header.append(Data(bytes: &audioFormat, count: 2))
        var numChannels = UInt16(channels).littleEndian
        header.append(Data(bytes: &numChannels, count: 2))
        var sampleRate32 = UInt32(sampleRate).littleEndian
        header.append(Data(bytes: &sampleRate32, count: 4))
        var byteRate = UInt32(sampleRate * channels * (bitDepth / 8)).littleEndian
        header.append(Data(bytes: &byteRate, count: 4))
        var blockAlign = UInt16(channels * (bitDepth / 8)).littleEndian
        header.append(Data(bytes: &blockAlign, count: 2))
        var bitsPerSample = UInt16(bitDepth).littleEndian
        header.append(Data(bytes: &bitsPerSample, count: 2))
        
        // data chunk
        header.append("data".data(using: .ascii)!)
        var dataSize32 = UInt32(dataSize).littleEndian
        header.append(Data(bytes: &dataSize32, count: 4))
        
        return header
    }
}
