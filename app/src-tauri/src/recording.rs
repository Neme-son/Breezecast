// Native recording: the webview encodes (hardware H.264 + AAC via MediaRecorder) and sends
// one-second chunks here; FFmpeg remuxes them into a fragmented MP4 in Videos\BreezeCast.
// Fragmented = every second is already playable, so a crash or power cut loses almost nothing.
use serde::Serialize;
use std::ffi::OsString;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::Mutex;
use tauri::ipc::{InvokeBody, Request};
use tauri::{AppHandle, Manager, State};

struct Session { child: Child, stdin: Option<ChildStdin>, path: PathBuf }

#[derive(Default)]
pub struct Recorder(Mutex<Option<Session>>);

#[derive(Serialize)]
pub struct Saved { path: String, size: u64 }

/// File names come from the UI: allow only a plain "name.mp4", nothing that could leave the folder.
fn safe_name(name: &str) -> bool {
    name.len() <= 80
        && name.ends_with(".mp4")
        && !name.starts_with('.')
        && name.chars().all(|c| c.is_ascii_alphanumeric() || "-_.".contains(c))
}

/// FFmpeg arguments. `copy` = the input is already H.264/AAC MP4, so only remux (almost no CPU).
/// Otherwise (WebM from an older WebView) encode with Windows' Media Foundation H.264 encoder,
/// which uses the GPU when there is one and is fine to ship in an LGPL build.
fn ffmpeg_args(copy: bool, out: &Path) -> Vec<OsString> {
    let mut a: Vec<OsString> = ["-hide_banner", "-loglevel", "error", "-i", "pipe:0", "-map", "0:v?", "-map", "0:a?"]
        .iter().map(OsString::from).collect();
    let codecs: &[&str] = if copy { &["-c", "copy"] } else { &["-c:v", "h264_mf", "-b:v", "6M", "-c:a", "aac", "-b:a", "160k"] };
    a.extend(codecs.iter().map(OsString::from));
    a.extend(["-movflags", "+frag_keyframe+empty_moov+default_base_moof", "-y"].iter().map(OsString::from));
    a.push(out.as_os_str().to_owned());
    a
}

fn folder(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app.path().video_dir().map_err(|e| e.to_string())?.join("BreezeCast"))
}

/// Tauri places the bundled FFmpeg next to BreezeCast.exe.
fn ffmpeg() -> Result<PathBuf, String> {
    let p = std::env::current_exe().map_err(|e| e.to_string())?.with_file_name("ffmpeg.exe");
    if p.exists() { Ok(p) } else { Err("FFmpeg is missing. Reinstall BreezeCast.".into()) }
}

/// Starts FFmpeg reading from a pipe (shared by recording and streaming).
pub(crate) fn spawn_ffmpeg(args: Vec<OsString>) -> Result<(Child, Option<ChildStdin>), String> {
    let mut cmd = Command::new(ffmpeg()?);
    cmd.args(args).stdin(Stdio::piped()).stdout(Stdio::null()).stderr(Stdio::piped());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW: no console flashing up during the service
    }
    let mut child = cmd.spawn().map_err(|e| format!("Could not start FFmpeg: {e}"))?;
    let stdin = child.stdin.take();
    Ok((child, stdin))
}

/// Closes FFmpeg's input and waits for it; Err holds FFmpeg's last error line.
pub(crate) fn finish(mut child: Child, stdin: Option<ChildStdin>) -> Result<(), String> {
    drop(stdin);
    let status = child.wait().map_err(|e| e.to_string())?;
    if status.success() { return Ok(()); }
    let mut err = String::new();
    if let Some(mut e) = child.stderr.take() { let _ = e.read_to_string(&mut err); }
    Err(err.lines().last().unwrap_or("unknown error").to_string())
}

