# Host mode

A room lives on one engine. That engine is the host: it owns the project
folder, the agent runs, the file locks, and the UI that members open.

## Local (LAN / hotspot)

1. Start the engine on the host device. It listens on `EXFLOW_PORT` (12001).
2. Create a room in **Ruang → Buat room → LAN / Hotspot**.
3. Members on the same network open `http://<host-lan-ip>:12001/app/index.html`
   and join with the invite code.

## Remote (public tunnel)

The engine cannot open a tunnel by itself: it does not spawn processes. Point
`EXFLOW_PUBLIC_URL` at a tunnel that forwards to the engine port, then restart.

```bash
cloudflared tunnel --url http://127.0.0.1:12001 --no-autoupdate
# copy the https://<name>.trycloudflare.com URL
EXFLOW_PUBLIC_URL=https://<name>.trycloudflare.com ./build/exflow-server
```

The room screen then shows **Salin tautan publik** with
`<public-url>/app/index.html`. Members open that link from any network, enter a
display name, and join with the invite code.

Quick tunnels are anonymous and temporary: the URL changes every restart and
traffic passes through Cloudflare. Use a named tunnel or a paid plan for
anything long-lived.

## Inside the APK

`src-tauri` should spawn the tunnel and pass the URL to the engine:

1. Ship or download `cloudflared` for the target ABI.
2. On room creation with `mode = tunnel`, run
   `cloudflared tunnel --url http://127.0.0.1:12001` and parse
   `https://*.trycloudflare.com` from stderr.
3. Restart the engine with `EXFLOW_PUBLIC_URL` set, or add an engine endpoint
   that stores the URL at runtime (next step).
4. Kill the tunnel when the room closes.

The engine also needs `dist/` on disk to serve `/app/`. In the APK the assets
live inside the bundle, so the host must copy them to the app data directory on
first launch.
