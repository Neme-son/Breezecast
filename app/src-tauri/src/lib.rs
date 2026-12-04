// BreezeCast desktop shell. The UI is the same Svelte app as the web build;
// Rust adds what a browser can't do well: output windows placed on the right monitor.
mod ipcam;
mod recording;
mod streaming;

use serde::Serialize;
use tauri::{AppHandle, Manager, Monitor, PhysicalPosition, WebviewUrl, WebviewWindowBuilder};

/// Only these windows can be opened from the UI (labels double as page names).
const OUTPUTS: [&str; 2] = ["projector", "stage"];

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Screen {
    label: String,
    is_primary: bool,
    width: u32,
    height: u32,
}

fn is_primary(app: &AppHandle, m: &Monitor) -> bool {
    app.primary_monitor().ok().flatten().map(|p| p.position() == m.position()).unwrap_or(false)
}

#[tauri::command]
fn list_screens(app: AppHandle) -> Result<Vec<Screen>, String> {
    let ms = app.available_monitors().map_err(|e| e.to_string())?;
    Ok(ms.iter().enumerate().map(|(i, m)| Screen {
        label: m.name().cloned().unwrap_or_else(|| format!("Screen {}", i + 1)),
        is_primary: is_primary(&app, m),
        width: m.size().width,
        height: m.size().height,
    }).collect())
}

/// Opens (or focuses) the projector / stage window: borderless and full screen on the
/// first non-primary monitor, or a normal window when there is only one screen.
/// Async on purpose: creating a window in a sync command can deadlock on Windows.
#[tauri::command]
async fn open_output(app: AppHandle, kind: String) -> Result<(), String> {
    if !OUTPUTS.contains(&kind.as_str()) {
        return Err("unknown window".into());
    }
    if let Some(w) = app.get_webview_window(&kind) {
        return w.set_focus().map_err(|e| e.to_string());
    }
    let title = if kind == "projector" { "BreezeCast Projector" } else { "BreezeCast Stage" };
    let w = WebviewWindowBuilder::new(&app, &kind, WebviewUrl::App(format!("{kind}.html").into()))
        .title(title)
        .inner_size(960.0, 540.0)
        .visible(false)
        .build()
        .map_err(|e| e.to_string())?;
    let second = app.available_monitors().map_err(|e| e.to_string())?
        .into_iter().find(|m| !is_primary(&app, m));
    if let Some(m) = second {
        // Physical position avoids mixing DPI scales between the laptop screen and the projector.
        let p = m.position();
        w.set_position(PhysicalPosition::new(p.x, p.y)).map_err(|e| e.to_string())?;
        w.set_decorations(false).map_err(|e| e.to_string())?;
        w.set_fullscreen(true).map_err(|e| e.to_string())?;
    }
    w.show().map_err(|e| e.to_string())
}

#[tauri::command]
fn output_open(app: AppHandle, kind: String) -> bool {
    app.get_webview_window(&kind).is_some()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // A second BreezeCast would fight the first over the projector: focus the running one instead.
        // Must be the first plugin registered.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.unminimize();
                let _ = w.set_focus();
            }
        }))
        .manage(recording::Recorder::default())
        .manage(streaming::Streamer::default())
        .invoke_handler(tauri::generate_handler![
            list_screens, open_output, output_open,
            recording::rec_start, recording::rec_chunk, recording::rec_stop, recording::open_recording,
            streaming::stream_start, streaming::stream_chunk, streaming::stream_stop,
            ipcam::ipcam_start, ipcam::ipcam_frame, ipcam::ipcam_stop
        ])
        .run(tauri::generate_context!())
        .expect("error while running BreezeCast");
}
