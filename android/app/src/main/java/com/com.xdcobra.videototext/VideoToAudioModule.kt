package com.xdcobra.videototext

import android.media.MediaExtractor
import android.media.MediaFormat
import android.media.MediaMuxer
import android.media.MediaCodec
import android.media.AudioFormat
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import android.net.Uri
import android.content.Context
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.nio.ByteBuffer
import java.nio.ByteOrder

class VideoToAudioModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String {
        return "VideoToAudioModule"
    }

    @ReactMethod
    fun extractAudioFromVideo(videoPath: String, outputPath: String, promise: Promise) {
        try {
            val outputFile = File(outputPath)
            // Ensure parent directory exists
            outputFile.parentFile?.mkdirs()

            val extractor = MediaExtractor()
            
            // Handle both file paths and content URIs
            if (videoPath.startsWith("content://")) {
                // Content URI - use Context to resolve it
                val uri = Uri.parse(videoPath)
                extractor.setDataSource(reactApplicationContext, uri, null)
            } else if (videoPath.startsWith("file://")) {
                // File URI - remove file:// prefix
                val filePath = videoPath.replace("file://", "")
                val videoFile = File(filePath)
                if (!videoFile.exists()) {
                    promise.reject("FILE_NOT_FOUND", "Video file not found: $filePath")
                    return
                }
                extractor.setDataSource(filePath)
            } else {
                // Direct file path
                val videoFile = File(videoPath)
                if (!videoFile.exists()) {
                    promise.reject("FILE_NOT_FOUND", "Video file not found: $videoPath")
                    return
                }
                extractor.setDataSource(videoPath)
            }

            var audioTrackIndex = -1
            var audioFormat: MediaFormat? = null

            // Find audio track
            for (i in 0 until extractor.trackCount) {
                val format = extractor.getTrackFormat(i)
                val mime = format.getString(MediaFormat.KEY_MIME)
                if (mime?.startsWith("audio/") == true) {
                    audioTrackIndex = i
                    audioFormat = format
                    break
                }
            }

            if (audioTrackIndex == -1 || audioFormat == null) {
                extractor.release()
                promise.reject("NO_AUDIO_TRACK", "No audio track found in video")
                return
            }

            extractor.selectTrack(audioTrackIndex)

            // Get audio properties
            val sampleRate = audioFormat.getInteger(MediaFormat.KEY_SAMPLE_RATE)
            val channelCount = audioFormat.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
            val mime = audioFormat.getString(MediaFormat.KEY_MIME) ?: "audio/unknown"

            // Create decoder
            val decoder = MediaCodec.createDecoderByType(mime)
            decoder.configure(audioFormat, null, null, 0)
            decoder.start()

            // Target format: 16kHz, Mono, 16-bit PCM
            val targetSampleRate = 16000
            val targetChannels = 1
            val targetBitDepth = 16

            // Decode and write WAV file
            val outputStream = FileOutputStream(outputFile)
            
            // Write WAV header (will be updated later with actual file size)
            val headerSize = 44
            val header = ByteArray(headerSize)
            outputStream.write(header) // Placeholder header

            val bufferInfo = MediaCodec.BufferInfo()
            var sawInputEOS = false
            var sawOutputEOS = false
            var totalBytes = 0L

            while (!sawOutputEOS) {
                if (!sawInputEOS) {
                    val inputBufferIndex = decoder.dequeueInputBuffer(10000)
                    if (inputBufferIndex >= 0) {
                        val inputBuffer = decoder.getInputBuffer(inputBufferIndex)
                        if (inputBuffer != null) {
                            val sampleSize = extractor.readSampleData(inputBuffer, 0)
                            if (sampleSize < 0) {
                                decoder.queueInputBuffer(
                                    inputBufferIndex, 0, 0, 0,
                                    MediaCodec.BUFFER_FLAG_END_OF_STREAM
                                )
                                sawInputEOS = true
                            } else {
                                decoder.queueInputBuffer(
                                    inputBufferIndex, 0, sampleSize,
                                    extractor.sampleTime, extractor.sampleFlags
                                )
                                extractor.advance()
                            }
                        }
                    }
                }

                val outputBufferIndex = decoder.dequeueOutputBuffer(bufferInfo, 10000)
                if (outputBufferIndex >= 0) {
                    val outputBuffer = decoder.getOutputBuffer(outputBufferIndex)
                    if (outputBuffer != null && bufferInfo.size > 0) {
                        val buffer = ByteArray(bufferInfo.size)
                        outputBuffer.get(buffer)
                        
                        // Resample and convert to mono if needed
                        val processedBuffer = if (sampleRate != targetSampleRate || channelCount != targetChannels) {
                            resampleAudio(buffer, sampleRate, channelCount, targetSampleRate, targetChannels, targetBitDepth)
                        } else {
                            buffer
                        }
                        
                        outputStream.write(processedBuffer)
                        totalBytes += processedBuffer.size
                    }
                    decoder.releaseOutputBuffer(outputBufferIndex, false)
                    if ((bufferInfo.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) {
                        sawOutputEOS = true
                    }
                }
            }

            decoder.stop()
            decoder.release()
            extractor.release()

            // Update WAV header with actual file size
            outputStream.flush()
            val fileSize = outputFile.length().toInt()
            outputStream.close()

            // Write proper WAV header
            val dataSize = totalBytes.toInt()
            val finalHeader = createWavHeader(
                dataSize,
                targetSampleRate,
                targetChannels,
                targetBitDepth
            )
            val raf = java.io.RandomAccessFile(outputFile, "rw")
            raf.write(finalHeader)
            raf.close()

            promise.resolve(outputPath)
        } catch (e: IOException) {
            promise.reject("EXTRACTION_ERROR", "Error extracting audio: ${e.message}", e)
        } catch (e: Exception) {
            promise.reject("UNKNOWN_ERROR", "Unknown error: ${e.message}", e)
        }
    }


    private fun resampleAudio(
        input: ByteArray,
        inputSampleRate: Int,
        inputChannels: Int,
        outputSampleRate: Int,
        outputChannels: Int,
        bitDepth: Int
    ): ByteArray {
        // Simple resampling implementation
        // For production, use proper audio resampling library
        val ratio = inputSampleRate.toDouble() / outputSampleRate.toDouble()
        val inputSamples = input.size / (bitDepth / 8) / inputChannels
        val outputSamples = (inputSamples / ratio).toInt()
        val outputSize = outputSamples * (bitDepth / 8) * outputChannels
        val output = ByteArray(outputSize)

        val inputBuffer = ByteBuffer.wrap(input).order(ByteOrder.LITTLE_ENDIAN)
        val outputBuffer = ByteBuffer.wrap(output).order(ByteOrder.LITTLE_ENDIAN)

        for (i in 0 until outputSamples) {
            val inputIndex = (i * ratio).toInt()
            if (inputChannels == 2 && outputChannels == 1) {
                // Convert stereo to mono (average channels)
                val left = inputBuffer.getShort(inputIndex * 2 * (bitDepth / 8))
                val right = inputBuffer.getShort((inputIndex * 2 + 1) * (bitDepth / 8))
                val mono = ((left.toInt() + right.toInt()) / 2).toShort()
                outputBuffer.putShort(mono)
            } else {
                // Copy sample
                val sample = inputBuffer.getShort(inputIndex * inputChannels * (bitDepth / 8))
                outputBuffer.putShort(sample)
            }
        }

        return output
    }

    private fun createWavHeader(
        dataSize: Int,
        sampleRate: Int,
        channels: Int,
        bitDepth: Int
    ): ByteArray {
        val header = ByteArray(44)
        val buffer = ByteBuffer.wrap(header).order(ByteOrder.LITTLE_ENDIAN)

        // RIFF header
        buffer.put("RIFF".toByteArray())
        buffer.putInt(36 + dataSize)
        buffer.put("WAVE".toByteArray())

        // fmt chunk
        buffer.put("fmt ".toByteArray())
        buffer.putInt(16) // fmt chunk size
        buffer.putShort(1) // audio format (1 = PCM)
        buffer.putShort(channels.toShort())
        buffer.putInt(sampleRate)
        buffer.putInt(sampleRate * channels * (bitDepth / 8)) // byte rate
        buffer.putShort((channels * (bitDepth / 8)).toShort()) // block align
        buffer.putShort(bitDepth.toShort())

        // data chunk
        buffer.put("data".toByteArray())
        buffer.putInt(dataSize)

        return header
    }
}
