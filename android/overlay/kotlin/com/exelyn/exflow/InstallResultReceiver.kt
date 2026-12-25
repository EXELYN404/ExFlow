package com.exelyn.exflow

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller

/**
 * PackageInstaller reports back through a PendingIntent. Only the "confirm with
 * the user" status needs an action here; success and failure are shown by the
 * system itself.
 */
class InstallResultReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)
    if (status != PackageInstaller.STATUS_PENDING_USER_ACTION) return
    @Suppress("DEPRECATION")
    val confirm = intent.getParcelableExtra(Intent.EXTRA_INTENT) as? Intent ?: return
    confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    context.startActivity(confirm)
  }
}
