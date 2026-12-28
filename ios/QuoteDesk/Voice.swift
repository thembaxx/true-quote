import AVFoundation
import Speech
import SwiftUI
import UserNotifications

@MainActor @Observable
final class Voice: NSObject, AVSpeechSynthesizerDelegate, AVAudioPlayerDelegate {
  static let providers = [
    "azure": "Azure Speech", "gemini": "Google Gemini", "elevenlabs": "ElevenLabs",
  ]
  static let voices = [
    "azure": "en-ZA-LeahNeural", "gemini": "Kore", "elevenlabs": "EXAVITQu4vr4xnSDxMaL",
  ]
  var available = [String]()
  var provider = "device"
  var consent = false
  var installed = ""
  var language = "en-ZA"
  var speed = 1.0
  var mode = false
  var message: String?
  var listening = false
  var playing = false
  var busy: Bool { listening || playing }
  private let engine = AVAudioEngine()
  private let synth = AVSpeechSynthesizer()
  private var request: SFSpeechAudioBufferRecognitionRequest?
  private var recognizer: SFSpeechRecognitionTask?
  private var player: AVAudioPlayer?
  private var utterance: AVSpeechUtterance?
  private var token = UUID()
  private var work: Task<Void, Never>?
  private var done: (() -> Void)?
  override init() {
    super.init()
    synth.delegate = self
  }

  func stop() {
    token = UUID()
    work?.cancel()
    done = nil
    if request != nil {
      engine.stop()
      engine.inputNode.removeTap(onBus: 0)
      request?.endAudio()
    }
    recognizer?.cancel()
    recognizer = nil
    request = nil
    utterance = nil
    synth.stopSpeaking(at: .immediate)
    player?.stop()
    player = nil
    listening = false
    playing = false
    try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
  }
  func reset() {
    stop()
    provider = "device"
    consent = false
    mode = false
    message = nil
  }
  func listen(_ change: @escaping (String) -> Void) {
    stop()
    let id = token
    message = nil
    listening = true
    work = Task {
      let allowed = await AVAudioApplication.requestRecordPermission()
      let speech = await withCheckedContinuation { continuation in
        SFSpeechRecognizer.requestAuthorization { result in
          continuation.resume(returning: result == .authorized)
        }
      }
      guard token == id else { return }
      guard allowed, speech, let service = SFSpeechRecognizer(locale: Locale(identifier: language)),
        service.isAvailable
      else {
        message = "Dictation unavailable. Check speech and microphone access or type instead."
        stop()
        return
      }
      do {
        let session = AVAudioSession.sharedInstance()
        try session.setCategory(.record, mode: .measurement)
        try session.setActive(true)
        let buffer = SFSpeechAudioBufferRecognitionRequest()
        buffer.requiresOnDeviceRecognition = service.supportsOnDeviceRecognition
        let node = engine.inputNode
        let format = node.outputFormat(forBus: 0)
        guard format.sampleRate > 0, format.channelCount > 0 else {
          throw URLError(.resourceUnavailable)
        }
        request = buffer
        Self.installTap(node, format, buffer)
        engine.prepare()
        try engine.start()
        recognizer = service.recognitionTask(with: buffer) { [weak self] result, error in
          let words = result?.bestTranscription.formattedString
          let end = result?.isFinal == true || error != nil
          Task { @MainActor in
            guard let self, self.token == id else { return }
            if let words { change(words) }
            if end { self.stop() }
          }
        }
        try await Task.sleep(for: .seconds(45))
        if token == id { stop() }
      } catch {
        if token == id {
          message = "Microphone unavailable. You can still type."
          stop()
        }
      }
    }
  }
  nonisolated private static func installTap(
    _ node: AVAudioInputNode, _ format: AVAudioFormat,
    _ request: SFSpeechAudioBufferRecognitionRequest
  ) {
    node.installTap(onBus: 0, bufferSize: 1024, format: format) { buffer, _ in
      request.append(buffer)
    }
  }

