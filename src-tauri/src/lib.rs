use std::io::Write;
use std::net::{SocketAddr, TcpStream};
use std::sync::Mutex;
use std::time::Duration;

use tauri::{AppHandle, Manager, State};
use tauri_plugin_shell::process::CommandChild;
use tauri_plugin_shell::ShellExt;

const ENGINE_PORT: u16 = 12001;

struct EngineState {
    child: Mutex<Option<CommandChild>>,
    public_url: Mutex<Option<String>>,
}

#[derive(Default)]
struct TunnelState {
    child: Mutex<Option<CommandChild>>,
    url: Mutex<Option<String>>,
}

fn engine_url() -> String {
    std::env::var("EXFLOW_ENGINE_URL").unwrap_or_else(|_| format!("http://127.0.0.1:{ENGINE_PORT}"))
}

fn engine_up() -> bool {
    let addr: SocketAddr = ([127, 0, 0, 1], ENGINE_PORT).into();
    TcpStream::connect_timeout(&addr, Duration::from_millis(250)).is_ok()
}

/// Forwards UI calls to the Lyn sidecar. The WebView never opens a socket.
#[tauri::command]
async fn lyn_request(
    method: String,
    path: String,
    body: Option<String>,
    base: Option<String>,
) -> Result<String, String> {
    let client = reqwest::Client::new();
    let origin = match base.as_deref().map(str::trim).filter(|b| !b.is_empty()) {
        Some(host) => host.trim_end_matches('/').to_string(),
        None => engine_url(),
    };
    let url = format!("{}{}", origin, path);
    let mut req = match method.as_str() {
        "POST" => client.post(&url),
        "PUT" => client.put(&url),
        "DELETE" => client.delete(&url),
        _ => client.get(&url),
    };
    if let Some(payload) = body {
        req = req.header("content-type", "application/json").body(payload);
    }
    let res = req.send().await.map_err(|e| e.to_string())?;
    res.text().await.map_err(|e| e.to_string())
}

#[tauri::command]
fn engine_ready() -> bool {
    engine_up()
}

/// Android ships the engine as a jniLib, which the installer extracts into the
/// app's native library directory. Tauri resolves sidecars relative to the
/// process binary, so look the engine up next to the loaded app library instead.
#[cfg(target_os = "android")]
fn android_engine_path() -> Option<std::path::PathBuf> {
    let maps = std::fs::read_to_string("/proc/self/maps").ok()?;
    for line in maps.lines() {
        let path = line.split_whitespace().last()?;
        if !path.ends_with("/libexflow_lib.so") {
            continue;
        }
        let engine = std::path::Path::new(path).parent()?.join("libexflow-server.so");
        if engine.exists() {
            return Some(engine);
        }
    }
    None
}

/// Mozilla root bundle. libcurl trusts only the file compiled into it, and
/// Android has no system store, so the engine is built with this path.
const CA_BUNDLE: &str = include_str!("../cacert.pem");

fn write_ca_bundle(path: &std::path::Path) {
    if let Some(parent) = path.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    let current = std::fs::metadata(path).map(|meta| meta.len() as usize).unwrap_or(0);
    if current != CA_BUNDLE.len() {
        let _ = std::fs::write(path, CA_BUNDLE);
    }
}

#[cfg(target_os = "android")]
fn engine_ca_bundle(app: &AppHandle) -> std::path::PathBuf {
    let id = app.config().identifier.clone();
    std::path::Path::new("/data/data").join(&id).join("files").join(&id).join("cacert.pem")
}

fn ensure_ca_bundle(_app: &AppHandle, data_dir: &std::path::Path) -> std::path::PathBuf {
    let local = data_dir.join("cacert.pem");
    write_ca_bundle(&local);
    #[cfg(target_os = "android")]
    {
        let baked = engine_ca_bundle(_app);
        write_ca_bundle(&baked);
        return baked;
    }
    #[cfg(not(target_os = "android"))]
    local
}

