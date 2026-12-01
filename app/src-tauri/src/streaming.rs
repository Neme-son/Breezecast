// Live streaming: the same encoded chunks as recording, piped into a second FFmpeg that sends
// them over RTMPS to YouTube and/or Facebook at once (tee muxer; one failing doesn't stop the other).
use crate::recording::{finish, spawn_ffmpeg};
use serde::Deserialize;
use std::ffi::OsString;
use std::io::Write;
use std::process::{Child, ChildStdin};
use std::sync::Mutex;
use tauri::ipc::{InvokeBody, Request};
use tauri::State;

struct Live { child: Child, stdin: Option<ChildStdin>, keys: Vec<String> }

#[derive(Default)]
pub struct Streamer(Mutex<Option<Live>>);

#[derive(Deserialize)]
pub struct Target { service: String, key: String }

/// Ingest servers are fixed here, so the UI can only send the stream to these platforms.
fn server(service: &str) -> Option<&'static str> {
    match service {
        "youtube" => Some("rtmps://a.rtmp.youtube.com/live2/"),
        "facebook" => Some("rtmps://live-api-s.facebook.com:443/rtmp/"),
        _ => None,
    }
}

/// Stream keys are letters, digits and - _ ? = & . (Facebook keys carry a query string).
/// Anything else (spaces, | or ] that would break FFmpeg's tee syntax) is refused.
fn safe_key(k: &str) -> bool {
    (8..=200).contains(&k.len()) && k.chars().all(|c| c.is_ascii_alphanumeric() || "-_?=&.".contains(c))
}

fn stream_args(copy: bool, urls: &[String]) -> Vec<OsString> {
    let mut a: Vec<&str> = vec!["-hide_banner", "-loglevel", "error", "-i", "pipe:0", "-map", "0:v", "-map", "0:a?"];
    // Platforms want H.264 + AAC with a keyframe at least every 2-4 s; the app asks the encoder for one every 2 s.
    a.extend(if copy { &["-c", "copy"][..] } else { &["-c:v", "h264_mf", "-b:v", "4500k", "-g", "60", "-c:a", "aac", "-b:a", "160k", "-ar", "44100"][..] });
    a.extend(["-f", "tee"]);
    let tee = urls.iter().map(|u| format!("[f=flv:flvflags=no_duration_filesize:onfail=ignore]{u}")).collect::<Vec<_>>().join("|");
    let mut out: Vec<OsString> = a.into_iter().map(OsString::from).collect();
    out.push(tee.into());
    out
}

/// FFmpeg errors can echo the URL; never let a stream key reach the UI or a log.
fn redact(text: &str, keys: &[String]) -> String {
    keys.iter().fold(text.to_string(), |t, k| t.replace(k.as_str(), "••••"))
}

#[tauri::command]
pub async fn stream_start(state: State<'_, Streamer>, targets: Vec<Target>, copy: bool) -> Result<(), String> {
    if targets.is_empty() || targets.len() > 2 { return Err("Pick YouTube, Facebook or both.".into()); }
    let mut urls = Vec::new();
    let mut keys = Vec::new();
    for t in &targets {
        let base = server(&t.service).ok_or("Unknown platform.")?;
        let key = t.key.trim();
        if !safe_key(key) { return Err(format!("The {} stream key doesn't look right. Copy it again from the platform.", t.service)); }
        let url = format!("{base}{key}");
        if urls.contains(&url) { return Err("The same platform is listed twice.".into()); }
        urls.push(url);
        keys.push(key.to_string());
    }
    let mut s = state.0.lock().map_err(|_| "stream lock poisoned")?;
    if s.is_some() { return Err("Already live.".into()); }
    let (child, stdin) = spawn_ffmpeg(stream_args(copy, &urls))?;
    *s = Some(Live { child, stdin, keys });
    Ok(())
}

#[tauri::command]
pub async fn stream_chunk(state: State<'_, Streamer>, request: Request<'_>) -> Result<(), String> {
    let InvokeBody::Raw(bytes) = request.body() else { return Err("expected raw bytes".into()) };
    let mut s = state.0.lock().map_err(|_| "stream lock poisoned")?;
    let live = s.as_mut().ok_or("Not live.")?;
    let pipe = live.stdin.as_mut().ok_or("Not live.")?;
    pipe.write_all(bytes).map_err(|_| "The stream connection was lost. Check the internet, then go live again.".to_string())
}

#[tauri::command]
pub async fn stream_stop(state: State<'_, Streamer>) -> Result<(), String> {
    let live = state.0.lock().map_err(|_| "stream lock poisoned")?.take().ok_or("Not live.")?;
    let Live { child, stdin, keys } = live;
    finish(child, stdin).map_err(|e| redact(&e, &keys))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keys() {
        assert!(safe_key("abcd-efgh-ijkl-mnop-qrst"));
        assert!(safe_key("FB-123456789012345-0-AbCdEf?s_bl=1&s_psm=1&s_sw=0"));
        assert!(!safe_key("short"));
        assert!(!safe_key("abc def ghij"));
        assert!(!safe_key("abcdefgh|[f=flv]rtmp://evil"));
        assert!(server("twitch").is_none());
    }

    #[test]
    fn tee_and_redact() {
        let urls = vec!["rtmps://a.rtmp.youtube.com/live2/KEY1".to_string(), "rtmps://live-api-s.facebook.com:443/rtmp/KEY2".to_string()];
        let a: Vec<String> = stream_args(true, &urls).iter().map(|s| s.to_string_lossy().into()).collect();
        assert_eq!(a.last().unwrap().matches("onfail=ignore").count(), 2);
        assert!(a.last().unwrap().contains("|"));
        let msg = redact("rtmps://a.rtmp.youtube.com/live2/KEY1: I/O error", &["KEY1".into()]);
        assert!(!msg.contains("KEY1"));
    }
}
