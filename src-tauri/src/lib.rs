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
async fn lyn_request(method: String, path: String, body: Option<String>) -> Result<String, String> {
    let client = reqwest::Client::new();
    let url = format!("{}{}", engine_url(), path);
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

/// Starts the Lyn binary shipped as a Tauri sidecar.
#[tauri::command]
fn start_engine(app: AppHandle, state: State<'_, EngineState>) -> Result<String, String> {
    if engine_up() {
        return Ok("already-running".into());
    }
    let data_dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&data_dir).map_err(|e| e.to_string())?;
    // Keys live in <data_dir>/.exflow/config.json; keep the folder owner-only.
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = std::fs::set_permissions(&data_dir, std::fs::Permissions::from_mode(0o700));
    }

    let sidecar = app
        .shell()
        .sidecar("exflow-server")
        .map_err(|e| format!("sidecar missing: {e}"))?
        .current_dir(data_dir);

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
    Ok("spawned".into())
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

/// Downloads the update APK into the app cache so the system installer can read it.
#[tauri::command]
async fn download_update(app: AppHandle, url: String, name: String) -> Result<String, String> {
    use futures_util::StreamExt;
    use tauri::Emitter;

    let safe: String = name
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' || c == '.' { c } else { '-' })
        .collect();
    let file_name = if safe.ends_with(".apk") { safe } else { format!("{safe}.apk") };
    let dir = app.path().app_cache_dir().map_err(|e| e.to_string())?.join("updates");
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let path = dir.join(file_name);

    let client = reqwest::Client::builder()
        .user_agent("ExFlow-Updater")
        .build()
        .map_err(|e| e.to_string())?;
    let res = client.get(&url).send().await.map_err(|e| e.to_string())?;
    if !res.status().is_success() {
        return Err(format!("Unduhan ditolak server (HTTP {})", res.status()));
    }
    let total = res.content_length().unwrap_or(0);
    let mut file = std::fs::File::create(&path).map_err(|e| e.to_string())?;
    let mut received: u64 = 0;
    let mut stream = res.bytes_stream();
    while let Some(chunk) = stream.next().await {
        let chunk = chunk.map_err(|e| e.to_string())?;
        file.write_all(&chunk).map_err(|e| e.to_string())?;
        received += chunk.len() as u64;
        let _ = app.emit(
            "update:progress",
            serde_json::json!({ "received": received, "total": total }),
        );
    }
    Ok(path.to_string_lossy().to_string())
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
        })
        .invoke_handler(tauri::generate_handler![
            lyn_request,
            engine_ready,
            start_engine,
            save_export,
            download_update,
            app_version
        ])
        .setup(|app| {
            if engine_up() {
                return Ok(());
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