fn spawn_engine(app: &AppHandle, state: &EngineState, public_url: Option<String>) -> Result<(), String> {
    if engine_up() {
        return Ok(());
    }
    let data_dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&data_dir).map_err(|e| e.to_string())?;
    // Keys live in <data_dir>/.exflow/config.json; keep the folder owner-only.
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = std::fs::set_permissions(&data_dir, std::fs::Permissions::from_mode(0o700));
    }

    #[cfg(target_os = "android")]
    let engine = match android_engine_path() {
        Some(path) => app.shell().command(path),
        None => app
            .shell()
            .sidecar("exflow-server")
            .map_err(|e| format!("sidecar missing: {e}"))?,
    };
    #[cfg(not(target_os = "android"))]
    let engine = app
        .shell()
        .sidecar("exflow-server")
        .map_err(|e| format!("sidecar missing: {e}"))?;

    let sidecar = engine.current_dir(&data_dir);

    let ca = ensure_ca_bundle(app, &data_dir);
    println!("engine ca bundle: {} ({} bytes)", ca.display(), CA_BUNDLE.len());
    let sidecar = sidecar.env("HOME", data_dir.to_string_lossy().to_string());
    #[cfg(target_os = "android")]
    let sidecar = match option_env!("VITE_LICENSE_SERVER_URL") {
        Some(url) if !url.trim().is_empty() => sidecar.env("EXFLOW_LICENSE_SERVER_URL", url),
        _ => sidecar,
    };
    let sidecar = match public_url {
        Some(url) if !url.is_empty() => sidecar.env("EXFLOW_PUBLIC_URL", url),
        _ => sidecar,
    };
    let (mut events, child) = sidecar.spawn().map_err(|e| e.to_string())?;
    tauri::async_runtime::spawn(async move {
        use tauri_plugin_shell::process::CommandEvent;
        while let Some(event) = events.recv().await {
            match event {
                CommandEvent::Stdout(line) => println!("lyn: {}", String::from_utf8_lossy(&line)),
                CommandEvent::Stderr(line) => eprintln!("lyn: {}", String::from_utf8_lossy(&line)),
                CommandEvent::Terminated(payload) => {
                    eprintln!("lyn engine exited: {:?}", payload.code);
                    break;
                }
                _ => {}
            }
        }
    });
    *state.child.lock().unwrap() = Some(child);
    Ok(())
}

/// Starts the Lyn binary shipped as a Tauri sidecar.
#[tauri::command]
fn start_engine(app: AppHandle, state: State<'_, EngineState>) -> Result<String, String> {
    let url = state.public_url.lock().unwrap().clone();
    spawn_engine(&app, &state, url)?;
    Ok("spawned".into())
}

fn copy_dir(from: &std::path::Path, to: &std::path::Path) -> Result<(), String> {
    std::fs::create_dir_all(to).map_err(|e| e.to_string())?;
    for entry in std::fs::read_dir(from).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let target = to.join(entry.file_name());
        if entry.path().is_dir() {
            copy_dir(&entry.path(), &target)?;
        } else {
            std::fs::copy(entry.path(), &target).map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

/// Copies the bundled web UI into app data so the engine can serve /app/ to
/// members that open the room from another device.
fn ensure_ui_assets(app: &AppHandle) -> Result<std::path::PathBuf, String> {
    let data_dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    let target = data_dir.join("dist");
    let stamp = target.join("index.html");
    if stamp.exists() {
        return Ok(target);
    }
    let resources = app.path().resource_dir().map_err(|e| e.to_string())?;
    let source = resources.join("dist");
    if !source.exists() {
        return Err("bundel UI (dist) tidak ditemukan di resource aplikasi".into());
    }
    copy_dir(&source, &target)?;
    Ok(target)
}

/// Copies the bundled skill library into app data so the engine can read it
/// with `read_skill` for every agent. Re-copies when the bundled version moves.
fn ensure_skill_assets(app: &AppHandle) -> Result<std::path::PathBuf, String> {
    let data_dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    let target = data_dir.join("skills");
    let resources = app.path().resource_dir().map_err(|e| e.to_string())?;
    let source = resources.join("skills");
    if !source.exists() {
        return Ok(target);
    }
    let bundled = std::fs::read_to_string(source.join("VERSION")).unwrap_or_default();
    let installed = std::fs::read_to_string(target.join("VERSION")).unwrap_or_default();
    if !bundled.is_empty() && bundled == installed {
        return Ok(target);
    }
    copy_dir(&source, &target)?;
    Ok(target)
}

/// Opens a Cloudflare quick tunnel for host mode and returns the public URL.
fn cloudflared_url() -> &'static str {
    if cfg!(windows) {
        "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe"
    } else if cfg!(target_arch = "aarch64") {
        "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-arm64"
    } else {
        "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64"
    }
}

fn download_cloudflared(app: &AppHandle) -> Result<std::path::PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?.join("bin");
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let path = dir.join(if cfg!(windows) { "cloudflared.exe" } else { "cloudflared" });
    if path.exists() {
        return Ok(path);
    }
    let bytes = tauri::async_runtime::block_on(async {
        let res = reqwest::get(cloudflared_url()).await.map_err(|e| e.to_string())?;
        if !res.status().is_success() {
            return Err(format!("Unduhan cloudflared gagal ({})", res.status()));
        }
        res.bytes().await.map(|b| b.to_vec()).map_err(|e| e.to_string())
    })?;
    std::fs::write(&path, bytes).map_err(|e| e.to_string())?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = std::fs::set_permissions(&path, std::fs::Permissions::from_mode(0o755));
    }
    Ok(path)
}