  func play(_ text: String, then: (() -> Void)? = nil) {
    stop()
    guard !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return }
    let id = token
    done = then
    playing = true
    message = nil
    work = Task {
      do {
        let session = AVAudioSession.sharedInstance()
        try session.setCategory(.playback, mode: .spokenAudio)
        try session.setActive(true)
        if provider == "device" {
          let phrase = AVSpeechUtterance(string: text)
          phrase.voice =
            AVSpeechSynthesisVoice(identifier: installed)
            ?? AVSpeechSynthesisVoice(language: language)
          phrase.rate = AVSpeechUtteranceDefaultSpeechRate * Float(speed)
          utterance = phrase
          synth.speak(phrase)
        } else {
          guard consent, available.contains(provider), let voice = Self.voices[provider] else {
            message = "Choose a device voice or allow cloud playback in Voice settings."
            stop()
            return
          }
          var excerpt = ""
          for letter in text {
            if excerpt.utf16.count + String(letter).utf16.count > 4000 { break }
            excerpt.append(letter)
          }
          if excerpt != text { message = "Partial playback. Read the full reply for all terms." }
          let audio = try await API.data(
            "speech", ["consent": true, "text": excerpt, "provider": provider, "voice": voice])
          guard id == token else { return }
          let playback = try AVAudioPlayer(data: audio)
          playback.delegate = self
          playback.enableRate = true
          playback.rate = Float(speed)
          player = playback
          if !playback.play() { throw URLError(.cannotDecodeContentData) }
        }
      } catch {
        if id == token {
          message = "Playback unavailable. Try a device voice."
          stop()
        }
      }
    }
  }
  private func finish(_ success: Bool) {
    let follow = done
    stop()
    if success && mode { follow?() }
  }
  nonisolated func speechSynthesizer(
    _ synthesizer: AVSpeechSynthesizer, didFinish phrase: AVSpeechUtterance
  ) {
    let id = ObjectIdentifier(phrase)
    Task { @MainActor in
      if let utterance, ObjectIdentifier(utterance) == id { finish(true) }
    }
  }
  nonisolated func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
    let id = ObjectIdentifier(player)
    Task { @MainActor in
      if let current = self.player, ObjectIdentifier(current) == id { finish(flag) }
    }
  }
}

struct VoiceSettings: View {
  @Environment(Desk.self) var desk
  var body: some View {
    @Bindable var voice = desk.voice
    Form {
      Section("Speak") {
        Picker("Language", selection: $voice.language) {
          Text("English").tag("en-ZA")
          Text("Afrikaans").tag("af-ZA")
          Text("isiZulu").tag("zu-ZA")
        }
        Text(
          "Dictation uses Apple speech recognition. Audio may go to Apple when local recognition is unavailable."
        )
        Toggle("Read replies and listen for one follow-up", isOn: $voice.mode)
      }
      Section("Playback") {
        Picker("Provider", selection: $voice.provider) {
          Text("On this device").tag("device")
          ForEach(voice.available, id: \.self) { key in Text(Voice.providers[key] ?? key).tag(key) }
        }.onChange(of: voice.provider) { _, _ in
          voice.stop()
          voice.consent = false
        }
        if voice.provider == "device" {
          Picker("Voice", selection: $voice.installed) {
            Text("System default").tag("")
            ForEach(AVSpeechSynthesisVoice.speechVoices(), id: \.identifier) { v in
              Text(v.name + " · " + v.language).tag(v.identifier)
            }
          }
        } else {
          Toggle(
            "Allow sending up to 4,000 characters of each reply or preview to \(Voice.providers[voice.provider] ?? "") for playback.",
            isOn: $voice.consent)
        }
        Text("Speed \(voice.speed, specifier:"%.1f")×")
        Slider(value: $voice.speed, in: 0.6...1.6, step: 0.1).accessibilityLabel("Speed")
        Button(voice.playing ? "Stop" : "Preview voice") {
          if voice.playing {
            voice.stop()
          } else {
            voice.play("Here are the terms to check before you choose.")
          }
        }.disabled(voice.provider != "device" && !voice.consent)
        if let message = voice.message { Text(message) }
      }
    }.task {
      if let result = try? await API.json("speech"), let list = result["providers"] as? [String] {
        voice.available = list.filter { Voice.voices[$0] != nil }
      }
    }
  }
}

struct NotificationSettings: View {
  @Environment(Desk.self) var desk
  @State private var denied = false
  var body: some View {
    Form {
      Text(
        "Get a reminder before a proposal expires and when a resumed comparison finishes checking. Alerts contain no quote details."
      )
      if denied { Text("Enable alerts in Settings to receive reminders.") }
      Button(desk.alertsEnabled ? "Turn off notifications" : "Turn on notifications") {
        Task {
          let center = UNUserNotificationCenter.current()
          if desk.alertsEnabled {
            center.removeAllPendingNotificationRequests()
            desk.alertsEnabled = false
          } else {
            desk.alertsEnabled =
              (try? await center.requestAuthorization(options: [.alert, .sound])) == true
            denied = !desk.alertsEnabled
          }
          UserDefaults.standard.set(desk.alertsEnabled, forKey: "alerts")
        }
      }
      Button("Maybe later") { desk.panel = nil }
    }
  }
}
