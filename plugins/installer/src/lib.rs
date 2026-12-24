use serde::{Deserialize, Serialize};
use tauri::{
    plugin::{Builder, PluginHandle, TauriPlugin},
    Manager, Runtime,
};

/// Kotlin class shipped in the Android app module (see android/overlay).
#[cfg(target_os = "android")]
const PLUGIN_CLASS: &str = "com.exelyn.exflow.InstallerPlugin";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InstallArgs {
    pub path: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct InstallOutcome {
    pub started: bool,
    pub needs_permission: bool,
}

impl Default for InstallOutcome {
    fn default() -> Self {
        Self {
            started: false,
            needs_permission: false,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct PermissionOutcome {
    pub allowed: bool,
}

impl Default for PermissionOutcome {
    fn default() -> Self {
        Self { allowed: false }
    }
}

pub struct Installer<R: Runtime>(PluginHandle<R>);

pub trait InstallerExt<R: Runtime> {
    fn installer(&self) -> Option<&Installer<R>>;
}

impl<R: Runtime, T: Manager<R>> InstallerExt<R> for T {
    fn installer(&self) -> Option<&Installer<R>> {
        self.try_state::<Installer<R>>().map(|state| state.inner())
    }
}

const ANDROID_ONLY: &str = "Pemasangan pembaruan hanya tersedia di aplikasi Android";

#[tauri::command]
async fn install_apk<R: Runtime>(
    app: tauri::AppHandle<R>,
    path: String,
) -> Result<InstallOutcome, String> {
    #[cfg(any(target_os = "android", target_os = "ios"))]
    {
        match app.installer() {
            Some(installer) => installer
                .0
                .run_mobile_plugin("installApk", InstallArgs { path })
                .map_err(|e| e.to_string()),
            None => Err(ANDROID_ONLY.into()),
        }
    }
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        let _ = (app, path);
        Err(ANDROID_ONLY.into())
    }
}

#[tauri::command]
async fn can_install<R: Runtime>(app: tauri::AppHandle<R>) -> Result<PermissionOutcome, String> {
    #[cfg(any(target_os = "android", target_os = "ios"))]
    {
        match app.installer() {
            Some(installer) => installer
                .0
                .run_mobile_plugin("canInstall", ())
                .map_err(|e| e.to_string()),
            None => Ok(PermissionOutcome { allowed: false }),
        }
    }
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        let _ = app;
        Ok(PermissionOutcome { allowed: false })
    }
}

#[tauri::command]
async fn open_install_settings<R: Runtime>(app: tauri::AppHandle<R>) -> Result<(), String> {
    #[cfg(any(target_os = "android", target_os = "ios"))]
    {
        match app.installer() {
            Some(installer) => installer
                .0
                .run_mobile_plugin("openInstallSettings", ())
                .map_err(|e| e.to_string()),
            None => Err(ANDROID_ONLY.into()),
        }
    }
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        let _ = app;
        Err(ANDROID_ONLY.into())
    }
}

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("installer")
        .invoke_handler(tauri::generate_handler![
            install_apk,
            can_install,
            open_install_settings
        ])
        .setup(|app, api| {
            #[cfg(target_os = "android")]
            {
                let handle = api.register_android_plugin(PLUGIN_CLASS, "InstallerPlugin")?;
                app.manage(Installer(handle));
            }
            #[cfg(not(target_os = "android"))]
            {
                let _ = (&app, &api);
            }
            Ok(())
        })
        .build()
}