/// IPv4 address other devices on the same network can use to reach the engine.
#[tauri::command]
fn lan_address() -> Option<String> {
    use std::net::UdpSocket;
    let socket = UdpSocket::bind("0.0.0.0:0").ok()?;
    socket.connect("8.8.8.8:80").ok()?;
    let ip = socket.local_addr().ok()?.ip();
    if ip.is_loopback() || ip.is_unspecified() {
        return None;
    }
    Some(ip.to_string())
}

#[tauri::command]
fn host_mode_start(
    app: AppHandle,
    state: State<'_, EngineState>,
    tunnel: State<'_, TunnelState>,
) -> Result<String, String> {
    ensure_ui_assets(&app)?;
    if let Some(url) = tunnel.url.lock().unwrap().clone() {
        return Ok(url);
    }
    let resources = app.path().resource_dir().map_err(|e| e.to_string())?;
    let bin = if cfg!(windows) {
        resources.join("cloudflared.exe")
    } else {
        resources.join("cloudflared")
    };
    // Bundled binary first; otherwise fetch cloudflared once into app data so a
    // side-loaded APK can still open a public tunnel.
    let bin = if bin.exists() { bin } else { download_cloudflared(&app)? };
    let (mut events, child) = app
        .shell()
        .command(bin.to_string_lossy().to_string())
        .args(["tunnel", "--url", "http://127.0.0.1:12001", "--no-autoupdate"])
        .spawn()
        .map_err(|e| e.to_string())?;
    *tunnel.child.lock().unwrap() = Some(child);

    let (tx, rx) = std::sync::mpsc::channel::<String>();
    tauri::async_runtime::spawn(async move {
        use tauri_plugin_shell::process::CommandEvent;
        while let Some(event) = events.recv().await {
            if let CommandEvent::Stderr(line) = event {
                let text = String::from_utf8_lossy(&line).to_string();
                if let Some(index) = text.find("https://") {
                    let url: String = text[index..]
                        .split_whitespace()
                        .next()
                        .unwrap_or("")
                        .to_string();
                    if url.contains("trycloudflare.com") {
                        let _ = tx.send(url);
                        break;
                    }
                }
            }
        }
    });

    let url = rx
        .recv_timeout(std::time::Duration::from_secs(30))
        .map_err(|_| "Tunnel tidak memberikan URL dalam 30 detik".to_string())?;
    *tunnel.url.lock().unwrap() = Some(url.clone());

    // The engine reads EXFLOW_PUBLIC_URL at start, so restart it with the URL.
    if let Some(child) = state.child.lock().unwrap().take() {
        let _ = child.kill();
    }
    for _ in 0..40 {
        if !engine_up() {
            break;
        }
        std::thread::sleep(std::time::Duration::from_millis(150));
    }
    spawn_engine(&app, &state, Some(url.clone()))?;
    Ok(url)
}

#[tauri::command]
fn host_mode_stop(tunnel: State<'_, TunnelState>) -> Result<bool, String> {
    if let Some(child) = tunnel.child.lock().unwrap().take() {
        let _ = child.kill();
    }
    *tunnel.url.lock().unwrap() = None;
    Ok(true)
}

/// Writes an exported project ZIP next to the app data directory.
#[tauri::command]
fn save_export(app: AppHandle, name: String, bytes: Vec<u8>) -> Result<String, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?.join("exports");
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let safe: String = name
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' || c == '.' { c } else { '-' })
        .collect();
    let path = dir.join(if safe.ends_with(".zip") { safe } else { format!("{safe}.zip") });
    let mut file = std::fs::File::create(&path).map_err(|e| e.to_string())?;
    file.write_all(&bytes).map_err(|e| e.to_string())?;
    Ok(path.to_string_lossy().to_string())
}