#[tauri::command]
pub async fn rec_start(app: AppHandle, state: State<'_, Recorder>, name: String, copy: bool) -> Result<String, String> {
    if !safe_name(&name) { return Err("bad file name".into()); }
    let mut s = state.0.lock().map_err(|_| "recorder lock poisoned")?;
    if s.is_some() { return Err("Already recording.".into()); }
    let dir = folder(&app)?;
    std::fs::create_dir_all(&dir).map_err(|e| format!("Could not create {}: {e}", dir.display()))?;
    // Never overwrite an earlier recording made in the same minute.
    let mut path = dir.join(&name);
    let stem = name.trim_end_matches(".mp4");
    let mut n = 2;
    while path.exists() { path = dir.join(format!("{stem}-{n}.mp4")); n += 1; }

    let (child, stdin) = spawn_ffmpeg(ffmpeg_args(copy, &path))?;
    *s = Some(Session { child, stdin, path: path.clone() });
    Ok(path.display().to_string())
}

/// One encoded chunk, sent as raw bytes (no JSON) to keep a 2-hour service cheap.
#[tauri::command]
pub async fn rec_chunk(state: State<'_, Recorder>, request: Request<'_>) -> Result<(), String> {
    let InvokeBody::Raw(bytes) = request.body() else { return Err("expected raw bytes".into()) };
    let mut s = state.0.lock().map_err(|_| "recorder lock poisoned")?;
    let sess = s.as_mut().ok_or("Not recording.")?;
    let pipe = sess.stdin.as_mut().ok_or("Not recording.")?;
    pipe.write_all(bytes).map_err(|e| format!("FFmpeg stopped writing the file: {e}"))
}

/// Closes FFmpeg's input so it finishes the file, then reports where it is.
#[tauri::command]
pub async fn rec_stop(state: State<'_, Recorder>) -> Result<Saved, String> {
    let sess = state.0.lock().map_err(|_| "recorder lock poisoned")?.take().ok_or("Not recording.")?;
    let Session { child, stdin, path } = sess;
    let done = finish(child, stdin);
    let size = std::fs::metadata(&path).map(|m| m.len()).unwrap_or(0);
    // A fragmented MP4 is still playable up to a failure, so say where it is.
    if let Err(last) = done {
        return Err(if size > 0 { format!("{last}. What was recorded is in {}", path.display()) } else { last });
    }
    Ok(Saved { path: path.display().to_string(), size })
}

/// Opens a recording in the default video player. Only files in Videos\BreezeCast.
#[tauri::command]
pub fn open_recording(app: AppHandle, path: String) -> Result<(), String> {
    let p = PathBuf::from(&path).canonicalize().map_err(|_| "The file was moved or deleted.")?;
    let dir = folder(&app)?.canonicalize().map_err(|e| e.to_string())?;
    if !p.starts_with(&dir) || p.extension().and_then(|e| e.to_str()) != Some("mp4") {
        return Err("Not a BreezeCast recording.".into());
    }
    Command::new("explorer.exe").arg(&p).spawn().map(|_| ()).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn names() {
        assert!(safe_name("service-2026-12-06-0900.mp4"));
        assert!(!safe_name("..\\evil.mp4"));
        assert!(!safe_name("a/b.mp4"));
        assert!(!safe_name(".mp4"));
        assert!(!safe_name("video.exe"));
        assert!(!safe_name(&format!("{}.mp4", "a".repeat(80))));
    }

    #[test]
    fn args() {
        let out = Path::new("C:\\v\\x.mp4");
        let copy: Vec<String> = ffmpeg_args(true, out).iter().map(|s| s.to_string_lossy().into()).collect();
        assert!(copy.windows(2).any(|w| w == ["-c", "copy"]));
        assert_eq!(copy.last().unwrap(), "C:\\v\\x.mp4");
        let enc: Vec<String> = ffmpeg_args(false, out).iter().map(|s| s.to_string_lossy().into()).collect();
        assert!(enc.windows(2).any(|w| w == ["-c:v", "h264_mf"]));
        assert!(enc.iter().any(|s| s.contains("frag_keyframe")));
    }
}
