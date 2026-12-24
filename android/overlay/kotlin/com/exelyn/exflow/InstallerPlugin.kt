package com.exelyn.exflow

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import java.io.File

@InvokeArg
class InstallArgs {
  var path: String = ""
}

/**
 * Opens the system package installer for an APK that ExFlow downloaded itself.
 * Same signing key means Android replaces the running app in place, keeping data.
 */
@TauriPlugin
class InstallerPlugin(private val activity: Activity) : Plugin(activity) {
  @Command
  fun installApk(invoke: Invoke) {
    val args = invoke.parseArgs(InstallArgs::class.java)
    val file = File(args.path)
    if (!file.exists() || file.length() == 0L) {
      invoke.reject("Berkas pembaruan tidak ditemukan")
      return
    }
    if (!canInstallPackages()) {
      openUnknownSources()
      val result = JSObject()
      result.put("started", false)
      result.put("needsPermission", true)
      invoke.resolve(result)
      return
    }
    try {
      val uri = FileProvider.getUriForFile(activity, authority(), file)
      val intent = Intent(Intent.ACTION_VIEW)
      intent.setDataAndType(uri, "application/vnd.android.package-archive")
      intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      activity.startActivity(intent)
      val result = JSObject()
      result.put("started", true)
      result.put("needsPermission", false)
      invoke.resolve(result)
    } catch (error: Exception) {
      invoke.reject(error.message ?: "Gagal membuka pemasang paket")
    }
  }

  @Command
  fun canInstall(invoke: Invoke) {
    val result = JSObject()
    result.put("allowed", canInstallPackages())
    invoke.resolve(result)
  }

  @Command
  fun openInstallSettings(invoke: Invoke) {
    openUnknownSources()
    invoke.resolve()
  }

  private fun authority(): String = activity.packageName + ".exflow.fileprovider"

  private fun canInstallPackages(): Boolean =
    Build.VERSION.SDK_INT < Build.VERSION_CODES.O || activity.packageManager.canRequestPackageInstalls()

  private fun openUnknownSources() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val intent = Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + activity.packageName))
    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    activity.startActivity(intent)
  }
}