/// Writes a rendered certificate PNG into the public Pictures folder so it shows
/// up in the phone gallery, falling back to Downloads and then app data.
#[tauri::command]
fn save_certificate_png(app: AppHandle, name: String, bytes: Vec<u8>) -> Result<String, String> {
    let safe: String = name
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' || c == '.' { c } else { '-' })
        .collect();
    let file_name = if safe.ends_with(".png") { safe } else { format!("{safe}.png") };

    let mut candidates: Vec<std::path::PathBuf> = Vec::new();
    if let Ok(dir) = app.path().picture_dir() {
        candidates.push(dir.join("ExFlow"));
    }
    if let Ok(dir) = app.path().download_dir() {
        candidates.push(dir.join("ExFlow"));
    }
    if let Ok(dir) = app.path().app_data_dir() {
        candidates.push(dir.join("certificates"));
    }

    let mut last_error = String::from("Tidak ada folder yang bisa ditulis");
    for dir in candidates {
        if std::fs::create_dir_all(&dir).is_err() {
            continue;
        }
        let path = dir.join(&file_name);
        match std::fs::File::create(&path) {
            Ok(mut file) => match file.write_all(&bytes) {
                Ok(()) => return Ok(path.to_string_lossy().to_string()),
                Err(err) => last_error = err.to_string(),
            },
            Err(err) => last_error = err.to_string(),
        }
    }
    Err(last_error)
}

/// Saves a generated document into Downloads/ExFlow so the user finds it in Files.
#[tauri::command]
fn save_document_file(app: AppHandle, filename: String, base64_data: String, mime_type: String) -> Result<String, String> {
    use base64::Engine;
    let safe: String = filename
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' || c == '.' { c } else { '-' })
        .collect();
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(base64_data.split(',').last().unwrap_or("").trim())
        .map_err(|e| e.to_string())?;
    let mut dirs: Vec<std::path::PathBuf> = Vec::new();
    if let Ok(dir) = app.path().download_dir() {
        dirs.push(dir.join("ExFlow"));
    }
    if let Ok(dir) = app.path().app_data_dir() {
        dirs.push(dir.join("documents"));
    }
    let _ = mime_type;
    for dir in dirs {
        if std::fs::create_dir_all(&dir).is_err() {
            continue;
        }
        let path = dir.join(&safe);
        if std::fs::write(&path, &bytes).is_ok() {
            return Ok(path.to_string_lossy().to_string());
        }
    }
    Err("Gagal menyimpan dokumen".into())
}

/// Rejects a download that is not a whole APK. A truncated transfer or an HTML
/// error page from the CDN both reach the installer as "Tidak dikenal" /
/// "Terjadi masalah saat mengurai paket", so fail here with a usable message.
fn verify_apk(path: &std::path::Path) -> Result<(), String> {
    let bytes = std::fs::read(path).map_err(|e| e.to_string())?;
    if bytes.len() < 4096 {
        return Err("Berkas pembaruan kosong. Coba lagi.".into());
    }
    if &bytes[..4] != b"PK\x03\x04" {
        return Err("Server mengirim berkas yang bukan APK. Coba lagi atau unduh manual.".into());
    }
    let end = bytes.len();
    let mut eocd = None;
    for i in (end.saturating_sub(66_000)..end.saturating_sub(21)).rev() {
        if &bytes[i..i + 4] == b"PK\x05\x06" {
            eocd = Some(i);
            break;
        }
    }
    let eocd = eocd.ok_or_else(|| "APK tidak lengkap: indeks ZIP hilang. Coba lagi.".to_string())?;
    let dir_size = u32::from_le_bytes(bytes[eocd + 12..eocd + 16].try_into().unwrap()) as usize;
    let dir_offset = u32::from_le_bytes(bytes[eocd + 16..eocd + 20].try_into().unwrap()) as usize;
    if dir_offset.saturating_add(dir_size) > end {
        return Err("Unduhan terputus di tengah jalan. Coba lagi.".into());
    }
    if !bytes.windows(19).any(|w| w == b"AndroidManifest.xml") {
        return Err("APK tidak memuat manifest aplikasi. Coba lagi atau unduh manual.".into());
    }
    Ok(())
}

