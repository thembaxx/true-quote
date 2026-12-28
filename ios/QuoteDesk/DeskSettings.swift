import SwiftUI

struct DeskSettings: View {
  @Environment(Desk.self) var desk
  @AppStorage("appearance") private var appearance = "System"

  var body: some View {
    @Bindable var store = desk
    Form {
      Section("Comparison desk") {
        Picker("Group by", selection: $store.grouped) {
          Text("Status").tag(false)
          Text("Category").tag(true)
        }.pickerStyle(.segmented)
        NavigationLink {
          VoiceSettings().navigationTitle("Voice settings")
        } label: {
          Label("Voice settings", systemImage: "waveform")
        }
        NavigationLink {
          NotificationSettings().navigationTitle("Notifications")
        } label: {
          Label("Notifications", systemImage: "bell")
        }
      }
      Section("Appearance") {
        Picker("Color scheme", selection: $appearance) {
          ForEach(["System", "Light", "Dark"], id: \.self) { Text($0) }
        }.pickerStyle(.segmented)
      }
      Section("On this device") {
        NavigationLink {
          Bookmarks().navigationTitle("Saved checks")
        } label: {
          Label("Saved checks", systemImage: "bookmark")
        }
        Text(
          "Saved checks expire after 90 days. Quotes on your compare shelf expire after 30 days."
        )
        .foregroundStyle(Color.muted)
      }
    }
  }
}
