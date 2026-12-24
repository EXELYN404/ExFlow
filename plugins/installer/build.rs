const COMMANDS: &[&str] = &["install_apk", "can_install", "open_install_settings"];

fn main() {
    tauri_plugin::Builder::new(COMMANDS).build();
}