async fn fetch_apk(
    app: &AppHandle,
    url: &str,
    path: &std::path::Path,
    expected: u64,
) -> Result<(), String> {
    use futures_util::StreamExt;
    use tauri::Emitter;

    let client = reqwest::Client::builder()
        .user_agent("ExFlow-Updater")
        .build()
        .map_err(|e| e.to_string())?;
    let res = client.get(url).send().await.map_err(|e| e.to_string())?;
    if !res.status().is_success() {
        return Err(format!("Unduhan ditolak server (HTTP {})", res.status()));
    }
    let total = res.content_length().unwrap_or(0);
    let mut file = std::fs::File::create(path).map_err(|e| e.to_string())?;
    let mut received: u64 = 0;
    let mut stream = res.bytes_stream();
    while let Some(chunk) = stream.next().await {
        let chunk = chunk.map_err(|e| e.to_string())?;
        file.write_all(&chunk).map_err(|e| e.to_string())?;
        received += chunk.len() as u64;
        let _ = app.emit(
            "update:progress",
            serde_json::json!({ "received": received, "total": if total > 0 { total } else { expected } }),
        );
    }
    file.flush().map_err(|e| e.to_string())?;
    drop(file);

    let want = if total > 0 { total } else { expected };
    if want > 0 && received != want {
        return Err(format!(
            "Unduhan tidak lengkap ({:.1} dari {:.1} MB). Coba lagi.",
            received as f64 / 1_048_576.0,
            want as f64 / 1_048_576.0
        ));
    }
    verify_apk(path)
}

/// Stops the engine and tunnel before Android replaces the APK. A running
/// sidecar can keep the old native library mapped, which makes PackageInstaller
/// sit at "Memasang..." forever on some devices.
#[tauri::command]
fn prepare_update(state: State<'_, EngineState>, tunnel: State<'_, TunnelState>) -> Result<(), String> {
    if let Some(child) = state.child.lock().unwrap().take() {
        let _ = child.kill();
    }
    if let Some(child) = tunnel.child.lock().unwrap().take() {
        let _ = child.kill();
    }
    for _ in 0..30 {
        if !engine_up() {
            break;
        }
        std::thread::sleep(Duration::from_millis(100));
    }
    Ok(())
}

/// Downloads the update APK into the app cache so the system installer can read it.
/// Retries once, because a single dropped chunk used to surface as an
/// unparseable package on the phone.
#[tauri::command]
async fn download_update(
    app: AppHandle,
    url: String,
    name: String,
    expected: Option<u64>,
) -> Result<String, String> {
    let safe: String = name
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' || c == '.' { c } else { '-' })
        .collect();
    let file_name = if safe.ends_with(".apk") { safe } else { format!("{safe}.apk") };
    let dir = app.path().app_cache_dir().map_err(|e| e.to_string())?.join("updates");
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let path = dir.join(file_name);
    let expected = expected.unwrap_or(0);

    let mut last = String::from("Unduhan gagal");
    for _ in 0..2 {
        match fetch_apk(&app, &url, &path, expected).await {
            Ok(()) => return Ok(path.to_string_lossy().to_string()),
            Err(err) => {
                last = err;
                let _ = std::fs::remove_file(&path);
            }
        }
    }
    Err(last)
}

#[tauri::command]
fn app_version(app: AppHandle) -> String {
    app.package_info().version.to_string()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_installer::init())
        .manage(EngineState {
            child: Mutex::new(None),
            public_url: Mutex::new(None),
        })
        .manage(TunnelState::default())
        .invoke_handler(tauri::generate_handler![
            lyn_request,
            lan_address,
            engine_ready,
            start_engine,
            host_mode_start,
            host_mode_stop,
            save_export,
            save_certificate_png,
            save_document_file,
            prepare_update,
            download_update,
            app_version
        ])
        .setup(|app| {
            if engine_up() {
                return Ok(());
            }
            if let Err(err) = ensure_skill_assets(app.handle()) {
                eprintln!("ExFlow skills not installed: {err}");
            }
            let state = app.state::<EngineState>();
            if let Err(err) = start_engine(app.handle().clone(), state) {
                eprintln!("ExFlow engine not started: {err}");
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running ExFlow");
}
